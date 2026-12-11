use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::{
    constants::*,
    error::ClinchError,
    events::{Deposited, GoalCreated, GoalUpdated},
    state::{Config, Goal, GoalStatus},
};

// ---------------------------------------------------------------- create_goal

#[derive(Accounts)]
#[instruction(goal_id: u64)]
pub struct CreateGoal<'info> {
    pub owner: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = payer,
        space = 8 + Goal::INIT_SPACE,
        seeds = [GOAL_SEED, owner.key().as_ref(), &goal_id.to_le_bytes()],
        bump
    )]
    pub goal: Account<'info, Goal>,
    #[account(address = config.usdc_mint)]
    pub usdc_mint: Account<'info, Mint>,
    #[account(
        init,
        payer = payer,
        seeds = [SAFE_SEED, goal.key().as_ref()],
        bump,
        token::mint = usdc_mint,
        token::authority = goal,
    )]
    pub safe: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handle_create_goal(
    ctx: Context<CreateGoal>,
    goal_id: u64,
    name: String,
    target: u64,
    deadline: i64,
    auto_clinch: bool,
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(
        !name.trim().is_empty() && name.len() <= MAX_NAME_LEN,
        ClinchError::InvalidName
    );
    require!(target >= MIN_TARGET, ClinchError::TargetTooSmall);
    require!(deadline > now, ClinchError::DeadlineInPast);

    let goal = &mut ctx.accounts.goal;
    goal.owner = ctx.accounts.owner.key();
    goal.goal_id = goal_id;
    goal.name = name;
    goal.target = target;
    goal.deadline = deadline;
    goal.auto_clinch = auto_clinch;
    goal.status = GoalStatus::Active;
    goal.picks = Vec::new();
    goal.deposited = 0;
    goal.withdrawn = 0;
    goal.created_at = now;
    goal.clinched_at = 0;
    goal.rent_payer = ctx.accounts.payer.key();
    goal.bump = ctx.bumps.goal;

    emit!(GoalCreated {
        goal: goal.key(),
        owner: goal.owner,
        goal_id,
        target,
        deadline,
        auto_clinch,
    });
    Ok(())
}

// ---------------------------------------------------------------- deposit

#[derive(Accounts)]
pub struct Deposit<'info> {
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
    #[account(mut, token::mint = usdc_mint, token::authority = owner)]
    pub owner_usdc: Account<'info, TokenAccount>,
    #[account(mut, seeds = [SAFE_SEED, goal.key().as_ref()], bump)]
    pub safe: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

pub fn handle_deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
    require!(amount > 0, ClinchError::ZeroAmount);
    let goal = &mut ctx.accounts.goal;
    require!(goal.status != GoalStatus::Withdrawn, ClinchError::GoalWithdrawn);

    token::transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.owner_usdc.to_account_info(),
                mint: ctx.accounts.usdc_mint.to_account_info(),
                to: ctx.accounts.safe.to_account_info(),
                authority: ctx.accounts.owner.to_account_info(),
            },
        ),
        amount,
        USDC_DECIMALS,
    )?;

    goal.deposited = goal.deposited.checked_add(amount).ok_or(ClinchError::MathOverflow)?;
    emit!(Deposited { goal: goal.key(), amount, at: Clock::get()?.unix_timestamp });
    Ok(())
}

// ---------------------------------------------------------------- settings

#[derive(Accounts)]
pub struct UpdateGoal<'info> {
    pub owner: Signer<'info>,
    #[account(
        mut,
        seeds = [GOAL_SEED, owner.key().as_ref(), &goal.goal_id.to_le_bytes()],
        bump = goal.bump,
        has_one = owner @ ClinchError::NotOwner,
    )]
    pub goal: Account<'info, Goal>,
}

pub fn handle_set_auto_clinch(ctx: Context<UpdateGoal>, enabled: bool) -> Result<()> {
    let goal = &mut ctx.accounts.goal;
    require!(goal.status == GoalStatus::Active, ClinchError::GoalNotActive);
    goal.auto_clinch = enabled;
    emit!(GoalUpdated { goal: goal.key(), deadline: goal.deadline, auto_clinch: enabled });
    Ok(())
}

pub fn handle_extend_deadline(ctx: Context<UpdateGoal>, new_deadline: i64) -> Result<()> {
    let goal = &mut ctx.accounts.goal;
    require!(goal.status == GoalStatus::Active, ClinchError::GoalNotActive);
    require!(new_deadline > goal.deadline, ClinchError::DeadlineNotLater);
    goal.deadline = new_deadline;
    emit!(GoalUpdated { goal: goal.key(), deadline: new_deadline, auto_clinch: goal.auto_clinch });
    Ok(())
}
