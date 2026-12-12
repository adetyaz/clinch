<script lang="ts">
	import { reveal } from '#lib/motion.js';
</script>

<section class="blk" aria-labelledby="how-title">
	<span class="eyebrow" id="how">How it works</span>
	<h2 id="how-title">Three steps, about a minute.</h2>
	<div class="how" {@attach reveal('transition')}>
		<div>
			<div class="illo" aria-hidden="true">
				<div class="f">Zanzibar trip<span>$5,000</span></div>
				<div class="chips"><span>3 months</span><span class="on">6 months</span><span>1 year</span></div>
			</div>
			<span class="mono">Step 1</span>
			<b>Set a goal and a date</b>
			<p>Name it, set the amount and pick the day. Clinch draws the path from today to that day.</p>
		</div>
		<div>
			<div class="illo" aria-hidden="true">
				<div class="bar3"><i class="s"></i><i class="g"></i></div>
				<div class="row amt"><span class="c-safe">$700 Safe</span><span class="c-grow">$300 Grow</span></div>
				<div class="chips3"><span>0%</span><span>15%</span><span class="on">30% Grow</span></div>
			</div>
			<span class="mono">Step 2</span>
			<b>Split it: Safe and Grow</b>
			<p>
				Choose how much stays put, then pick up to 5 tokens for the rest. Every token shows its risk.
			</p>
		</div>
		<div>
			<div class="illo dk" aria-hidden="true">
				<p>BONK dropped 23% today. Moving it to Safe protects what you have.</p>
				<div class="btn wh">Move $310 from BONK to Safe</div>
			</div>
			<span class="mono">Step 3</span>
			<b>Follow the coach, then clinch</b>
			<p>
				Fall behind and the coach offers one move with its exact dollar amount. Hit the goal and it
				locks in.
			</p>
		</div>
	</div>
</section>

<style>
	.how {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
		margin-top: 32px;
	}

	.how > div {
		background: #fff;
		border-radius: 32px;
		padding: 10px 10px 24px;
		min-width: 0;
	}

	.illo {
		background: var(--s1);
		border-radius: 22px;
		height: 176px;
		padding: 18px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 10px;
	}

	.f {
		background: #fff;
		border-radius: 14px;
		padding: 11px 14px;
		font-size: 15px;
		font-weight: 600;
		display: flex;
		justify-content: space-between;
	}

	.f span {
		color: var(--faint);
		font-weight: 400;
	}

	.chips,
	.chips3 {
		display: flex;
		gap: 6px;
	}

	.chips span,
	.chips3 span {
		font-size: 12.5px;
		font-weight: 500;
		padding: 6px 11px;
		border-radius: 99px;
		background: #fff;
		white-space: nowrap;
	}

	.chips span.on,
	.chips3 span.on {
		background: var(--ink);
		color: #fff;
	}

	.illo.dk {
		background: var(--ink);
		color: #fff;
	}

	.illo.dk p {
		font-size: 14.5px;
		line-height: 1.4;
	}

	.illo.dk .btn {
		height: 46px;
		font-size: 14.5px;
		padding: 0 12px;
	}

	.how .mono {
		color: var(--faint);
		margin: 20px 14px 6px;
		display: block;
	}

	.how > div > b {
		font-size: 21px;
		font-weight: 600;
		letter-spacing: -0.015em;
		display: block;
		margin: 0 14px;
	}

	.how > div > p {
		color: var(--muted);
		font-size: 15.5px;
		margin: 6px 14px 0;
	}

	/* ---------- step 2: the split happens ---------- */
	.bar3 {
		position: relative;
		height: 16px;
		border-radius: 99px;
		background: #fff;
		overflow: hidden;
	}

	.bar3 i {
		position: absolute;
		inset: 0;
		transform-origin: 0 50%;
		transition: transform 400ms var(--ease-out) 150ms;
	}

	.bar3 .s {
		background: var(--safe);
		transform: scaleX(0.7);
	}

	.bar3 .g {
		background: var(--grow);
		transform: translateX(70%) scaleX(0.3);
	}

	.amt {
		font-weight: 700;
		font-size: 15px;
	}

	.chips3 span {
		transition:
			background-color 150ms ease-out,
			color 150ms ease-out;
	}

	/* Start state: all Safe, first chip picked */
	.how:global(.pre) .bar3 .s {
		transform: scaleX(1);
	}

	.how:global(.pre) .bar3 .g {
		transform: translateX(100%) scaleX(0);
	}

	.how:global(.pre) .chips3 span.on {
		background: #fff;
		color: var(--ink);
	}

	.how:global(.pre) .chips3 span:first-child {
		background: var(--ink);
		color: #fff;
	}

	@media (max-width: 1020px) {
		.how {
			grid-template-columns: 1fr;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bar3 i {
			transition-duration: 0ms;
		}
	}
</style>
