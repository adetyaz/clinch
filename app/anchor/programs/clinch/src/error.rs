use anchor_lang::prelude::*;

#[error_code]
pub enum ClinchError {
    #[msg("Math overflow")]
    MathOverflow,
    #[msg("Price must be above zero")]
    ZeroPrice,
    #[msg("Price is too old")]
    StalePrice,
    #[msg("Price timestamp is in the future")]
    FuturePrice,
    #[msg("Signer is not the price authority")]
    WrongPriceAuthority,
    #[msg("Signer is not the goal owner")]
    NotOwner,
    #[msg("Owner signature required when auto-clinch is off")]
    OwnerSignatureRequired,
    #[msg("Faucet cooldown is still active")]
    FaucetCooldown,
    #[msg("Name is empty or too long")]
    InvalidName,
    #[msg("CoinGecko ID is empty or too long")]
    InvalidCoingeckoId,
    #[msg("CoinGecko ID does not match its hash")]
    CoingeckoIdHashMismatch,
    #[msg("Mirror decimals must be 9 or less")]
    InvalidDecimals,
    #[msg("Target is below the minimum")]
    TargetTooSmall,
    #[msg("Deadline must be in the future")]
    DeadlineInPast,
    #[msg("New deadline must be later than the current one")]
    DeadlineNotLater,
    #[msg("Amount must be above zero")]
    ZeroAmount,
    #[msg("Amount is too small to trade at this price")]
    AmountTooSmall,
    #[msg("Not enough in Safe")]
    InsufficientSafe,
    #[msg("Not enough of this pick in Grow")]
    InsufficientGrow,
    #[msg("A clinched goal keeps its target in Safe")]
    WouldBreakClinch,
    #[msg("Goal already has the maximum number of picks")]
    TooManyPicks,
    #[msg("Token is not a pick of this goal")]
    NotAPick,
    #[msg("Goal is not active")]
    GoalNotActive,
    #[msg("Goal has been withdrawn")]
    GoalWithdrawn,
    #[msg("Goal value is below the target")]
    BelowTarget,
    #[msg("Every pick must be priced, once each")]
    PicksMismatch,
    #[msg("Account does not match the expected address")]
    InvalidAccount,
    #[msg("Goal deadline has not passed; set early to withdraw now")]
    DeadlineNotReached,
    #[msg("Sell every Grow pick before withdrawing")]
    GrowNotEmpty,
    #[msg("Goal must be withdrawn before closing")]
    NotWithdrawn,
    #[msg("Safe still holds tokens")]
    SafeNotEmpty,
}
