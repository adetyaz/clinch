<script lang="ts">
	import Icon from './Icon.svelte';

	const items = [
		{
			q: 'Is this real money?',
			a: 'No. Clinch runs on Solana devnet. You save with test USDC from the in-app faucet, and Grow tokens are devnet copies priced at the live CoinGecko price.'
		},
		{
			q: 'Which phone do I need?',
			a: 'A Solana Seeker, or any Android phone with a wallet that supports Mobile Wallet Adapter. There is no iPhone version.'
		},
		{
			q: 'Can Clinch move my money without me?',
			a: 'Only if you turn on auto-clinch. It moves exactly your goal amount into Safe the moment you reach it, and anything extra keeps growing. Every other move needs your signature.'
		},
		{
			q: 'What if a Grow token crashes?',
			a: 'The coach flags it and offers one move with the exact amount, such as "Move $310 from BONK to Safe". Nothing moves until you sign.'
		},
		{
			q: 'Why does Grow shrink near my date?',
			a: 'With less time left, there is less time to recover from a drop. Clinch suggests up to 70% in Grow with over a year to go, and none in the last month.'
		},
		{
			q: 'Can I take my money out early?',
			a: 'Yes. Move Grow to Safe, then withdraw. Before your date, Clinch asks you to confirm, because withdrawing ends the goal.'
		},
		{
			q: 'Does it cost anything?',
			a: 'No. It is free to try, and Clinch covers the devnet network fees.'
		}
	];

	// First question open by default.
	let open = $state(items.map((_, i) => i === 0));

	function reducedMotion() {
		return matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	function toggle(i: number) {
		const panel = document.getElementById(`faq-a-${i}`);
		if (!panel) return;

		if (open[i]) {
			// Close: pin the current height, then animate to 0.
			panel.style.height = `${panel.scrollHeight}px`;
			void panel.offsetHeight;
			panel.style.height = '0px';
			open[i] = false;
			return;
		}

		open[i] = true;
		if (reducedMotion()) {
			// Height jumps; only the opacity fades.
			panel.style.height = 'auto';
			return;
		}

		// Open: animate from 0 to the measured height, then let it size itself.
		panel.style.height = `${panel.scrollHeight}px`;
		panel.addEventListener('transitionend', function done(event) {
			if (event.propertyName !== 'height') return;
			panel.removeEventListener('transitionend', done);
			if (open[i]) panel.style.height = 'auto';
		});
	}
</script>

<section class="blk faq" id="faq" aria-labelledby="faq-title">
	<div>
		<span class="eyebrow">Questions</span>
		<h2 id="faq-title">Before you download.</h2>
	</div>
	<div class="qas">
		{#each items as item, i (item.q)}
			<div class="qa" data-open={open[i] ? '' : undefined}>
				<h3>
					<button
						type="button"
						id="faq-q-{i}"
						aria-expanded={open[i]}
						aria-controls="faq-a-{i}"
						onclick={() => toggle(i)}
					>
						<span>{item.q}</span>
						<span class="ic2"><Icon name="plus" /></span>
					</button>
				</h3>
				<div
					class="ans"
					id="faq-a-{i}"
					role="region"
					aria-labelledby="faq-q-{i}"
					inert={!open[i]}
				>
					<p>{item.a}</p>
				</div>
			</div>
		{/each}
	</div>
</section>

<style>
	.faq {
		display: grid;
		grid-template-columns: 0.8fr 1.2fr;
		gap: 48px;
		align-items: start;
	}

	.faq > div {
		min-width: 0;
	}

	.qa {
		background: #fff;
		border-radius: 24px;
		margin-bottom: 8px;
	}

	h3 {
		font: inherit;
	}

	button {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		padding: 20px 20px 20px 24px;
		font-size: 18px;
		font-weight: 600;
		letter-spacing: -0.01em;
		cursor: pointer;
		border-radius: 24px;
	}

	button:focus-visible {
		outline: 2px solid var(--ink);
		outline-offset: 2px;
	}

	.ic2 {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--s1);
		display: grid;
		place-items: center;
		flex: none;
		transition:
			transform 200ms var(--ease-out),
			background-color 150ms ease-out,
			color 150ms ease-out;
	}

	.ic2 :global(svg) {
		width: 15px;
		height: 15px;
	}

	.qa[data-open] .ic2 {
		transform: rotate(45deg);
		background: var(--ink);
		color: #fff;
	}

	.ans {
		height: 0;
		overflow: hidden;
		opacity: 0;
		transition:
			height 200ms var(--ease-out),
			opacity 200ms var(--ease-out);
	}

	/* Open without JS too (the first answer is open in the static HTML). */
	.qa[data-open] .ans {
		height: auto;
		opacity: 1;
	}

	.ans p {
		padding: 0 24px 22px;
		color: var(--muted);
		font-size: 16px;
		line-height: 1.5;
		max-width: 560px;
	}

	@media (max-width: 1020px) {
		.faq {
			grid-template-columns: 1fr;
			gap: 20px;
		}
	}

	@media (max-width: 480px) {
		button {
			font-size: 17px;
			padding: 18px 16px 18px 20px;
		}

		.ans p {
			padding: 0 20px 20px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ans {
			transition: opacity 200ms ease-out;
		}

		.ic2 {
			transition-property: background-color, color;
		}
	}
</style>
