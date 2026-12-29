<script lang="ts">
	import { edit, envOf, gestured, initial, saveGroove, sounding, undo } from '#lib/app.ts';
	import { createEngine } from '#lib/audio/engine.ts';
	import { brief } from '#lib/core/brief.ts';
	import { audible, plan } from '#lib/core/groove.ts';
	import { isPlaying, transport } from '#lib/machines/transport.ts';
	import { app, parseSaved, toSaved } from '#lib/store.svelte.ts';
	import Dictionary from '#lib/ui/Dictionary.svelte';
	import Inspector from '#lib/ui/Inspector.svelte';
	import Knob from '#lib/ui/Knob.svelte';
	import Track from '#lib/ui/Track.svelte';

	app.load();

	const env = $derived(envOf(app.state.own.rhythms));
	const planned = $derived(plan(app.state.groove, env));
	const words = $derived(brief(app.state.groove, planned, env));
	const chosen = $derived(
		planned.tracks.flatMap((track) => track.regions.map((region) => ({ track, region }))).find((x) => x.region.region.id === app.state.selected)
	);
	const groovePlays = $derived(isPlaying(app.state.transport, { kind: 'groove' }));

	const heard = $derived(sounding(app.state));
	const score = $derived.by(() => {
		if (!heard) return null;
		const p = plan(heard, env);
		return { bpm: heard.bpm, span: p.span, hits: audible(p) };
	});
	const engine = createEngine(() => score, (at) => document.documentElement.style.setProperty('--at', `${at}`));
	const source = $derived(app.state.transport.at === 'playing' ? JSON.stringify(app.state.transport.source) : '');
	$effect(() => {
		if (source) engine.start(); // a new source starts from its first beat
		return engine.stop;
	});

	let name = $state('');
	let copied = $state(false);
	const copy = async () => {
		await navigator.clipboard.writeText(words);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	};
	const exportFile = () => {
		const url = URL.createObjectURL(new Blob([JSON.stringify(toSaved(app.state), null, '\t')], { type: 'application/json' }));
		Object.assign(document.createElement('a'), { href: url, download: 'dictionarythm.json' }).click();
		URL.revokeObjectURL(url);
	};
	let problem = $state('');
	const importFile = async (input: HTMLInputElement) => {
		const file = input.files?.[0];
		if (!file) return;
		const saved = parseSaved(await file.text());
		input.value = '';
		problem = saved ? '' : 'This file is not a Dictionarythm or prototype export.';
		// The groove on screen goes to the history, and own rhythms and grooves are kept beside the imported ones.
		if (saved)
			app.update((a) => ({
				...initial(), ...saved,
				past: [...saved.past, a.groove],
				own: {
					rhythms: [...saved.own.rhythms, ...a.own.rhythms.filter((x) => !saved.own.rhythms.some((y) => y.id === x.id))],
					grooves: [...saved.own.grooves, ...a.own.grooves.filter((x) => !saved.own.grooves.some((y) => y.id === x.id))]
				}
			}));
	};
	const onkeydown = (e: KeyboardEvent) => {
		if (e.key === 'Escape') app.update(gestured({ type: 'cancel' }));
		if (e.key === 'z' && (e.metaKey || e.ctrlKey) && !(e.target instanceof HTMLInputElement)) {
			e.preventDefault();
			app.update(undo);
		}
	};
</script>

<svelte:head><title>Dictionarythm</title></svelte:head>
<svelte:window {onkeydown} />

<header class="row">
	<h1>Dictionarythm</h1>
	<button aria-pressed={groovePlays} onclick={() => app.update((a) => ({ ...a, transport: transport(a.transport, { type: 'toggle', source: { kind: 'groove' } }) }))}>{groovePlays ? 'Stop' : 'Play'}</button>
	<Knob knob="bpm" /><Knob knob="swing" />
	<select aria-label="What swings" value={String(app.state.groove.swing.pair)}
		onchange={(e) => { const pair = e.currentTarget.value === '1' ? 1 : 0.5; app.update(edit((g) => ({ ...g, swing: { ...g.swing, pair } }))); }}>
		<option value="1">8ths</option><option value="0.5">16ths</option>
	</select>
	<button disabled={!app.state.past.length} onclick={() => app.update(undo)}>Undo</button>
	<nav>
		{#each ['groove', 'dictionary'] as const as view (view)}
			<button aria-pressed={app.state.view === view} onclick={() => app.update((a) => ({ ...a, view }))}>{view}</button>
		{/each}
	</nav>
</header>

<main>
	{#if app.state.view === 'dictionary'}
		<Dictionary />
	{:else}
		<div class="stage">
			<div class="ruler">
				{#each { length: Math.ceil(planned.span - 1e-6) }, beat (beat)}
					{#if planned.span <= 16 || beat % 4 === 0}<span class={{ bar: beat % 4 === 0 }} style:left="{(beat / planned.span) * 100}%">{planned.span <= 16 ? beat + 1 : beat / 4 + 1}</span>{/if}
				{/each}
				{#if groovePlays}<b class="playhead"></b>{/if}
			</div>
			{#each planned.tracks as track (track.track.id)}
				<Track {track} plan={planned} />
				{#if chosen?.track === track}<Inspector region={chosen.region} track={chosen.track} />{/if}
			{/each}
			{#if groovePlays && planned.tracks.length}<div class="over"><b class="playhead"></b></div>{/if}
		</div>
		{#if !planned.tracks.length}<p>No tracks yet. Add a rhythm from the dictionary.</p>{/if}

		<section class="words">
			<p>{words}</p>
			<div class="row">
				<button onclick={copy}>{copied ? 'Copied' : 'Copy'}</button>
				<form class="row" onsubmit={(e) => { e.preventDefault(); if (name.trim()) app.update(saveGroove(name.trim())); name = ''; }}>
					<input bind:value={name} placeholder="Name" aria-label="Name this groove" autocomplete="off" /><button disabled={!name.trim()}>Save groove</button>
				</form>
				<button onclick={exportFile}>Export</button>
				<label class="file">Import<input type="file" accept=".json,application/json" onchange={(e) => importFile(e.currentTarget)} /></label>
				{#if problem}<span role="alert">{problem}</span>{/if}
			</div>
		</section>
	{/if}
</main>

<style>
	header { position: sticky; top: 0; z-index: 5; background: var(--band); border-bottom: 1px solid var(--edge); padding: 6px 14px; }
	header select { border: 0; background: none; padding: 0; font-size: 13px; }
	nav { margin-left: auto; display: flex; }
	nav button { text-transform: capitalize; border-radius: 0; }
	main { padding: 0 14px 24px; max-width: 1400px; margin: auto; }
	.stage { position: relative; border: 1px solid var(--edge); border-top: 0; margin-bottom: 8px; }
	.ruler { position: relative; height: 20px; margin: 0 28px 0 var(--head); font-size: 11px; line-height: 20px; color: var(--dim); }
	.ruler span { position: absolute; border-left: 1px solid var(--line); padding-left: 3px; }
	.ruler .bar { font-weight: 750; color: var(--ink); border-color: var(--edge); }
	.over { position: absolute; inset: 20px 28px 0 var(--head); pointer-events: none; }
	.words { border-top: 1px solid var(--edge); padding-top: 8px; margin-top: 8px; display: grid; gap: 8px; }
	.words p { white-space: pre-line; max-width: 80ch; }
	.words input { width: 130px; }
	.file { border: 1px solid var(--edge); border-radius: 6px; padding: 3px 9px; font-weight: 600; cursor: pointer; }
	.file:focus-within { outline: 2px solid var(--go); }
	.file input { position: absolute; width: 1px; height: 1px; opacity: 0; }
</style>
