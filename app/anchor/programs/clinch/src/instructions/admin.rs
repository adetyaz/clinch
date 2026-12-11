use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token};

use crate::{constants::*, state::Config};

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        init,
        payer = admin,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = admin,
        seeds = [USDC_MINT_SEED],
        bump,
        mint::decimals = USDC_DECIMALS,
        mint::authority = mint_authority,
    )]
    pub usdc_mint: Account<'info, Mint>,
    /// CHECK: PDA that signs every mint. Holds no data.
    #[account(seeds = [MINT_AUTHORITY_SEED], bump)]
    pub mint_authority: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handle_init_config(
    ctx: Context<InitConfig>,
    price_authority: Pubkey,
    faucet_amount: u64,
    faucet_cooldown: i64,
) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.price_authority = price_authority;
    config.usdc_mint = ctx.accounts.usdc_mint.key();
    config.faucet_amount = faucet_amount;
    config.faucet_cooldown = faucet_cooldown;
    config.bump = ctx.bumps.config;
    config.usdc_mint_bump = ctx.bumps.usdc_mint;
    config.mint_authority_bump = ctx.bumps.mint_authority;
    Ok(())
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}

pub fn handle_update_config(
    ctx: Context<UpdateConfig>,
    price_authority: Option<Pubkey>,
    faucet_amount: Option<u64>,
    faucet_cooldown: Option<i64>,
) -> Result<()> {
    let config = &mut ctx.accounts.config;
    if let Some(pa) = price_authority {
        config.price_authority = pa;
    }
    if let Some(a) = faucet_amount {
        config.faucet_amount = a;
    }
    if let Some(c) = faucet_cooldown {
        config.faucet_cooldown = c;
    }
    Ok(())
}
