//! Helpers shared by rebalance, clinch, withdraw and close.

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Burn, CloseAccount, MintTo};

use crate::{constants::*, error::ClinchError, math::MathError, state::Goal};

impl From<MathError> for ClinchError {
    fn from(e: MathError) -> Self {
        match e {
            MathError::Overflow => ClinchError::MathOverflow,
            MathError::ZeroPrice => ClinchError::ZeroPrice,
            MathError::BelowTarget => ClinchError::BelowTarget,
        }
    }
}

pub fn math_err(e: MathError) -> Error {
    ClinchError::from(e).into()
}

/// A co-signed price must be positive, at most `MAX_PRICE_AGE_SECS` old,
/// and not meaningfully in the future.
pub fn check_price(price: u64, price_ts: i64, now: i64) -> Result<()> {
    require!(price > 0, ClinchError::ZeroPrice);
    require!(price_ts <= now + MAX_PRICE_SKEW_SECS, ClinchError::FuturePrice);
    require!(now - price_ts <= MAX_PRICE_AGE_SECS, ClinchError::StalePrice);
    Ok(())
}

/// Seeds the goal PDA signs with (it owns Safe and every Grow account).
pub fn goal_seeds(goal: &Goal) -> [Vec<u8>; 4] {
    [
        GOAL_SEED.to_vec(),
        goal.owner.to_bytes().to_vec(),
        goal.goal_id.to_le_bytes().to_vec(),
        vec![goal.bump],
    ]
}

pub fn burn_signed<'info>(
    token_program: &AccountInfo<'info>,
    mint: &AccountInfo<'info>,
    from: &AccountInfo<'info>,
    goal: &AccountInfo<'info>,
    goal_seeds: &[Vec<u8>; 4],
    amount: u64,
) -> Result<()> {
    let seeds: Vec<&[u8]> = goal_seeds.iter().map(|s| s.as_slice()).collect();
    token::burn(
        CpiContext::new_with_signer(
            token_program.key(),
            Burn { mint: mint.clone(), from: from.clone(), authority: goal.clone() },
            &[&seeds],
        ),
        amount,
    )
}

pub fn mint_signed<'info>(
    token_program: &AccountInfo<'info>,
    mint: &AccountInfo<'info>,
    to: &AccountInfo<'info>,
    mint_authority: &AccountInfo<'info>,
    mint_authority_bump: u8,
    amount: u64,
) -> Result<()> {
    let seeds: &[&[u8]] = &[MINT_AUTHORITY_SEED, &[mint_authority_bump]];
    token::mint_to(
        CpiContext::new_with_signer(
            token_program.key(),
            MintTo { mint: mint.clone(), to: to.clone(), authority: mint_authority.clone() },
            &[seeds],
        ),
        amount,
    )
}

pub fn close_signed<'info>(
    token_program: &AccountInfo<'info>,
    account: &AccountInfo<'info>,
    destination: &AccountInfo<'info>,
    goal: &AccountInfo<'info>,
    goal_seeds: &[Vec<u8>; 4],
) -> Result<()> {
    let seeds: Vec<&[u8]> = goal_seeds.iter().map(|s| s.as_slice()).collect();
    token::close_account(CpiContext::new_with_signer(
        token_program.key(),
        CloseAccount {
            account: account.clone(),
            destination: destination.clone(),
            authority: goal.clone(),
        },
        &[&seeds],
    ))
}

/// Remove a mint from the goal's picks (no-op if absent).
pub fn remove_pick(goal: &mut Goal, mint: &Pubkey) {
    goal.picks.retain(|m| m != mint);
}
