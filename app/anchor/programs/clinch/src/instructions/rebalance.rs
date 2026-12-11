use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use super::shared::*;
use crate::{
    constants::*,
    error::ClinchError,
    events::Rebalanced,
    math,
    state::{Config, Goal, GoalStatus, Mirror, Side},
};

/// Buy or sell one Grow pick at a price the backend co-signs.
/// Needs both the owner and the price authority.
#[derive(Accounts)]
pub struct Rebalance<'info> {
    pub owner: Signer<'info>,
    #[account(address = config.price_authority @ ClinchError::WrongPriceAuthority)]
    pub price_authority: Signer<'info>,
    /// Pays rent if the Grow account is new. Usually the backend.
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        seeds = [GOAL_SEED, owner.key().as_ref(), &goal.goal_id.to_le_bytes()],
        bump = goal.bump,
        has_one = owner @ ClinchError::NotOwner,
    )]
    pub goal: Box<Account<'info, Goal>>,
    #[account(mut, address = config.usdc_mint)]
    pub usdc_mint: Box<Account<'info, Mint>>,
    #[account(mut, seeds = [SAFE_SEED, goal.key().as_ref()], bump)]
    pub safe: Box<Account<'info, TokenAccount>>,
    #[account(seeds = [MIRROR_SEED, mirror.id_hash.as_ref()], bump = mirror.bump)]
    pub mirror: Box<Account<'info, Mirror>>,
    #[account(mut, address = mirror.mint)]
    pub mirror_mint: Box<Account<'info, Mint>>,
    #[account(
        init_if_needed,
        payer = payer,
        seeds = [GROW_SEED, goal.key().as_ref(), mirror_mint.key().as_ref()],
        bump,
        token::mint = mirror_mint,
        token::authority = goal,
    )]
    pub grow: Box<Account<'info, TokenAccount>>,
    /// CHECK: mint authority PDA.
    #[account(seeds = [MINT_AUTHORITY_SEED], bump = config.mint_authority_bump)]
    pub mint_authority: UncheckedAccount<'info>,
    /// CHECK: receives the Grow account's rent if a sell empties it.
    #[account(mut, address = goal.rent_payer @ ClinchError::InvalidAccount)]
    pub rent_receiver: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handle_rebalance(
    ctx: Context<Rebalance>,
    side: Side,
    amount: u64,
    price: u64,
    price_ts: i64,
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    check_price(price, price_ts, now)?;
    require!(amount > 0, ClinchError::ZeroAmount);

    let a = &ctx.accounts;
    let goal = &a.goal;
    require!(goal.status != GoalStatus::Withdrawn, ClinchError::GoalWithdrawn);
    let mint_key = a.mirror_mint.key();
    let decimals = a.mirror.decimals;
    let seeds = goal_seeds(goal);
    let token_program = a.token_program.to_account_info();
    let goal_info = a.goal.to_account_info();

    let (usdc_amount, token_amount) = match side {
        Side::Buy => {
            require!(amount <= a.safe.amount, ClinchError::InsufficientSafe);
            if goal.status == GoalStatus::Clinched {
                let left = a.safe.amount - amount;
                require!(left >= goal.target, ClinchError::WouldBreakClinch);
            }
            let is_pick = goal.picks.contains(&mint_key);
            require!(is_pick || goal.picks.len() < MAX_PICKS, ClinchError::TooManyPicks);

            let tokens = math::usdc_to_tokens(amount, price, decimals).map_err(math_err)?;
            require!(tokens > 0, ClinchError::AmountTooSmall);

            burn_signed(
                &token_program,
                &a.usdc_mint.to_account_info(),
                &a.safe.to_account_info(),
                &goal_info,
                &seeds,
                amount,
            )?;
            mint_signed(
                &token_program,
                &a.mirror_mint.to_account_info(),
                &a.grow.to_account_info(),
                &a.mint_authority.to_account_info(),
                a.config.mint_authority_bump,
                tokens,
            )?;
            if !is_pick {
                ctx.accounts.goal.picks.push(mint_key);
            }
            (amount, tokens)
        }
        Side::Sell => {
            require!(goal.picks.contains(&mint_key), ClinchError::NotAPick);
            require!(amount <= a.grow.amount, ClinchError::InsufficientGrow);
            let usdc = math::tokens_to_usdc(amount, price, decimals).map_err(math_err)?;
            require!(usdc > 0, ClinchError::AmountTooSmall);
            let emptied = amount == a.grow.amount;

            burn_signed(
                &token_program,
                &a.mirror_mint.to_account_info(),
                &a.grow.to_account_info(),
                &goal_info,
                &seeds,
                amount,
            )?;
            mint_signed(
                &token_program,
                &a.usdc_mint.to_account_info(),
                &a.safe.to_account_info(),
                &a.mint_authority.to_account_info(),
                a.config.mint_authority_bump,
                usdc,
            )?;
            if emptied {
                close_signed(
                    &token_program,
                    &a.grow.to_account_info(),
                    &a.rent_receiver.to_account_info(),
                    &goal_info,
                    &seeds,
                )?;
                remove_pick(&mut ctx.accounts.goal, &mint_key);
            }
            (usdc, amount)
        }
    };

    emit!(Rebalanced {
        goal: ctx.accounts.goal.key(),
        mirror_mint: mint_key,
        side,
        usdc_amount,
        token_amount,
        price,
        price_ts,
    });
    Ok(())
}
