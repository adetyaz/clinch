use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use super::shared::*;
use crate::{
    constants::*,
    error::ClinchError,
    events::{GoalClosed, Withdrawn},
    state::{Config, Goal, GoalStatus},
};

// ---------------------------------------------------------------- withdraw

/// The only instruction that sends value out of a goal. Owner only.
#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub owner: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [GOAL_SEED, owner.key().as_ref(), &goal.goal_id.to_le_bytes()],
        bump = goal.bump,
        has_one = owner @ ClinchError::NotOwner,
    )]
    pub goal: Account<'info, Goal>,
    #[account(address = config.usdc_mint)]
    pub usdc_mint: Account<'info, Mint>,
    #[account(mut, seeds = [SAFE_SEED, goal.key().as_ref()], bump)]
    pub safe: Account<'info, TokenAccount>,
    #[account(mut, token::mint = usdc_mint, token::authority = owner)]
    pub owner_usdc: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

pub fn handle_withdraw(ctx: Context<Withdraw>, early: bool) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let goal = &ctx.accounts.goal;
    require!(goal.status != GoalStatus::Withdrawn, ClinchError::GoalWithdrawn);
    require!(goal.picks.is_empty(), ClinchError::GrowNotEmpty);
    require!(now >= goal.deadline || early, ClinchError::DeadlineNotReached);

    let amount = ctx.accounts.safe.amount;
    if amount > 0 {
        let seeds = goal_seeds(goal);
        let seeds: Vec<&[u8]> = seeds.iter().map(|s| s.as_slice()).collect();
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.safe.to_account_info(),
                    mint: ctx.accounts.usdc_mint.to_account_info(),
                    to: ctx.accounts.owner_usdc.to_account_info(),
                    authority: ctx.accounts.goal.to_account_info(),
                },
                &[&seeds],
            ),
            amount,
            USDC_DECIMALS,
        )?;
    }

    let goal = &mut ctx.accounts.goal;
    goal.withdrawn = goal.withdrawn.checked_add(amount).ok_or(ClinchError::MathOverflow)?;
    goal.status = GoalStatus::Withdrawn;
    emit!(Withdrawn { goal: goal.key(), amount, early: now < goal.deadline, at: now });
    Ok(())
}

// ---------------------------------------------------------------- close_goal

#[derive(Accounts)]
pub struct CloseGoal<'info> {
    pub owner: Signer<'info>,
    #[account(
        mut,
        seeds = [GOAL_SEED, owner.key().as_ref(), &goal.goal_id.to_le_bytes()],
        bump = goal.bump,
        has_one = owner @ ClinchError::NotOwner,
        close = rent_receiver,
    )]
    pub goal: Account<'info, Goal>,
    #[account(mut, seeds = [SAFE_SEED, goal.key().as_ref()], bump)]
    pub safe: Account<'info, TokenAccount>,
    /// CHECK: whoever paid the goal's rent gets it back.
    #[account(mut, address = goal.rent_payer @ ClinchError::InvalidAccount)]
    pub rent_receiver: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
}

pub fn handle_close_goal(ctx: Context<CloseGoal>) -> Result<()> {
    let goal = &ctx.accounts.goal;
    require!(goal.status == GoalStatus::Withdrawn, ClinchError::NotWithdrawn);
    require!(ctx.accounts.safe.amount == 0, ClinchError::SafeNotEmpty);

    let seeds = goal_seeds(goal);
    close_signed(
        &ctx.accounts.token_program.to_account_info(),
        &ctx.accounts.safe.to_account_info(),
        &ctx.accounts.rent_receiver.to_account_info(),
        &ctx.accounts.goal.to_account_info(),
        &seeds,
    )?;
    emit!(GoalClosed { goal: goal.key() });
    Ok(())
}
