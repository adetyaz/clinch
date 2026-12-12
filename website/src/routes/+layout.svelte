<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<!-- favicon.ico in static/ is also the icon wallets show for the app (identity.icon in app/src/app/_layout.tsx). -->
	<link rel="icon" href="/favicon.ico" sizes="any" />
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/icon-512.png" />
</svelte:head>

<div class="site">
	<div class="shell">
		{@render children()}
	</div>
</div>
