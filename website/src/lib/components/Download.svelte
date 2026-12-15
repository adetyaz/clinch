<script lang="ts">
	import { APK_URL } from '#lib/links.js';
	import Icon from './Icon.svelte';

	// QR code for APK_URL, one string per row (1 = dark). If that link changes, generate this again.
	const QR = [
		'11111110011111100011101010001111101111111',
		'10000010111010001110001000100100101000001',
		'10111010110101110001001111000001101011101',
		'10111010000100101001110000010110001011101',
		'10111010011111101010100110111101001011101',
		'10000010000101000101000110000111101000001',
		'11111110101010101010101010101010101111111',
		'00000000010100100111010100110111000000000',
		'01110110000101000100011010001110000000110',
		'10111001101100011101100101001011111010111',
		'11001111111111000011110010101000011010110',
		'01000100010100011100110011000010101000011',
		'01010110011100011100100101010101000101110',
		'01010001101010000010110101100101001000101',
		'10111011100011001011010010100011101000011',
		'11001001111101101101001010100001001111000',
		'00010011010111011100101101010010000010010',
		'11010100011110101110010110110110110101000',
		'00001010110111010111010011111100111011000',
		'11010001001000101011111111111100110101111',
		'00100010101000001100010101111111011010110',
		'11111101101101100010001101001111011111011',
		'01001011110111100111110111000100111010110',
		'00110100000110001000110011010010010001011',
		'10011110110111000110000011101101000100100',
		'10110000010110010111001011111011101001101',
		'01111111100001000000100010101011100101011',
		'00010100010100010010101100110011100111001',
		'01001011100011001100001001010011110011011',
		'01010000011111101101000011110000100100000',
		'10101110101000011110100111110110011110000',
		'00000001101000100111010010000111001001100',
		'01010111000101101011111100101110111111110',
		'00000000101011010000011100000000100010011',
		'11111110000011000111100100100101101011000',
		'10000010101000000000000111100010100010011',
		'10111010001001011000101110010100111110101',
		'10111010100000111010110010011110100011000',
		'10111010111110111100100000000010100100111',
		'10000010101001000101100110110011110011010',
		'11111110001110101010111101010011110000010'
	];
	const N = QR.length;
	// The logo covers the middle 7x7. Error correction level Q fills in what it hides.
	const MID = (N - 7) / 2;
	const modules: { x: number; y: number }[] = [];
	QR.forEach((row, y) =>
		[...row].forEach((dark, x) => {
			const inFinder = (x < 7 && y < 7) || (x > N - 8 && y < 7) || (x < 7 && y > N - 8);
			const inMiddle = x >= MID && x < MID + 7 && y >= MID && y < MID + 7;
			if (dark === '1' && !inFinder && !inMiddle) modules.push({ x, y });
		})
	);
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
		</div>
		<p class="fine">Needs a Solana Seeker, or an Android phone with a Mobile Wallet Adapter wallet.</p>
	</div>
	<div class="qr">
		<svg viewBox="0 0 {N} {N}" role="img" aria-label="QR code to download the Clinch APK">
			{#each modules as m (`${m.x}-${m.y}`)}
				<rect x={m.x} y={m.y} width="1" height="1" rx=".2" />
			{/each}
			{#each finders as [x, y] (`${x}-${y}`)}
				<rect {x} {y} width="7" height="7" rx="1.6" />
				<rect x={x + 1} y={y + 1} width="5" height="5" rx="1" fill="#fff" />
				<rect x={x + 2} y={y + 2} width="3" height="3" rx=".7" />
			{/each}
			<rect x={MID + 0.75} y={MID + 0.75} width="5.5" height="5.5" rx="1.45" />
			<g transform="translate({MID + 1.4} {MID + 1.4}) scale(.042)" color="#fff">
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
