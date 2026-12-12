<script lang="ts">
	import { COINGECKO_URL } from '#lib/links.js';
</script>

<footer class="sfoot">
	<div class="lnk">
		<span>Grow it. Clinch it.</span>
		<span
			>Devnet test money. Not real USDC. · <a
				class="cg-link"
				href={COINGECKO_URL}
				target="_blank"
				rel="noopener noreferrer">Data provided by CoinGecko</a
			></span
		>
	</div>
	<div class="giant" aria-hidden="true">clinch</div>
</footer>

<style>
	.sfoot {
		padding: 44px 0 0;
		overflow: hidden;
	}

	.lnk {
		display: flex;
		justify-content: space-between;
		font-size: 14px;
		color: var(--muted);
		gap: 16px;
		flex-wrap: wrap;
	}

	/* 340px at full width, scaled with the viewport below that so it never clips sideways. */
	.giant {
		font-size: min(340px, 36vw);
		font-weight: 700;
		letter-spacing: -0.065em;
		line-height: 0.74;
		text-align: center;
		margin-top: 30px;
		height: 0.624em;
		overflow: hidden;
		background: linear-gradient(#0c0c0d, rgba(12, 12, 13, 0.15));
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		user-select: none;
	}
</style>
