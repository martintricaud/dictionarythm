<script lang="ts">
	import { buildGroove, entriesOf, envOf, removeGroove, removeRhythm, useGroove, useRhythm } from '../app';
	import { meterName } from '../core/brief';
	import { STRAIGHT, newTrack, plan, type Groove } from '../core/groove';
	import { GROOVES, KNOWN, type Entry } from '../data/dictionary';
	import { DRUMS } from '../data/drums';
	import { isPlaying, transport, type Source } from '../machines/transport';
	import { app } from '../store.svelte';
	import Hits from './Hits.svelte';

	type Card = { key: string; about: Partial<Entry>; name: string; groove: Groove; source: Source; own: boolean; group?: number[]; use: () => void; remove: () => void };
	const env = $derived(envOf(app.state.own.rhythms));
	const cards = $derived.by((): Card[] => {
		const { own, tab } = app.state;
		if (tab === 'rhythms')
			return entriesOf(app.state).map((e) => ({
				key: e.id, about: e, name: e.name, group: e.group, own: own.rhythms.includes(e),
				groove: { bpm: 100, swing: STRAIGHT, tracks: [newTrack(e, env)] },
				source: { kind: 'rhythm', id: e.id },
				use: () => app.update(useRhythm(e)), remove: () => app.update(removeRhythm(e.id))
			}));
		return [...own.grooves.map((g) => ({ about: {}, own: true, ...g })), ...GROOVES.map((g) => ({ id: g.id, name: g.name, about: g, own: false, groove: buildGroove(g) }))].map((g) => ({
			key: g.id, about: g.about, name: g.name, own: g.own, groove: g.groove,
			source: { kind: 'entry', id: g.id },
			use: () => app.update(useGroove(g.groove)), remove: () => app.update(removeGroove(g.id))
		}));
	});
	const words = $derived(app.state.query.toLowerCase().trim());
	const found = $derived(
		cards
			.map((c) => ({ ...c, plan: plan(c.groove, env) }))
			.filter((c) => !words || [c.name, c.about.say, c.about.heard, c.about.ask, ...Object.values(c.about.as ?? {}), ...c.plan.tracks.flatMap((t) => t.lanes.map((l) => DRUMS[l.drum]))].join(' ').toLowerCase().includes(words))
	);
</script>

<div class="row tools">
	<div class="tabs">
		{#each ['rhythms', 'grooves'] as const as tab (tab)}
			<button aria-pressed={app.state.tab === tab} onclick={() => app.update((a) => ({ ...a, tab }))}>{tab}</button>
		{/each}
	</div>
	<input type="search" placeholder="Search" aria-label="Search the dictionary" value={app.state.query} oninput={(e) => { const query = e.currentTarget.value; app.update((a) => ({ ...a, query })); }} />
</div>

<div class="cards">
	{#each found as c (c.key)}
		{const playing = $derived(isPlaying(app.state.transport, c.source))}
		{const lanes = $derived(c.plan.tracks.flatMap((t) => t.lanes))}
		<article>
			<h3>{c.name}</h3>
			<div class="score">
				{#each lanes as l, i (i)}
					{#if lanes.length > 1}<span>{DRUMS[l.drum]}</span>{/if}
					<div class={["lane", { alone: lanes.length === 1 }]} style:--beat="{100 / c.plan.span}%">
						<Hits hits={l.hits} span={c.plan.span} steps={Math.max(16, c.plan.span * 4)} />{#if playing}<b class="playhead"></b>{/if}
					</div>
				{/each}
			</div>
			{#if c.about.say}<p>{c.about.say}</p>{/if}
			{#if c.about.heard}<p class="dim">{c.about.heard}</p>{/if}
			{#if c.about.known}<p class="dim">{KNOWN[c.about.known]}{c.about.ask ? `: say “${c.about.ask}”` : ''}</p>{/if}
			<div class="row">
				<button aria-pressed={playing} onclick={() => app.update((a) => ({ ...a, transport: transport(a.transport, { type: 'toggle', source: c.source }) }))}>{playing ? 'Stop' : 'Listen'}</button>
				<button onclick={c.use}>{c.source.kind === 'rhythm' ? 'Add' : 'Use'}</button>
				{#if c.own}<button onclick={c.remove}>Delete</button>{/if}
				<small>{[c.source.kind === 'entry' && `${c.groove.bpm} bpm`, meterName(c.plan.span, c.group)].filter(Boolean).join(' · ')}</small>
			</div>
		</article>
	{:else}<p>Nothing matches. Try “3-3-2” or “cowbell”.</p>{/each}
</div>

<style>
	.tools { padding: 6px 0; }
	.tabs { display: flex; }
	.tabs button { text-transform: capitalize; border-radius: 0; }
	.tools input { flex: 1 1 160px; max-width: 340px; }
	.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); border: 1px solid var(--edge); border-width: 1px 0 0 1px; }
	article { border: 1px solid var(--edge); border-width: 0 1px 1px 0; padding: 6px; display: grid; gap: 4px; align-content: start; font-size: 14px; }
	.score { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1px 6px; align-items: center; font-size: 13px; margin-inline: -6px; padding-left: 6px; }
	.lane { position: relative; height: 22px; background: var(--soft); background-image: linear-gradient(90deg, var(--bg) 1px, transparent 1px); background-size: var(--beat) 100%; }
	.alone { grid-column: 1 / -1; margin-left: -6px; height: 34px; }
</style>
