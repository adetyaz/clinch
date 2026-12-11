use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token};

use crate::{
    constants::*,
    error::ClinchError,
    state::{Config, Mirror},
};

#[derive(Accounts)]
#[instruction(coingecko_id: String, id_hash: [u8; 32], decimals: u8)]
pub struct RegisterMirror<'info> {
    #[account(mut, address = config.price_authority @ ClinchError::WrongPriceAuthority)]
    pub price_authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = price_authority,
        space = 8 + Mirror::INIT_SPACE,
        seeds = [MIRROR_SEED, id_hash.as_ref()],
        bump
    )]
    pub mirror: Account<'info, Mirror>,
    #[account(
        init,
        payer = price_authority,
        seeds = [MIRROR_MINT_SEED, id_hash.as_ref()],
        bump,
        mint::decimals = decimals,
        mint::authority = mint_authority,
    )]
    pub mirror_mint: Account<'info, Mint>,
    /// CHECK: mint authority PDA.
    #[account(seeds = [MINT_AUTHORITY_SEED], bump = config.mint_authority_bump)]
    pub mint_authority: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handle_register_mirror(
    ctx: Context<RegisterMirror>,
    coingecko_id: String,
    id_hash: [u8; 32],
    decimals: u8,
) -> Result<()> {
    require!(
        !coingecko_id.is_empty() && coingecko_id.len() <= MAX_COINGECKO_ID_LEN,
        ClinchError::InvalidCoingeckoId
    );
    require!(decimals <= MAX_MIRROR_DECIMALS, ClinchError::InvalidDecimals);
    require!(
        crate::hash::sha256(coingecko_id.as_bytes()) == id_hash,
        ClinchError::CoingeckoIdHashMismatch
    );

    let mirror = &mut ctx.accounts.mirror;
    mirror.coingecko_id = coingecko_id;
    mirror.id_hash = id_hash;
    mirror.mint = ctx.accounts.mirror_mint.key();
    mirror.decimals = decimals;
    mirror.bump = ctx.bumps.mirror;
    Ok(())
}
