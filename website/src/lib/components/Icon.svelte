<script lang="ts">
	type Name = 'get' | 'plus' | 'back' | 'set';

	let { name }: { name: Name } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
	{#if name === 'get'}
		<path
			d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if name === 'plus'}
		<path
			d="M12 5v14M5 12h14"
			fill="none"
			stroke="currentColor"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
	{:else if name === 'back'}
		<path
			d="M14.5 5.5L8 12l6.5 6.5"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else if name === 'set'}
		<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
			<path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
			<circle cx="16" cy="8" r="2.5" />
			<circle cx="8" cy="16" r="2.5" />
		</g>
	{/if}
</svg>
