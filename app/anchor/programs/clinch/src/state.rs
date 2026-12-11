use anchor_lang::prelude::*;

use crate::constants::*;

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// Backend key that co-signs every price. Different from admin.
    pub price_authority: Pubkey,
    pub usdc_mint: Pubkey,
    /// Test USDC base units minted per faucet claim.
    pub faucet_amount: u64,
    /// Seconds between faucet claims per wallet.
    pub faucet_cooldown: i64,
    pub bump: u8,
    pub usdc_mint_bump: u8,
    pub mint_authority_bump: u8,
}

/// A devnet mirror of a CoinGecko-priced token. Minted and burned by the
/// program at the co-signed CoinGecko price.
#[account]
#[derive(InitSpace)]
pub struct Mirror {
    #[max_len(MAX_COINGECKO_ID_LEN)]
    pub coingecko_id: String,
    pub id_hash: [u8; 32],
    pub mint: Pubkey,
    pub decimals: u8,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum GoalStatus {
    Active,
    Clinched,
    Withdrawn,
}

#[account]
#[derive(InitSpace)]
pub struct Goal {
    pub owner: Pubkey,
    pub goal_id: u64,
    #[max_len(MAX_NAME_LEN)]
    pub name: String,
    /// Target in test USDC base units.
    pub target: u64,
    /// Unix seconds.
    pub deadline: i64,
    pub auto_clinch: bool,
    pub status: GoalStatus,
    /// Mirror mints currently held in Grow (one Grow token account each).
    #[max_len(MAX_PICKS)]
    pub picks: Vec<Pubkey>,
    /// Lifetime totals, for honest history.
    pub deposited: u64,
    pub withdrawn: u64,
    pub created_at: i64,
    pub clinched_at: i64,
    /// Who paid rent for the goal accounts; gets it back on close.
    pub rent_payer: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct FaucetRecord {
    pub user: Pubkey,
    pub last_claim: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum Side {
    /// Spend Safe USDC to mint mirror tokens into Grow.
    Buy,
    /// Burn Grow mirror tokens to mint USDC into Safe.
    Sell,
}
