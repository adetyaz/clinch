<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Footer from '#lib/components/Footer.svelte';
	import Nav from '#lib/components/Nav.svelte';
	import { APK_URL } from '#lib/links.js';

	const missing = $derived(page.status === 404);
	const heading = $derived(missing ? "This page isn't here." : 'Something went wrong on our side.');
	const line = $derived(
		missing
			? 'The link may be old, or the page moved.'
			: 'Try again in a minute. Nothing you saved is affected.'
	);
</script>

<Nav />
<main class="err">
	<span class="eyebrow">Error {page.status}</span>
	<h1>{heading}</h1>
	<p class="lead">{line}</p>
	<div class="cta">
		<a class="dl lg" href={resolve('/')}>Back to Clinch</a>
		<a class="dl lg wh" href={APK_URL}>Download the app</a>
	</div>
</main>
<Footer />

<style>
	.err {
		padding: 120px 0 96px;
		max-width: 820px;
	}

	h1 {
		font-size: 82px;
		font-weight: 600;
		letter-spacing: -0.05em;
		line-height: 0.95;
	}

	.lead {
		font-size: 20px;
		color: var(--muted);
		max-width: 470px;
		margin: 24px 0 30px;
		font-weight: 300;
		line-height: 1.45;
	}

	@media (max-width: 1020px) {
		.err {
			padding: 72px 0 64px;
		}

		h1 {
			font-size: 54px;
		}
	}

	@media (max-width: 480px) {
		h1 {
			font-size: 46px;
		}

		.lead {
			font-size: 18px;
		}
	}
</style>
