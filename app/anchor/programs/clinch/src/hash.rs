//! SHA-256, used to derive mirror PDAs from CoinGecko IDs (IDs can exceed the
//! 32-byte seed limit). Uses the sol_sha256 syscall on-chain and the `sha2`
//! crate on the host for tests.

pub fn sha256(data: &[u8]) -> [u8; 32] {
    solana_sha256_hasher::hash(data).to_bytes()
}

#[cfg(test)]
mod tests {
    #[test]
    fn matches_known_vector() {
        // sha256("bitcoin")
        let h = super::sha256(b"bitcoin");
        assert_eq!(
            h[..4],
            [0x6b, 0x88, 0xc0, 0x87]
        );
    }
}
