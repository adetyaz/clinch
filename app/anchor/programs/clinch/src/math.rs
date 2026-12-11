//! Pure price maths. No accounts, so it is unit-tested with plain `cargo test`.
//!
//! Units:
//! - USDC amounts are base units (6 decimals).
//! - Token amounts are base units of a mirror mint with `decimals`.
//! - Prices are USD per one whole token, scaled by `PRICE_SCALE` (10^12).

use crate::constants::{PRICE_SCALE, USDC_DECIMALS};

#[derive(Debug, PartialEq, Eq)]
pub enum MathError {
    Overflow,
    ZeroPrice,
    BelowTarget,
}

fn pow10(exp: u8) -> u128 {
    10u128.pow(exp as u32)
}

fn usdc_unit() -> u128 {
    pow10(USDC_DECIMALS)
}

/// Token base units bought with `usdc` at `price` (rounded down).
pub fn usdc_to_tokens(usdc: u64, price: u64, decimals: u8) -> Result<u64, MathError> {
    if price == 0 {
        return Err(MathError::ZeroPrice);
    }
    let num = (usdc as u128)
        .checked_mul(pow10(decimals))
        .and_then(|v| v.checked_mul(PRICE_SCALE as u128))
        .ok_or(MathError::Overflow)?;
    let den = (price as u128)
        .checked_mul(usdc_unit())
        .ok_or(MathError::Overflow)?;
    u64::try_from(num / den).map_err(|_| MathError::Overflow)
}

/// Token base units needed to raise at least `usdc` at `price` (rounded up).
pub fn usdc_to_tokens_ceil(usdc: u64, price: u64, decimals: u8) -> Result<u64, MathError> {
    if price == 0 {
        return Err(MathError::ZeroPrice);
    }
    let num = (usdc as u128)
        .checked_mul(pow10(decimals))
        .and_then(|v| v.checked_mul(PRICE_SCALE as u128))
        .ok_or(MathError::Overflow)?;
    let den = (price as u128)
        .checked_mul(usdc_unit())
        .ok_or(MathError::Overflow)?;
    let q = num / den;
    let q = if num % den == 0 { q } else { q + 1 };
    u64::try_from(q).map_err(|_| MathError::Overflow)
}

/// USDC base units a token amount is worth at `price` (rounded down).
pub fn tokens_to_usdc(tokens: u64, price: u64, decimals: u8) -> Result<u64, MathError> {
    if price == 0 {
        return Err(MathError::ZeroPrice);
    }
    let num = (tokens as u128)
        .checked_mul(price as u128)
        .and_then(|v| v.checked_mul(usdc_unit()))
        .ok_or(MathError::Overflow)?;
    let den = pow10(decimals)
        .checked_mul(PRICE_SCALE as u128)
        .ok_or(MathError::Overflow)?;
    u64::try_from(num / den).map_err(|_| MathError::Overflow)
}

/// One Grow pick as seen by the clinch planner.
#[derive(Debug, Clone, Copy)]
pub struct PickQuote {
    pub balance: u64,
    pub price: u64,
    pub decimals: u8,
}

/// What clinch sells from one pick.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PickSale {
    pub tokens: u64,
    pub usdc: u64,
}

/// Plan a clinch: sell from picks in the given order until Safe reaches
/// `target`. Never sells more than needed (at most one base unit of rounding
/// on the last pick touched). Fails if the goal's total is below target.
pub fn plan_clinch(safe: u64, target: u64, picks: &[PickQuote]) -> Result<Vec<PickSale>, MathError> {
    let mut values = Vec::with_capacity(picks.len());
    let mut total = safe as u128;
    for p in picks {
        let v = tokens_to_usdc(p.balance, p.price, p.decimals)?;
        total += v as u128;
        values.push(v);
    }
    if total < target as u128 {
        return Err(MathError::BelowTarget);
    }

    let mut need = target.saturating_sub(safe);
    let mut sales = Vec::with_capacity(picks.len());
    for (p, value) in picks.iter().zip(values) {
        if need == 0 || p.balance == 0 {
            sales.push(PickSale { tokens: 0, usdc: 0 });
            continue;
        }
        let sale = if value <= need {
            PickSale { tokens: p.balance, usdc: value }
        } else {
            let tokens = usdc_to_tokens_ceil(need, p.price, p.decimals)?.min(p.balance);
            PickSale { tokens, usdc: tokens_to_usdc(tokens, p.price, p.decimals)? }
        };
        need = need.saturating_sub(sale.usdc);
        sales.push(sale);
    }
    // total >= target and each pick sold at full value when needed, so need is 0.
    debug_assert_eq!(need, 0);
    Ok(sales)
}

#[cfg(test)]
mod tests {
    use super::*;

    const USD: u64 = 1_000_000; // $1 in USDC base units
    const P1: u64 = PRICE_SCALE; // price $1

    #[test]
    fn buy_and_value_round_trip_at_one_dollar() {
        let t = usdc_to_tokens(100 * USD, P1, 9).unwrap();
        assert_eq!(t, 100_000_000_000);
        assert_eq!(tokens_to_usdc(t, P1, 9).unwrap(), 100 * USD);
    }

    #[test]
    fn memecoin_price_has_precision() {
        // PEPE at $0.00001234, 6 decimals. $50 buys ~4,051,863 PEPE.
        let price = 12_340_000; // 0.00001234 * 1e12
        let t = usdc_to_tokens(50 * USD, price, 6).unwrap();
        assert_eq!(t, 4_051_863_857_374);
        let back = tokens_to_usdc(t, price, 6).unwrap();
        assert!(50 * USD - back <= 1);
    }

    #[test]
    fn bitcoin_price_fits() {
        let price = 98_765 * PRICE_SCALE; // $98,765
        let t = usdc_to_tokens(1_000 * USD, price, 9).unwrap();
        assert_eq!(t, 10_125_044); // 0.010125044 BTC
        let back = tokens_to_usdc(t, price, 9).unwrap();
        // Rounding loses at most one token base unit (~98.7 USDC base units at this price).
        assert!(1_000 * USD - back <= 99);
    }

    #[test]
    fn zero_price_rejected() {
        assert_eq!(usdc_to_tokens(1, 0, 6), Err(MathError::ZeroPrice));
        assert_eq!(tokens_to_usdc(1, 0, 6), Err(MathError::ZeroPrice));
    }

    #[test]
    fn overflow_is_an_error_not_a_panic() {
        assert_eq!(tokens_to_usdc(u64::MAX, u64::MAX, 9), Err(MathError::Overflow));
        assert_eq!(usdc_to_tokens(u64::MAX, 1, 9), Err(MathError::Overflow));
    }

    #[test]
    fn ceil_covers_need() {
        let price = 12_340_000;
        for need in [1u64, 7, 999, 123_456, 50 * USD] {
            let t = usdc_to_tokens_ceil(need, price, 6).unwrap();
            assert!(tokens_to_usdc(t, price, 6).unwrap() >= need);
        }
    }

    #[test]
    fn clinch_below_target_fails() {
        let picks = [PickQuote { balance: 10_000_000_000, price: P1, decimals: 9 }]; // $10
        assert_eq!(plan_clinch(80 * USD, 100 * USD, &picks), Err(MathError::BelowTarget));
    }

    #[test]
    fn clinch_sells_only_up_to_target_and_keeps_extra_in_grow() {
        // Safe $3,000. SOL $2,000 worth, gold $500 worth. Target $5,000.
        let sol = PickQuote { balance: 10_000_000_000, price: 200 * PRICE_SCALE, decimals: 9 }; // 10 SOL @ $200
        let gold = PickQuote { balance: 125_000_000, price: 4_000 * PRICE_SCALE, decimals: 9 }; // 0.125 @ $4,000
        let sales = plan_clinch(3_000 * USD, 5_000 * USD, &[sol, gold]).unwrap();
        // Sell all SOL ($2,000) first in the given order; gold untouched.
        assert_eq!(sales[0], PickSale { tokens: 10_000_000_000, usdc: 2_000 * USD });
        assert_eq!(sales[1], PickSale { tokens: 0, usdc: 0 });
    }

    #[test]
    fn clinch_partial_sale_lands_on_target() {
        // Safe $4,700, SOL $600 worth. Target $5,000: sell $300 of SOL, keep $300.
        let sol = PickQuote { balance: 3_000_000_000, price: 200 * PRICE_SCALE, decimals: 9 };
        let sales = plan_clinch(4_700 * USD, 5_000 * USD, &[sol]).unwrap();
        assert_eq!(sales[0].usdc, 300 * USD);
        assert_eq!(sales[0].tokens, 1_500_000_000);
        let left = tokens_to_usdc(sol.balance - sales[0].tokens, sol.price, 9).unwrap();
        assert_eq!(left, 300 * USD);
    }

    #[test]
    fn clinch_with_awkward_prices_never_undershoots() {
        let a = PickQuote { balance: 987_654_321_987, price: 12_340_000, decimals: 6 };
        let b = PickQuote { balance: 3_333_333_333, price: 147 * PRICE_SCALE + 3, decimals: 9 };
        let safe = 100 * USD + 3;
        let target = 500 * USD + 17;
        let sales = plan_clinch(safe, target, &[a, b]).unwrap();
        let raised: u64 = sales.iter().map(|s| s.usdc).sum();
        assert!(safe + raised >= target);
        // Overshoot is at most one token base unit's worth on the last pick touched.
        assert!(safe + raised - target <= 1);
    }

    #[test]
    fn clinch_when_safe_already_covers_target_sells_nothing() {
        let sol = PickQuote { balance: 1_000_000_000, price: 200 * PRICE_SCALE, decimals: 9 };
        let sales = plan_clinch(5_000 * USD, 5_000 * USD, &[sol]).unwrap();
        assert_eq!(sales[0], PickSale { tokens: 0, usdc: 0 });
    }
}
