<script lang="ts">
	import { resolve } from '$app/paths';
	import { APK_URL } from '#lib/links.js';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';

	const home = resolve('/');
</script>

<header class="nav">
	<a class="home" href={home}><Logo label="Clinch" /></a>
	<nav aria-label="Sections">
		<a href="{home}#how">How it works</a>
		<a href="{home}#safe-grow">Safe and Grow</a>
		<a href="{home}#faq">Questions</a>
	</nav>
	<a class="dl" href={APK_URL}><Icon name="get" />Download</a>
</header>

<style>
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 22px 0;
	}

	.home {
		border-radius: 8px;
	}

	.home :global(svg) {
		height: 32px;
		width: auto;
	}

	nav {
		display: flex;
		gap: 30px;
		font-size: 15px;
		color: var(--muted);
	}

	nav a {
		color: inherit;
		border-radius: 99px;
	}

	.home:focus-visible,
	nav a:focus-visible {
		outline: 2px solid var(--ink);
		outline-offset: 3px;
	}

	@media (hover: hover) and (pointer: fine) {
		nav a {
			transition: color 150ms ease;
		}

		nav a:hover {
			color: var(--ink);
		}
	}

	@media (max-width: 1020px) {
		nav {
			display: none;
		}
	}
</style>
