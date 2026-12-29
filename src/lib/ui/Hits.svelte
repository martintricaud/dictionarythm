<script lang="ts">
	import type { PlannedHit } from '../core/groove';

	/** The hits of one lane, over a cycle of `span` beats that starts at `from`. Taller is louder, paler is a repeat. */
	let { hits, span, from = 0, steps = 16 }: { hits: PlannedHit[]; span: number; from?: number; steps?: number } = $props();
	const width = $derived(Math.min(6, 75 / steps));
</script>

{#each hits as h (h.at)}
	<i class={{ repeat: h.repeat }} style:left="{((h.x - from) / span) * 100}%" style:width="{width}%" style:height="{Math.max(14, h.vel * 92)}%"></i>
{/each}

<style>
	i { position: absolute; bottom: 0; background: var(--hit); border-radius: 2px 2px 0 0; pointer-events: none; }
	.repeat { opacity: 0.4; }
</style>
