import type { Attachment } from 'svelte/attachments';

type Mode = 'play' | 'transition';

/**
 * Runs a section's motion once, the first time it scrolls into view.
 *
 * - `play`: adds the `play` class, which starts CSS keyframe animations.
 * - `transition`: adds `pre` for one frame (the start state, with transitions off),
 *   then removes it so every CSS transition runs from the start state to the resting one.
 *
 * Content is in its resting, visible state by default. If the observer never fires,
 * nothing is left blank.
 */
export function reveal(mode: Mode, threshold = 0.35): Attachment<HTMLElement> {
	return (node) => {
		if (typeof IntersectionObserver === 'undefined') return;

		let frame = 0;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (!entry.isIntersecting) continue;
					observer.disconnect();

					if (mode === 'play') {
						node.classList.add('play');
					} else {
						node.classList.add('pre');
						void node.offsetWidth; // apply the start state before transitions return
						frame = requestAnimationFrame(() => node.classList.remove('pre'));
					}
				}
			},
			{ threshold }
		);

		observer.observe(node);

		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			node.classList.remove('pre');
		};
	};
}
