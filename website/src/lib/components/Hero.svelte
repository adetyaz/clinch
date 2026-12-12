<script lang="ts">
	import { APK_URL } from '#lib/links.js';
	import { reveal } from '#lib/motion.js';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
</script>

<section class="hero">
	<div class="copy">
		<span class="eyebrow">For Solana Seeker · Android</span>
		<h1>Save for something real. <em>Then clinch it.</em></h1>
		<p class="lead">
			Pick one goal and a date. Part of your money stays <b class="c-safe">Safe</b>, part tries to
			<b class="c-grow">Grow</b>, and a coach tells you in plain words when to act.
		</p>
		<div class="cta">
			<a class="dl lg" href={APK_URL}><Icon name="get" />Download for Seeker</a>
			<a class="dl lg wh" href="#how">See how it works</a>
		</div>
		<p class="fine">Runs on Solana devnet with test money. Not real USDC.</p>
	</div>

	<!-- Picture of the app: decorative, the copy beside it says the same thing. -->
	<div class="hv" aria-hidden="true" {@attach reveal('play')}>
		<div class="plinth">
			<div class="phone">
				<div class="screen">
					<div class="sb">
						<span>9:41</span>
						<span>
							<svg width="34" height="12" viewBox="0 0 34 12">
								<path d="M1 9h2v3H1zM5 6h2v6H5zM9 3h2v9H9zM13 0h2v12h-2z" fill="currentColor" />
								<rect
									x="20.5"
									y="1.5"
									width="12"
									height="9"
									rx="2.5"
									fill="none"
									stroke="currentColor"
									opacity=".4"
								/>
								<rect x="22" y="3" width="7" height="6" rx="1.2" fill="currentColor" />
							</svg>
						</span>
					</div>
					<div class="pg">
						<div class="tb">
							<span class="ib"><Icon name="back" /></span>
							<span class="ib"><Icon name="set" /></span>
						</div>
						<div class="row">
							<div class="h1">Zanzibar trip</div>
							<span class="pill p-good">On track</span>
						</div>
						<div class="sub">$5,000 by Jun 14, 2027 · 88 days left</div>
						<div class="card total">
							<div class="lbl">Total value</div>
							<div class="num value">$3,180<small>.00</small></div>
							<div class="ontrack">On track. $3,050 expected by today.</div>
							<svg class="chart" viewBox="0 0 260 92">
								<defs>
									<linearGradient id="hero-chart-fill" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0" stop-color="#0c0c0d" stop-opacity=".13" />
										<stop offset="1" stop-color="#0c0c0d" stop-opacity="0" />
									</linearGradient>
								</defs>
								<path
									d="M0 78L260 20"
									stroke="#9c9c95"
									stroke-width="1.5"
									stroke-dasharray="3 4"
									fill="none"
								/>
								<path
									d="M0 78l20-4 20-4 20-4 20-8 20-2 20-8 20-4 20-8 15-6 15-3V92H0z"
									fill="url(#hero-chart-fill)"
								/>
								<path
									d="M0 78l20-4 20-4 20-4 20-8 20-2 20-8 20-4 20-8 15-6 15-3"
									fill="none"
									stroke="#0c0c0d"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
								<circle cx="190" cy="27" r="4.5" fill="#1b8a52" stroke="#f4f4f1" stroke-width="2" />
								<text x="260" y="12" text-anchor="end" fill="#6b6b65">to $5,000</text>
								<text x="190" y="90" text-anchor="middle" fill="#9c9c95">today</text>
							</svg>
							<div class="jar">
								<i class="sf" style="width:46%"></i><i class="gw" style="width:17.6%"></i>
							</div>
							<div class="row split">
								<span class="c-safe">Safe $2,300.00</span><span class="c-grow">Grow $880.00</span>
							</div>
						</div>
						<div class="card picks">
							<div class="row"><b>Grow picks</b><span class="sub">18% of goal · cap 15%</span></div>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div class="push a">
			<span class="app"><Logo variant="mark" /></span>
			<div>
				<span class="mono">Clinch · now</span>
				<b>Time to play it safer</b>
				<p>3 months to go on Zanzibar trip. Move $120 from Grow to Safe to protect it.</p>
			</div>
		</div>
		<div class="push b">
			<span class="app"><Logo variant="mark" /></span>
			<div>
				<b>Goal clinched</b>
				<p>$5,000 is safe.</p>
			</div>
		</div>
	</div>
</section>

<style>
	.hero {
		display: grid;
		grid-template-columns: 1fr 470px;
		gap: 48px;
		align-items: center;
		padding: 28px 0 40px;
	}

	.copy {
		min-width: 0;
	}

	h1 {
		font-size: 82px;
		font-weight: 600;
		letter-spacing: -0.05em;
		line-height: 0.95;
	}

	h1 em {
		font-style: normal;
		color: var(--faint);
	}

	.lead {
		font-size: 20px;
		color: var(--muted);
		max-width: 470px;
		margin: 24px 0 30px;
		font-weight: 300;
		line-height: 1.45;
	}

	.lead b {
		font-weight: 600;
	}

	/* ---------- picture ---------- */
	.hv {
		position: relative;
		min-width: 0;
	}

	.plinth {
		height: 640px;
		border-radius: 44px;
		overflow: hidden;
		position: relative;
		background-image: var(--stone), linear-gradient(160deg, #3a3d44, #141517 55%, #2b2d32);
	}

	.plinth::after {
		content: '';
		position: absolute;
		inset: auto 0 0 0;
		height: 120px;
		background: linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.55));
	}

	.phone {
		position: absolute;
		left: 50%;
		top: 92px;
		margin-left: -176px;
		width: 352px;
		height: 748px;
		border-radius: 46px;
		background: #0c0c0d;
		padding: 8px;
		box-shadow:
			0 44px 70px -24px rgba(0, 0, 0, 0.7),
			inset 0 0 0 1.5px #3d3d41;
	}

	.screen {
		height: 100%;
		border-radius: 38px;
		background: #fff;
		overflow: hidden;
		position: relative;
		display: flex;
		flex-direction: column;
		font-size: 15px;
	}

	.sb {
		height: 38px;
		flex: none;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 4px 24px 0;
		font-size: 13px;
		font-weight: 600;
		position: relative;
	}

	.sb::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 13px;
		width: 13px;
		height: 13px;
		margin-left: -6.5px;
		border-radius: 50%;
		background: #0c0c0d;
	}

	.sb span {
		display: flex;
		gap: 6px;
		align-items: center;
	}

	.pg {
		flex: 1;
		min-height: 0;
		overflow: hidden;
		padding: 4px 20px 0;
		display: flex;
		flex-direction: column;
	}

	.tb {
		height: 48px;
		flex: none;
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 8px;
	}

	.ib {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--s1);
		display: grid;
		place-items: center;
	}

	.ib :global(svg) {
		width: 20px;
		height: 20px;
	}

	.h1 {
		font-size: 28px;
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.05;
	}

	.sub {
		color: var(--muted);
		font-size: 14px;
	}

	.pg > .sub {
		margin: 4px 0 10px;
	}

	.lbl {
		font-family: var(--mono);
		font-size: 11px;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.total {
		flex: none;
		padding: 16px 18px;
	}

	.value {
		font-size: 44px;
		margin: 4px 0 6px;
	}

	.ontrack {
		font-size: 14px;
		font-weight: 500;
		color: var(--good);
	}

	.chart {
		width: 100%;
		height: auto;
		margin: 6px 0 10px;
		overflow: visible;
	}

	.chart text {
		font-family: var(--mono);
		font-size: 9.5px;
	}

	.split {
		font-size: 14px;
		font-weight: 700;
		margin-top: 8px;
	}

	.picks {
		margin-top: 12px;
		flex: none;
	}

	/* ---------- notifications ---------- */
	.push {
		position: absolute;
		background: #fff;
		border-radius: 24px;
		padding: 14px;
		box-shadow: 0 24px 50px -16px rgba(0, 0, 0, 0.4);
		display: flex;
		gap: 12px;
		width: 286px;
		z-index: 3;
	}

	.push .app {
		width: 40px;
		height: 40px;
		border-radius: 12px;
	}

	.push .mono {
		color: var(--faint);
		font-size: 10px;
	}

	.push b {
		display: block;
		font-size: 15px;
		margin: 1px 0;
	}

	.push p {
		font-size: 13.5px;
		color: var(--muted);
		line-height: 1.35;
	}

	.push.a {
		left: -44px;
		top: -22px;
	}

	.push.b {
		left: -36px;
		bottom: 22px;
		background: var(--safe);
		color: #fff;
		width: 230px;
	}

	.push.b p {
		color: rgba(255, 255, 255, 0.85);
	}

	.push.b .app {
		background: #fff;
		color: var(--safe);
	}

	/* ---------- motion: the coach arrives (headline never moves) ---------- */
	.hv:global(.play) .phone {
		animation: rise2 600ms var(--ease-out) both;
	}

	.hv:global(.play) .push.a {
		animation: drop 400ms var(--ease-out) 500ms both;
	}

	.hv:global(.play) .push.b {
		animation: rise 400ms var(--ease-out) 900ms both;
	}

	@media (max-width: 1020px) {
		.hero {
			grid-template-columns: 1fr;
		}

		h1 {
			font-size: 54px;
		}

		.push.a {
			left: 8px;
			top: 16px;
		}

		.push.b {
			left: 8px;
			bottom: 16px;
		}

		.phone {
			scale: 0.82;
			transform-origin: top center;
		}
	}

	@media (max-width: 480px) {
		h1 {
			font-size: 46px;
		}

		.lead {
			font-size: 18px;
		}

		.plinth {
			height: 560px;
			border-radius: 36px;
		}

		.phone {
			top: 84px;
			scale: 0.74;
		}

		.push.a {
			right: 8px;
			width: auto;
			max-width: 286px;
		}

		.push.b {
			width: 210px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.hv:global(.play) .phone,
		.hv:global(.play) .push.a,
		.hv:global(.play) .push.b {
			animation-name: fade;
			animation-duration: 200ms;
		}
	}
</style>
