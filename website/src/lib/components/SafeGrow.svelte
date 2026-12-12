<script lang="ts">
	import { reveal } from '#lib/motion.js';

	// Grow cap by time left. `t` is the share of the column that stays amber.
	const caps = [
		{ t: 0.7, pct: '70%', label: 'Over 12 months' },
		{ t: 0.5, pct: '50%', label: '6 to 12 months' },
		{ t: 0.3, pct: '30%', label: '3 to 6 months' },
		{ t: 0.15, pct: '15%', label: '1 to 3 months' },
		{ t: 0, pct: '0%', label: 'Under 1 month' }
	];
</script>

<section class="blk" aria-labelledby="safe-grow-title">
	<span class="eyebrow" id="safe-grow">Safe and Grow</span>
	<h2 id="safe-grow-title">Two parts. Two colours. You always know which is which.</h2>
	<div class="bento" {@attach reveal('transition')}>
		<div class="bx sfc b3">
			<span class="pill tag">Safe</span>
			<div class="num">$2,300<small>.00</small></div>
			<svg class="ln" viewBox="0 0 400 56" preserveAspectRatio="none" aria-hidden="true">
				<path
					d="M0 28H400"
					stroke="currentColor"
					stroke-width="2.5"
					fill="none"
					vector-effect="non-scaling-stroke"
				/>
			</svg>
			<h3>Money that stays put</h3>
			<p>Held in USDC. It does not move with the market.</p>
		</div>
		<div class="bx gwc b3">
			<span class="pill tag">Grow</span>
			<div class="num">$880<small>.00</small></div>
			<svg class="ln gl" viewBox="0 0 400 56" preserveAspectRatio="none" aria-hidden="true">
				<path
					d="M0 46l30-6 30 4 30-12 30 3 30-10 30 6 30-14 30 4 30-9 30 5 30-12 40-9"
					stroke="currentColor"
					stroke-width="2.5"
					fill="none"
					stroke-linejoin="round"
					vector-effect="non-scaling-stroke"
				/>
			</svg>
			<h3>Money that tries to grow</h3>
			<p>Up to 5 tokens, priced live. Each one carries a Low, Medium or High risk label.</p>
		</div>
		<div class="bx b4">
			<div class="caps">
				{#each caps as cap, i (cap.label)}
					<div class="cap">
						<div class="col" aria-hidden="true">
							<i style="--t:{cap.t};transition-delay:{i * 80}ms"></i>
						</div>
						<b>{cap.pct}</b>
						<span class="mono">{cap.label}</span>
					</div>
				{/each}
			</div>
			<h3>Grow shrinks as your date gets closer</h3>
			<p>
				The share Clinch suggests for Grow drops with the time left, so a late dip can't undo the
				goal.
			</p>
		</div>
		<div class="bx dkc b2">
			<span class="pill tag">Clinch</span>
			<h3 class="safe-line">$5,000<br />is safe.</h3>
			<p>
				Hit your goal and Clinch moves exactly that amount to Safe. A crash tomorrow can't take it
				away.
			</p>
		</div>
	</div>
</section>

<style>
	.bento {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 12px;
		margin-top: 32px;
	}

	.bx {
		border-radius: 32px;
		padding: 26px;
		background: #fff;
		min-height: 300px;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.bx .tag {
		align-self: flex-start;
		font-size: 13px;
		padding: 5px 12px;
	}

	.bx h3 {
		font-size: 27px;
		font-weight: 600;
		letter-spacing: -0.025em;
		line-height: 1.1;
		margin-top: auto;
	}

	.bx p {
		font-size: 15.5px;
		margin-top: 8px;
		opacity: 0.78;
		max-width: 400px;
	}

	.bx .num {
		font-size: 58px;
		margin-top: 22px;
	}

	.b3 {
		grid-column: span 3;
	}

	.b4 {
		grid-column: span 4;
	}

	.b2 {
		grid-column: span 2;
	}

	.bx.sfc {
		background: var(--safe-soft);
		color: var(--safe-deep);
	}

	.bx.sfc .tag {
		background: var(--safe);
		color: #fff;
	}

	.bx.gwc {
		background: var(--grow-soft);
		color: var(--grow-deep);
	}

	.bx.gwc .tag {
		background: var(--grow);
		color: #fff;
	}

	.bx.dkc {
		background: var(--ink);
		color: #fff;
	}

	.bx.dkc .tag {
		background: #fff;
		color: var(--ink);
	}

	.bx .safe-line {
		font-size: 44px;
		letter-spacing: -0.04em;
		line-height: 1;
	}

	.ln {
		width: 100%;
		height: 56px;
		margin: 14px 0 18px;
	}

	/* Grow line draws in; the Safe line never moves. */
	.gl {
		clip-path: inset(0 0 0 0);
		transition: clip-path 900ms var(--ease-in-out);
	}

	.bento:global(.pre) .gl {
		clip-path: inset(0 100% 0 0);
	}

	/* ---------- Grow cap columns ---------- */
	.caps {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 8px;
		margin-bottom: 22px;
	}

	.cap {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}

	.col {
		height: 116px;
		border-radius: 14px;
		overflow: hidden;
		position: relative;
		background: var(--safe);
	}

	.col i {
		position: absolute;
		inset: 0;
		background: var(--grow);
		transform-origin: 50% 0;
		transform: scaleY(var(--t));
		transition: transform 600ms var(--ease-out);
	}

	.bento:global(.pre) .col i {
		transform: scaleY(1);
	}

	.cap b {
		font-size: 20px;
		font-weight: 700;
		letter-spacing: -0.02em;
	}

	.cap .mono {
		color: var(--muted);
		font-size: 10px;
	}

	@media (max-width: 1020px) {
		.bento {
			grid-template-columns: 1fr;
		}

		.b2,
		.b3,
		.b4 {
			grid-column: auto;
		}
	}

	@media (max-width: 480px) {
		.bx {
			padding: 22px 20px;
			min-height: 0;
			gap: 0;
		}

		.bx h3 {
			margin-top: 18px;
		}

		.bx .num {
			font-size: 48px;
		}

		.caps {
			gap: 5px;
		}

		.col {
			height: 96px;
			border-radius: 12px;
		}

		.cap b {
			font-size: 17px;
		}

		.cap .mono {
			font-size: 9px;
			letter-spacing: 0.02em;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.gl {
			transition: opacity 200ms ease-out;
		}

		.bento:global(.pre) .gl {
			clip-path: inset(0 0 0 0);
			opacity: 0;
		}

		.col i {
			transition-duration: 0ms;
		}
	}
</style>
