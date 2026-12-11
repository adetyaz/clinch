use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token::{self, Mint, MintTo, Token, TokenAccount},
};

use crate::{
    constants::*,
    error::ClinchError,
    events::FaucetClaimed,
    state::{Config, FaucetRecord},
};

#[derive(Accounts)]
pub struct Faucet<'info> {
    pub user: Signer<'info>,
    /// Pays fees and rent. Usually the backend, so judges need no devnet SOL.
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, address = config.usdc_mint)]
    pub usdc_mint: Account<'info, Mint>,
    /// CHECK: mint authority PDA.
    #[account(seeds = [MINT_AUTHORITY_SEED], bump = config.mint_authority_bump)]
    pub mint_authority: UncheckedAccount<'info>,
    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = usdc_mint,
        associated_token::authority = user,
    )]
    pub user_usdc: Account<'info, TokenAccount>,
    #[account(
        init_if_needed,
        payer = payer,
        space = 8 + FaucetRecord::INIT_SPACE,
        seeds = [FAUCET_SEED, user.key().as_ref()],
        bump
    )]
    pub faucet_record: Account<'info, FaucetRecord>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handle_faucet(ctx: Context<Faucet>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let config = &ctx.accounts.config;
    let record = &mut ctx.accounts.faucet_record;

    if record.last_claim != 0 {
        let next = record
            .last_claim
            .checked_add(config.faucet_cooldown)
            .ok_or(ClinchError::MathOverflow)?;
        require!(now >= next, ClinchError::FaucetCooldown);
    }
    record.user = ctx.accounts.user.key();
    record.last_claim = now;
    record.bump = ctx.bumps.faucet_record;

    let seeds: &[&[u8]] = &[MINT_AUTHORITY_SEED, &[config.mint_authority_bump]];
    token::mint_to(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            MintTo {
                mint: ctx.accounts.usdc_mint.to_account_info(),
                to: ctx.accounts.user_usdc.to_account_info(),
                authority: ctx.accounts.mint_authority.to_account_info(),
            },
            &[seeds],
        ),
        config.faucet_amount,
    )?;

    emit!(FaucetClaimed {
        user: ctx.accounts.user.key(),
        amount: config.faucet_amount,
        at: now,
    });
    Ok(())
}
