<script lang="ts">
	import { clamp } from 'remeda';
	import { edit, envOf } from '../app';
	import { KNOBS, type KnobId, type Place } from '../knobs';
	import { app } from '../store.svelte';
	import { grip } from './grip';

	/** A value that is dragged sideways, moved with the arrow keys, and reset with a double click. */
	let { knob, place = {} }: { knob: KnobId; place?: Place } = $props();

	const spec = $derived(KNOBS[knob]);
	const env = $derived(envOf(app.state.own.rhythms));
	const value = $derived(spec.get(app.state.groove, place, env));
	const text = $derived(spec.show(value));
	const set = (v: number) => app.update(edit(spec.set(clamp(v, spec), place, env)));

	const STEPS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };
	const onkeydown = (e: KeyboardEvent) => {
		if (!(e.key in STEPS)) return;
		e.preventDefault();
		set(value + STEPS[e.key]);
	};
</script>

<span
	class="knob" role="slider" tabindex="0" title={spec.label}
	aria-label={spec.label} aria-valuemin={spec.min} aria-valuemax={spec.max} aria-valuenow={value} aria-valuetext={text.join(' ')}
	{onkeydown}
	ondblclick={() => set(spec.rest(app.state.groove, place, env))}
	{@attach grip(() => ({ kind: 'knob', knob, place, from: value }))}
>{text[0]} <b>{text[1]}</b>{text[2]?.startsWith('/') ? text[2] : ` ${text[2] ?? ''}`}</span>

<style>
	.knob {
		padding: 3px 7px; white-space: nowrap; cursor: ew-resize; user-select: none; touch-action: pan-y;
		font-size: 13px; color: var(--dim); font-variant-numeric: tabular-nums;
	}
	.knob:hover b { text-decoration: underline; text-underline-offset: 3px; }
	b { color: var(--ink); }
</style>
