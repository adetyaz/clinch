<script lang="ts">
	import Download from '#lib/components/Download.svelte';
	import Faq from '#lib/components/Faq.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import HowItWorks from '#lib/components/HowItWorks.svelte';
	import Nav from '#lib/components/Nav.svelte';
	import SafeGrow from '#lib/components/SafeGrow.svelte';
	import Strip from '#lib/components/Strip.svelte';
</script>

<Nav />
<main>
	<Hero />
	<Strip />
	<HowItWorks />
	<SafeGrow />
	<Faq />
	<Download />
</main>
<Footer />
