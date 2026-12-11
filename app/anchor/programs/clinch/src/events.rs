use anchor_lang::prelude::*;

use crate::state::Side;

#[event]
pub struct FaucetClaimed {
    pub user: Pubkey,
    pub amount: u64,
    pub at: i64,
}

#[event]
pub struct GoalCreated {
    pub goal: Pubkey,
    pub owner: Pubkey,
    pub goal_id: u64,
    pub target: u64,
    pub deadline: i64,
    pub auto_clinch: bool,
}

#[event]
pub struct GoalUpdated {
    pub goal: Pubkey,
    pub deadline: i64,
    pub auto_clinch: bool,
}

#[event]
pub struct Deposited {
    pub goal: Pubkey,
    pub amount: u64,
    pub at: i64,
}

#[event]
pub struct Rebalanced {
    pub goal: Pubkey,
    pub mirror_mint: Pubkey,
    pub side: Side,
    pub usdc_amount: u64,
    pub token_amount: u64,
    pub price: u64,
    pub price_ts: i64,
}

#[event]
pub struct Clinched {
    pub goal: Pubkey,
    /// Safe balance after the clinch (>= target).
    pub safe: u64,
    /// Value left growing, at the clinch prices.
    pub grow_value: u64,
    /// USDC raised by selling Grow.
    pub raised: u64,
    pub by_owner: bool,
    pub at: i64,
}

#[event]
pub struct Withdrawn {
    pub goal: Pubkey,
    pub amount: u64,
    pub early: bool,
    pub at: i64,
}

#[event]
pub struct GoalClosed {
    pub goal: Pubkey,
}
