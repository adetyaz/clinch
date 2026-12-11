use anchor_lang::prelude::*;

#[constant]
pub const CONFIG_SEED: &[u8] = b"config";
#[constant]
pub const USDC_MINT_SEED: &[u8] = b"usdc";
#[constant]
pub const MINT_AUTHORITY_SEED: &[u8] = b"mint_authority";
#[constant]
pub const MIRROR_SEED: &[u8] = b"mirror";
#[constant]
pub const MIRROR_MINT_SEED: &[u8] = b"mirror_mint";
#[constant]
pub const GOAL_SEED: &[u8] = b"goal";
#[constant]
pub const SAFE_SEED: &[u8] = b"safe";
#[constant]
pub const GROW_SEED: &[u8] = b"grow";
#[constant]
pub const FAUCET_SEED: &[u8] = b"faucet";

/// Test USDC has 6 decimals, like real USDC.
#[constant]
pub const USDC_DECIMALS: u8 = 6u8;

/// Prices are USD per one whole token, scaled by 10^12.
/// $1 = 1_000_000_000_000. $0.00001 (a memecoin) = 10_000_000.
#[constant]
pub const PRICE_SCALE: u64 = 1_000_000_000_000u64;

/// A co-signed price older than this is rejected.
#[constant]
pub const MAX_PRICE_AGE_SECS: i64 = 120i64;

/// A price timestamp this far in the future is rejected (clock skew allowance).
#[constant]
pub const MAX_PRICE_SKEW_SECS: i64 = 30i64;

// usize constants can't be exported to the IDL (`#[constant]` doesn't support usize),
// so these stay program-only. The API enforces the same limits (5 picks, 32-char names).
pub const MAX_PICKS: usize = 5;
pub const MAX_NAME_LEN: usize = 32;
pub const MAX_COINGECKO_ID_LEN: usize = 64;
#[constant]
pub const MAX_MIRROR_DECIMALS: u8 = 9u8;

/// Smallest goal target: $10.
#[constant]
pub const MIN_TARGET: u64 = 10_000_000u64;
