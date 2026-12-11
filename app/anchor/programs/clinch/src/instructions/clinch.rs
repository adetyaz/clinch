use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use super::shared::*;
use crate::{
    constants::*,
    error::ClinchError,
    events::Clinched,
    math::{self, PickQuote},
    state::{Config, Goal, GoalStatus, Mirror},
};

/// Lock in a goal: sell just enough Grow so Safe holds the target.
///
/// Always co-signed by the price authority (it supplies the prices). The owner
/// must also sign unless the goal has auto-clinch on, in which case the
/// backend may send it alone.
///
/// Remaining accounts, three per pick, in the order to sell from:
/// `[mirror, mirror_mint (mut), grow (mut)]`. Every current pick must appear
/// exactly once, and `prices` follows the same order.
#[derive(Accounts)]
pub struct Clinch<'info> {
    #[account(mut, address = config.price_authority @ ClinchError::WrongPriceAuthority)]
    pub price_authority: Signer<'info>,
    /// CHECK: must be the goal owner; must sign unless auto-clinch is on.
    #[account(address = goal.owner @ ClinchError::NotOwner)]
    pub owner: UncheckedAccount<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        seeds = [GOAL_SEED, goal.owner.as_ref(), &goal.goal_id.to_le_bytes()],
        bump = goal.bump,
    )]
    pub goal: Box<Account<'info, Goal>>,
    #[account(mut, address = config.usdc_mint)]
    pub usdc_mint: Box<Account<'info, Mint>>,
    #[account(mut, seeds = [SAFE_SEED, goal.key().as_ref()], bump)]
    pub safe: Box<Account<'info, TokenAccount>>,
    /// CHECK: mint authority PDA.
    #[account(seeds = [MINT_AUTHORITY_SEED], bump = config.mint_authority_bump)]
    pub mint_authority: UncheckedAccount<'info>,
    /// CHECK: receives rent of Grow accounts that are sold out.
    #[account(mut, address = goal.rent_payer @ ClinchError::InvalidAccount)]
    pub rent_receiver: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
}

struct PickAccounts<'info> {
    mint: AccountInfo<'info>,
    grow: AccountInfo<'info>,
    quote: PickQuote,
}

pub fn handle_clinch<'info>(
    ctx: Context<'info, Clinch<'info>>,
    prices: Vec<u64>,
    price_ts: i64,
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let a = &ctx.accounts;
    let goal = &a.goal;

    require!(goal.status == GoalStatus::Active, ClinchError::GoalNotActive);
    require!(
        goal.auto_clinch || a.owner.is_signer,
        ClinchError::OwnerSignatureRequired
    );
    require!(prices.len() == goal.picks.len(), ClinchError::PicksMismatch);
    require!(
        ctx.remaining_accounts.len() == goal.picks.len() * 3,
        ClinchError::PicksMismatch
    );
    for p in &prices {
        check_price(*p, price_ts, now)?;
    }

    // Validate every pick's accounts and read balances.
    let goal_key = goal.key();
    let mut seen: Vec<Pubkey> = Vec::with_capacity(goal.picks.len());
    let mut picks: Vec<PickAccounts> = Vec::with_capacity(goal.picks.len());
    for (i, chunk) in ctx.remaining_accounts.chunks(3).enumerate() {
        let (mirror_info, mint_info, grow_info) = (&chunk[0], &chunk[1], &chunk[2]);

        let mirror: Account<Mirror> = Account::try_from(mirror_info)?;
        require_keys_eq!(mirror.mint, mint_info.key(), ClinchError::InvalidAccount);
        require!(goal.picks.contains(&mirror.mint), ClinchError::NotAPick);
        require!(!seen.contains(&mirror.mint), ClinchError::PicksMismatch);
        seen.push(mirror.mint);

        let (expected_grow, _) = Pubkey::find_program_address(
            &[GROW_SEED, goal_key.as_ref(), mirror.mint.as_ref()],
            ctx.program_id,
        );
        require_keys_eq!(expected_grow, grow_info.key(), ClinchError::InvalidAccount);
        let grow: Account<TokenAccount> = Account::try_from(grow_info)?;

        picks.push(PickAccounts {
            mint: mint_info.clone(),
            grow: grow_info.clone(),
            quote: PickQuote { balance: grow.amount, price: prices[i], decimals: mirror.decimals },
        });
    }

    let quotes: Vec<PickQuote> = picks.iter().map(|p| p.quote).collect();
    let sales = math::plan_clinch(a.safe.amount, goal.target, &quotes).map_err(math_err)?;

    let seeds = goal_seeds(goal);
    let token_program = a.token_program.to_account_info();
    let goal_info = a.goal.to_account_info();
    let mut sold_out: Vec<Pubkey> = Vec::new();
    let mut raised: u64 = 0;

    for (p, sale) in picks.iter().zip(sales.iter()) {
        if sale.tokens == 0 {
            continue;
        }
        burn_signed(&token_program, &p.mint, &p.grow, &goal_info, &seeds, sale.tokens)?;
        mint_signed(
            &token_program,
            &a.usdc_mint.to_account_info(),
            &a.safe.to_account_info(),
            &a.mint_authority.to_account_info(),
            a.config.mint_authority_bump,
            sale.usdc,
        )?;
        raised = raised.checked_add(sale.usdc).ok_or(ClinchError::MathOverflow)?;
        if sale.tokens == p.quote.balance {
            close_signed(
                &token_program,
                &p.grow,
                &a.rent_receiver.to_account_info(),
                &goal_info,
                &seeds,
            )?;
            sold_out.push(p.mint.key());
        }
    }

    let safe_after = a.safe.amount.checked_add(raised).ok_or(ClinchError::MathOverflow)?;
    require!(safe_after >= goal.target, ClinchError::BelowTarget);
    let grow_left: u64 = picks
        .iter()
        .zip(sales.iter())
        .map(|(p, s)| math::tokens_to_usdc(p.quote.balance - s.tokens, p.quote.price, p.quote.decimals))
        .collect::<core::result::Result<Vec<u64>, _>>()
        .map_err(math_err)?
        .iter()
        .sum();

    let by_owner = a.owner.is_signer;
    let goal = &mut ctx.accounts.goal;
    for m in &sold_out {
        remove_pick(goal, m);
    }
    goal.status = GoalStatus::Clinched;
    goal.clinched_at = now;

    emit!(Clinched {
        goal: goal.key(),
        safe: safe_after,
        grow_value: grow_left,
        raised,
        by_owner,
        at: now,
    });
    Ok(())
}
