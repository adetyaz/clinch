<!--
	The Clinch logo: a "C" closing around a dot.
	`mark` is the symbol alone (viewBox 100×100), `wordmark` adds "clinch" (viewBox 292×100).
	Colour follows `currentColor`.
-->
<script lang="ts">
	let {
		variant = 'wordmark',
		label
	}: {
		variant?: 'mark' | 'wordmark';
		/** Accessible name. Leave out when the logo is decorative. */
		label?: string;
	} = $props();
</script>

<svg
	viewBox={variant === 'mark' ? '0 0 100 100' : '0 0 292 100'}
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
	focusable="false"
>
	<path
		d="M68.4 31.6A26 26 0 1 0 68.4 68.4"
		fill="none"
		stroke="currentColor"
		stroke-width="14"
		stroke-linecap="round"
	/>
	<circle cx="76" cy="50" r="8.5" fill="currentColor" />
	{#if variant === 'wordmark'}
		<text
			x="104"
			y="69"
			font-family="Outfit,sans-serif"
			font-weight="700"
			font-size="62"
			letter-spacing="-2.5"
			fill="currentColor">clinch</text
		>
	{/if}
</svg>
