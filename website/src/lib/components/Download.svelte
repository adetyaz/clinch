<script lang="ts">
	import { APK_URL, DAPP_STORE_URL } from '#lib/links.js';
	import Icon from './Icon.svelte';

	// PLACEHOLDER QR: a random-looking pattern, not a real code. It does not scan.
	// Replace with a QR code for APK_URL once the download link exists.
	const N = 25;
	const modules: { x: number; y: number }[] = [];
	let r = 7;
	for (let y = 0; y < N; y++) {
		for (let x = 0; x < N; x++) {
			r = (r * 1103515245 + 12345) & 0x7fffffff;
			const inFinder = (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
			const inMiddle = x > 9 && x < 15 && y > 9 && y < 15;
			if (!inFinder && !inMiddle && (r >> 8) % 5 < 2) modules.push({ x, y });
		}
	}
	const finders = [
		[0, 0],
		[N - 7, 0],
		[0, N - 7]
	];
</script>

<section class="get" id="get-clinch" aria-labelledby="get-title">
	<div class="copy">
		<h2 id="get-title">Get Clinch on your Seeker.</h2>
		<p>
			Free to try. Clinch runs on Solana devnet, so you save with test USDC from the in-app faucet.
			No real money needed.
		</p>
		<div class="cta">
			<a class="dl lg wh on-dark" href={APK_URL}><Icon name="get" />Download for Android</a>
			<a class="dl lg line on-dark" href={DAPP_STORE_URL}>Solana dApp Store</a>
		</div>
		<p class="fine">Needs a Solana Seeker, or an Android phone with a Mobile Wallet Adapter wallet.</p>
	</div>
	<div class="qr">
		<!-- Placeholder QR pattern (not a real code). -->
		<svg viewBox="0 0 25 25" role="img" aria-label="QR code placeholder">
			{#each modules as m (`${m.x}-${m.y}`)}
				<rect x={m.x} y={m.y} width="1" height="1" rx=".3" />
			{/each}
			{#each finders as [x, y] (`${x}-${y}`)}
				<rect {x} {y} width="7" height="7" rx="1.6" />
				<rect x={x + 1} y={y + 1} width="5" height="5" rx="1" fill="#fff" />
				<rect x={x + 2} y={y + 2} width="3" height="3" rx=".7" />
			{/each}
			<rect x="10" y="10" width="5" height="5" rx="1.3" />
			<g transform="translate(10.6 10.6) scale(.038)" color="#fff">
				<path
					d="M68.4 31.6A26 26 0 1 0 68.4 68.4"
					fill="none"
					stroke="currentColor"
					stroke-width="14"
					stroke-linecap="round"
				/>
				<circle cx="76" cy="50" r="8.5" fill="currentColor" />
			</g>
		</svg>
		<span class="mono">Scan with your Seeker</span>
	</div>
</section>

<style>
	.get {
		margin-top: 88px;
		background-image: var(--stone), linear-gradient(135deg, #2e3137, #101113 55%, #34373e);
		border-radius: 44px;
		color: #fff;
		padding: 64px 56px;
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 40px;
		align-items: center;
	}

	.copy {
		min-width: 0;
	}

	h2 {
		font-size: 64px;
		font-weight: 600;
		letter-spacing: -0.045em;
		line-height: 0.96;
		max-width: 540px;
	}

	.copy > p:not(.fine) {
		color: #c8c8c4;
		font-size: 18px;
		font-weight: 300;
		margin: 18px 0 28px;
		max-width: 460px;
	}

	.fine {
		color: #8f8f8a;
	}

	.qr {
		background: #fff;
		color: var(--ink);
		border-radius: 32px;
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		align-items: center;
		box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.6);
	}

	.qr svg {
		width: 176px;
		height: 176px;
	}

	.qr .mono {
		color: var(--muted);
	}

	@media (max-width: 1020px) {
		.get {
			grid-template-columns: 1fr;
			padding: 40px 24px;
		}

		h2 {
			font-size: 38px;
		}

		.qr {
			justify-self: start;
		}
	}

	@media (max-width: 480px) {
		.get {
			border-radius: 36px;
		}

		.cta .dl {
			width: 100%;
			justify-content: center;
		}
	}
</style>
