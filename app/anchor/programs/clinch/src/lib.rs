//! Clinch: one person's savings goal with two jars.
//!
//! - Safe holds test USDC.
//! - Grow holds mirror tokens of CoinGecko-priced assets, minted and burned at
//!   a price the backend co-signs (devnet only; mainnet would swap via Jupiter
//!   and read an oracle such as Pyth).
//!
//! Only `withdraw` sends value out of a goal, and it needs the owner.

pub mod constants;
pub mod error;
pub mod events;
pub mod hash;
pub mod instructions;
pub mod math;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("7k6ePvH6AFNQbBmrtKhF9SW8K52MUjRf1Q2G5pDxVhBn");

#[program]
pub mod clinch {
    use super::*;

    pub fn init_config(
        ctx: Context<InitConfig>,
        price_authority: Pubkey,
        faucet_amount: u64,
        faucet_cooldown: i64,
    ) -> Result<()> {
        instructions::admin::handle_init_config(ctx, price_authority, faucet_amount, faucet_cooldown)
    }

    pub fn update_config(
        ctx: Context<UpdateConfig>,
        price_authority: Option<Pubkey>,
        faucet_amount: Option<u64>,
        faucet_cooldown: Option<i64>,
    ) -> Result<()> {
        instructions::admin::handle_update_config(ctx, price_authority, faucet_amount, faucet_cooldown)
    }

    pub fn faucet(ctx: Context<Faucet>) -> Result<()> {
        instructions::faucet::handle_faucet(ctx)
    }

    pub fn register_mirror(
        ctx: Context<RegisterMirror>,
        coingecko_id: String,
        id_hash: [u8; 32],
        decimals: u8,
    ) -> Result<()> {
        instructions::register_mirror::handle_register_mirror(ctx, coingecko_id, id_hash, decimals)
    }

    pub fn create_goal(
        ctx: Context<CreateGoal>,
        goal_id: u64,
        name: String,
        target: u64,
        deadline: i64,
        auto_clinch: bool,
    ) -> Result<()> {
        instructions::goal::handle_create_goal(ctx, goal_id, name, target, deadline, auto_clinch)
    }

    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        instructions::goal::handle_deposit(ctx, amount)
    }

    pub fn set_auto_clinch(ctx: Context<UpdateGoal>, enabled: bool) -> Result<()> {
        instructions::goal::handle_set_auto_clinch(ctx, enabled)
    }

    pub fn extend_deadline(ctx: Context<UpdateGoal>, new_deadline: i64) -> Result<()> {
        instructions::goal::handle_extend_deadline(ctx, new_deadline)
    }

    pub fn rebalance(
        ctx: Context<Rebalance>,
        side: Side,
        amount: u64,
        price: u64,
        price_ts: i64,
    ) -> Result<()> {
        instructions::rebalance::handle_rebalance(ctx, side, amount, price, price_ts)
    }

    pub fn clinch<'info>(
        ctx: Context<'info, Clinch<'info>>,
        prices: Vec<u64>,
        price_ts: i64,
    ) -> Result<()> {
        instructions::clinch::handle_clinch(ctx, prices, price_ts)
    }

    pub fn withdraw(ctx: Context<Withdraw>, early: bool) -> Result<()> {
        instructions::withdraw::handle_withdraw(ctx, early)
    }

    pub fn close_goal(ctx: Context<CloseGoal>) -> Result<()> {
        instructions::withdraw::handle_close_goal(ctx)
    }
}
