<script lang="ts">
	import { untrack } from 'svelte';
	import { edit, entriesOf, envOf, saveRhythm, select } from '../app';
	import { termName } from '../core/brief';
	import { drumFor, editFeel, editRegion, editTerms, freeze, named, removeRegion, uid, type PlannedRegion, type PlannedTrack } from '../core/groove';
	import { ref, type Op } from '../core/rhythm';
	import { DRUMS, type Drum } from '../data/drums';
	import { app } from '../store.svelte';
	import Knob from './Knob.svelte';

	/** Everything that belongs to the selected region: its formula, its time, and the feel of each voice. */
	let { region: r, track: t }: { region: PlannedRegion; track: PlannedTrack } = $props();

	const id = $derived(r.region.id);
	const env = $derived(envOf(app.state.own.rhythms));
	const entries = $derived(entriesOf(app.state).toSorted((a, b) => a.name.localeCompare(b.name)));
	const unnamed = $derived(!!r.region.loop || r.region.terms.length > 1 || r.region.terms.some((x) => x.of.kind !== 'ref'));
	let name = $state('');

	const save = () => {
		const entry = {
			id: uid(), name: name.trim(), rhythm: freeze(r.region, env),
			on: r.voices.length === 1 && !r.voices[0].role
				? drumFor(t.track, r.voices[0].lane, env)
				: (Object.fromEntries(r.voices.map((v) => [v.role, drumFor(t.track, v.role, env)])) as Record<string, Drum>)
		};
		app.update(saveRhythm(entry));
		app.update(edit(editRegion(id, (x) => ({ ...x, loop: undefined, terms: [named(entry.id)] }))));
		name = '';
	};
	const swingFrom = (role: string, pair: string) => {
		const { swing } = untrack(() => app.state.groove);
		app.update(edit(editFeel(id, role, { swing: pair ? { by: swing.by || 1 / 6, pair: pair === '1' ? 1 : 0.5 } : undefined })));
	};
</script>

<section class="inspector" aria-label="Selected region">
	<div class="row">
		{#each r.region.terms as term, i (i)}
			{#if i}
				<select class="op" aria-label="Operator" value={term.op}
					onchange={(e) => { const op = e.currentTarget.value as Op; app.update(edit(editTerms(id, (ts) => ts.map((x, j) => (j === i ? { ...x, op } : x))))); }}>
					<option value="+">+</option><option value="-">−</option><option value="*">×</option>
				</select>
			{/if}
			<span class="term">
				{#if term.of.kind === 'ref'}
					<select aria-label="Rhythm" value={term.of.id}
						onchange={(e) => { const of = ref(e.currentTarget.value); app.update(edit(editTerms(id, (ts) => ts.map((x, j) => (j === i ? { ...x, of } : x))))); }}>
						{#each entries as e (e.id)}<option value={e.id}>{e.name}</option>{/each}
					</select>
				{:else}<span class="taps">{termName(term, env)}</span>{/if}
				<Knob knob="velocity" place={{ region: id, term: i }} />
				<button class="quiet" aria-label="Remove {termName(term, env)}" title="Remove" onclick={() => app.update(edit(editTerms(id, (ts) => ts.filter((_, j) => j !== i))))}>✕</button>
			</span>
		{/each}
		<button class="add" aria-label="Add a term" title="Add a term" onclick={() => app.update(edit(editTerms(id, (ts) => [...ts, named('eight')])))}>+</button>
		{#if unnamed}
			<form class="row" onsubmit={(e) => { e.preventDefault(); if (name.trim()) save(); }}>
				<input bind:value={name} placeholder="Name" aria-label="Name this rhythm" autocomplete="off" /><button disabled={!name.trim()}>Save</button>
			</form>
		{/if}
		<button class="end" onclick={() => { app.update(edit(removeRegion(id))); app.update(select(null)); }}>Delete region</button>
	</div>

	<div class="row knobs">
		<Knob knob="start" place={{ region: id }} /><Knob knob="speed" place={{ region: id }} /><Knob knob="loop" place={{ region: id }} />
		{#if t.lanes.length > 1 && r.voices.length === 1 && !r.voices[0].role}
			<select aria-label="Lane" title="Lane" value={r.voices[0].lane} onchange={(e) => { const lane = e.currentTarget.value; app.update(edit(editRegion(id, (x) => ({ ...x, lane })))); }}>
				{#each t.lanes as l (l.role)}<option value={l.role}>{DRUMS[l.drum]} lane</option>{/each}
			</select>
		{/if}
		{#each r.voices as v (v.role)}
			<span class="voice">
				{#if r.voices.length > 1}<span class="who">{DRUMS[t.lanes.find((l) => l.role === v.lane)?.drum ?? 'snare']}</span>{/if}
				<Knob knob="drag" place={{ region: id, role: v.role }} />
				{#if v.swings}
					<Knob knob="ownSwing" place={{ region: id, role: v.role }} />
					<select aria-label="Swing source" value={String(r.region.feel[v.role]?.swing?.pair ?? '')} onchange={(e) => swingFrom(v.role, e.currentTarget.value)}>
						<option value="">same as groove</option><option value="1">own, 8ths</option><option value="0.5">own, 16ths</option>
					</select>
				{:else}<span class="who">in triplets</span>{/if}
			</span>
		{/each}
	</div>
</section>

<style>
	/* Sits under the track of its region, above the playhead that crosses the stage. */
	.inspector { position: relative; z-index: 4; border-top: 2px solid var(--go); background: var(--bg); }
	.inspector > .row { padding: 4px; }
	.knobs { border-top: 1px solid var(--line); gap: 0; }
	.term { display: inline-flex; align-items: center; border: 1px solid var(--edge); border-radius: 6px; }
	.term select { border: 0; font-weight: 650; }
	.taps { padding: 0 8px; font-weight: 650; }
	.add { border-style: dashed; }
	.end { margin-left: auto; }
	.voice { display: inline-flex; align-items: center; border-left: 1px solid var(--edge); }
	.who { padding: 0 7px; font-size: 13px; color: var(--dim); }
	.knobs select { border: 0; font-size: 13px; }
	input { width: 120px; }
</style>
