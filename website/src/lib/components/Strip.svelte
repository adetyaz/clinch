<script lang="ts">
	import { COINGECKO_URL } from '#lib/links.js';
</script>

<div class="strip mono">
	<span>Built for Solana Seeker</span>
	<span>Signs with Mobile Wallet Adapter</span>
	<span
		>Prices: <a class="cg-link" href={COINGECKO_URL} target="_blank" rel="noopener noreferrer"
			>Data provided by CoinGecko</a
		></span
	>
	<span>Devnet test money</span>
</div>

<style>
	.strip {
		display: flex;
		justify-content: space-between;
		gap: 20px;
		flex-wrap: wrap;
		padding: 22px 0;
		color: var(--muted);
		box-shadow: inset 0 1px 0 rgba(12, 12, 13, 0.1);
	}
</style>
