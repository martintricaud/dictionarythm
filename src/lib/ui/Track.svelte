<script lang="ts">
	import { appendRegion, editLane, moveRegion, removeTrack, resizeRegion, toggleStep, uid, type Plan, type PlannedRegion, type PlannedTrack } from '../core/groove';
	import { edit, entriesOf, envOf, select, type Target } from '../app';
	import { formulaName, nameOn } from '../core/brief';
	import { DRUMS, type Drum } from '../data/drums';
	import { app } from '../store.svelte';
	import { grip } from './grip';
	import Hits from './Hits.svelte';
	import Knob from './Knob.svelte';

	/** A track: its lanes stacked, its regions side by side. The heads on the left belong to lanes, not to regions. */
	let { track: t, plan }: { track: PlannedTrack; plan: Plan } = $props();

	const id = $derived(t.track.id);
	const span = $derived(plan.span);
	const env = $derived(envOf(app.state.own.rhythms));
	const pc = (beats: number) => `${(beats / span) * 100}%`;
	const nameOf = (r: PlannedRegion) => {
		const [first, ...rest] = r.region.terms;
		const entry = first?.of.kind === 'ref' && !rest.length ? env(first.of.id) : undefined;
		return entry ? nameOn(entry, t.lanes.length === 1 ? t.lanes[0].drum : undefined) : formulaName(r.region.terms, env);
	};

	let time: HTMLElement;
	const beats = () => span / time.clientWidth;
	const body = (r: PlannedRegion) => (e: PointerEvent): Target => {
		const step = (e.target as HTMLElement).closest<HTMLElement>('[data-role]')?.dataset;
		return {
			kind: 'move', region: r.region.id, from: r.region.at, beats: beats(),
			step: step && { role: step.role!, beat: Number(step.beat) }
		};
	};
	const nudge = (r: PlannedRegion) => (e: KeyboardEvent) => {
		const by = { ArrowLeft: -0.5, ArrowRight: 0.5 }[e.key];
		if (!by) return;
		e.preventDefault();
		const { id, at, len } = r.region;
		app.update(edit(e.shiftKey ? resizeRegion(id, len + by) : moveRegion(id, at + by)));
	};
	/** The steps of a region, over its whole length: the ones after the first cycle edit the same hits. */
	const stepsOf = (r: PlannedRegion, v: PlannedRegion['voices'][number]) => {
		const size = r.cycle / v.steps;
		const n = Math.ceil(r.region.len / size - 1e-6);
		return n > 64 ? [] : Array.from({ length: n }, (_, i) => ({ beat: (i % v.steps) * size, i, size }));
	};
	const toggle = (r: PlannedRegion, role: string, beat: number) =>
		app.update(edit(toggleStep(r.region.id, role, beat, entriesOf(app.state), env)));
</script>

<div class="track">
	<div class="heads">
		<div class="strip"><button class="quiet" title="Remove track" aria-label="Remove track" onclick={() => app.update(edit(removeTrack(id)))}>✕</button></div>
		{#each t.lanes as l (l.role)}
			<div class="head" title={l.role ? `${l.role} voice` : undefined}>
				<select aria-label={l.role ? `Drum of the ${l.role} voice` : 'Drum'} value={l.drum}
					onchange={(e) => app.update(edit(editLane(id, l.role, { drum: e.currentTarget.value as Drum })))}>
					{#each Object.entries(DRUMS) as [key, name] (key)}<option value={key}>{name}</option>{/each}
				</select>
				<button class="state" aria-label="Mute" title="Mute" aria-pressed={!!l.lane.mute} onclick={() => app.update(edit(editLane(id, l.role, { mute: !l.lane.mute })))}>M</button>
				<button class="state" aria-label="Solo" title="Solo" aria-pressed={!!l.lane.solo} onclick={() => app.update(edit(editLane(id, l.role, { solo: !l.lane.solo })))}>S</button>
				<Knob knob="level" place={{ track: id, role: l.role }} />
			</div>
		{/each}
	</div>

	<div class="time" bind:this={time} style:--beat={pc(1)}>
		<div class="strip"></div>
		{#each t.lanes as l (l.role)}
			<div class={['lane', { off: !l.on }]}><Hits hits={l.hits.filter((h) => h.at >= t.track.len - 1e-6)} {span} steps={span * 4} /></div>
		{/each}

		{#each t.regions as r (r.region.id)}
			{const chosen = $derived(app.state.selected === r.region.id)}
			<div class={['region', { chosen }]} style:left={pc(r.region.at)} style:width={pc(r.region.len)} {@attach grip(body(r))}>
				<button class="strip name" aria-pressed={chosen} onkeydown={nudge(r)} onclick={(e) => e.detail === 0 && app.update(select(r.region.id))}>{nameOf(r)}</button>
				{#each t.lanes as l (l.role)}
					{const v = $derived(r.voices.find((v) => v.lane === l.role))}
					<div class={['lane', { off: !l.on }]}>
						<Hits hits={l.hits.filter((h) => h.region === r.region.id && h.at < t.track.len - 1e-6)} span={r.region.len} from={r.region.at}
							steps={v ? (v.steps * r.region.len) / r.cycle : 16} />
						{#if chosen && v}
							{#each stepsOf(r, v) as s (s.i)}
								<button class="step" data-role={v.role} data-beat={s.beat} aria-label="Step {s.i + 1}"
									style:left="{((s.i * s.size) / r.region.len) * 100}%" style:width="{(s.size / r.region.len) * 100}%"
									onclick={(e) => e.detail === 0 && toggle(r, v.role, s.beat)}></button>
							{/each}
						{/if}
					</div>
				{/each}
				<span class="edge" title="Region length" {@attach grip(() => ({ kind: 'resize', region: r.region.id, from: r.region.len, beats: beats() }))}></span>
			</div>
		{/each}
		<span class="cycle" title="Track length: the track repeats from here" style:left={pc(t.track.len)}
			{@attach grip(() => ({ kind: 'cycle', track: id, from: t.track.len, beats: beats() }))}></span>
	</div>

	<button class="more" title="Add a region after the last" aria-label="Add a region after the last"
		onclick={() => { const region = uid(); app.update(edit(appendRegion(id, region))); app.update(select(region)); }}>+</button>
</div>

<style>
	.track { display: grid; grid-template-columns: var(--head) minmax(0, 1fr) 28px; border-top: 1px solid var(--edge); background: var(--bg); }
	.strip { height: 20px; }
	.heads { border-right: 1px solid var(--edge); }
	.heads .strip { text-align: right; }
	.head, .lane { height: 56px; border-top: 1px solid var(--line); }
	.head { display: grid; grid-template-columns: 26px 26px 1fr; align-content: center; gap: 2px; padding: 0 4px; }
	.head select { grid-column: 1 / -1; min-height: 24px; border: 0; padding: 0; font-weight: 650; text-transform: capitalize; }
	.head :global(.knob) { padding: 3px 2px; }
	.time {
		position: relative; background: var(--soft);
		background-image: linear-gradient(90deg, var(--edge) 1px, transparent 1px); background-size: var(--beat) 100%;
	}
	.lane { position: relative; }
	.off { opacity: 0.3; }
	.region { position: absolute; inset-block: 0; border: 1px solid var(--edge); background: color-mix(in srgb, var(--bg) 45%, transparent); touch-action: pan-y; cursor: grab; }
	.region.chosen { outline: 2px solid var(--go); z-index: 1; }
	.name {
		display: block; width: 100%; padding: 0 5px; border: 0; border-radius: 0; background: none; text-align: left;
		font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: grab;
	}
	.step { position: absolute; inset-block: 0; border: 0; border-left: 1px dotted var(--edge); border-radius: 0; padding: 0; background: none; cursor: cell; }
	.step:hover { background: color-mix(in srgb, var(--go) 18%, transparent); }
	.edge { position: absolute; right: -1px; top: 20px; bottom: 0; width: 9px; border-right: 3px solid var(--edge); cursor: col-resize; touch-action: none; }
	.edge:hover { border-color: var(--go); }
	.cycle { position: absolute; top: 0; height: 20px; width: 14px; margin-left: -14px; cursor: e-resize; touch-action: none; z-index: 2; }
	.cycle::after { content: ''; position: absolute; right: 0; top: 4px; border: 6px solid transparent; border-right-color: var(--ink); border-left-width: 0; }
	.more { border: 0; border-left: 1px solid var(--edge); border-radius: 0; padding: 0; color: var(--dim); }
</style>
