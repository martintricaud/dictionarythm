import { describe, expect, test } from 'vitest';
import { edit, gestured, initial, removeRhythm, saveRhythm, sounding, undo, useRhythm, type App, type Target } from '../src/lib/app';
import { occurrence } from '../src/lib/audio/engine';
import { addTrack, newTrack, plan } from '../src/lib/core/groove';
import { importPrototype, isPrototype } from '../src/lib/core/migrate';
import { line } from '../src/lib/core/rhythm';
import { envOf } from '../src/lib/app';
import { explore } from '../src/lib/machines/explore';
import { gesture, type Gesture, type GestureEvent } from '../src/lib/machines/gesture';
import { transport, type Transport, type TransportEvent } from '../src/lib/machines/transport';

describe('gesture machine', () => {
	type S = Gesture<string, number>;
	const events: GestureEvent<string, number>[] = [
		{ type: 'press', target: 't', x: 0, base: 1 }, { type: 'move', x: 2 }, { type: 'move', x: 10 }, { type: 'release' }, { type: 'cancel' }
	];
	const { states, traps } = explore<S, GestureEvent<string, number>>({ at: 'idle' }, events, (s, e) => gesture(s, e).state);
	test('reaches exactly its three states, and always gets back to idle', () => {
		expect(states.map((s) => s.at).sort()).toEqual(['dragging', 'idle', 'pressed']);
		expect(traps((s) => s.at === 'idle')).toEqual([]);
		expect(traps((s) => s.at === 'dragging')).toEqual([]);
	});
	test('every press ends in exactly one of tap, commit or revert', () => {
		const ends = (path: GestureEvent<string, number>[]) => {
			let state: S = { at: 'idle' };
			const out: string[] = [];
			for (const e of [events[0], ...path]) {
				const r: ReturnType<typeof gesture<string, number>> = gesture(state, e);
				state = r.state;
				if (r.effect && r.effect.type !== 'drag') out.push(r.effect.type);
			}
			return [state.at, ...out];
		};
		const [press, small, large, release, cancel] = events;
		expect(ends([small, release])).toEqual(['idle', 'tap']);
		expect(ends([large, press, small, release])).toEqual(['idle', 'commit']);
		expect(ends([large, cancel, release])).toEqual(['idle', 'revert']);
		expect(ends([cancel])).toEqual(['idle', 'revert']);
	});
});

test('transport machine: one source at a time, and stop is always within reach', () => {
	const events: TransportEvent[] = [
		{ type: 'toggle', source: { kind: 'groove' } }, { type: 'toggle', source: { kind: 'rhythm', id: 'a' } },
		{ type: 'toggle', source: { kind: 'entry', id: 'a' } }, { type: 'stop' }
	];
	const { states, traps } = explore<Transport, TransportEvent>({ at: 'stopped' }, events, transport);
	expect(states).toHaveLength(4);
	expect(traps((s) => s.at === 'stopped')).toEqual([]);
	for (const e of events) expect(transport(transport({ at: 'stopped' }, e), e)).toEqual({ at: 'stopped' });
});

describe('application', () => {
	const run = (a: App, ...changes: ((a: App) => App)[]) => changes.reduce((s, c) => c(s), a);
	const press = (target: Target, a: App) => gestured({ type: 'press', target, x: 0, base: a.groove });
	const bpm: Target = { kind: 'knob', knob: 'bpm', place: {}, from: 108 };

	test('a whole drag is one undo step, and a cancelled one leaves no trace', () => {
		const a = initial();
		const dragged = run(a, press(bpm, a), gestured({ type: 'move', x: 20 }), gestured({ type: 'move', x: 40 }));
		expect(dragged.groove.bpm).toBeGreaterThan(108);
		const done = run(dragged, gestured({ type: 'release' }));
		expect(done.past).toHaveLength(1);
		expect(undo(done).groove).toEqual(a.groove);
		const cancelled = run(dragged, gestured({ type: 'cancel' }));
		expect([cancelled.groove, cancelled.past]).toEqual([a.groove, []]);
	});
	test('the first tap selects a region, the next one edits its step', () => {
		const a = initial();
		const region = a.groove.tracks[2].regions[0].id;
		const step: Target = { kind: 'move', region, from: 0, beats: 0.01, step: { role: '', beat: 1 } };
		const once = run(a, press(step, a), gestured({ type: 'release' }));
		expect([once.selected, once.groove]).toEqual([region, a.groove]);
		const twice = run(once, press(step, once), gestured({ type: 'release' }));
		expect(twice.groove.tracks[2].regions[0].terms).toHaveLength(2);
	});
	test('removing an own rhythm keeps its notes and its drum', () => {
		const mine = { id: 'mine', name: 'Mine', rhythm: line('x ~ x x'), on: 'bell' as const };
		const a = run(initial(), saveRhythm(mine), useRhythm(mine));
		const heard = (a: App) => plan(a.groove, envOf(a.own.rhythms)).tracks[0].lanes.map((l) => [l.drum, l.hits.map((h) => h.at)]);
		expect(heard(removeRhythm('mine')(a))).toEqual(heard(a));
	});
	test('a rhythm sounds alone, over a click', () => {
		const a: App = { ...initial(), transport: { at: 'playing', source: { kind: 'rhythm', id: 'laz' } } };
		const g = sounding(a)!;
		expect(g.tracks).toHaveLength(2);
		expect(plan(g, envOf([])).tracks[1].lanes[0].hits.map((h) => h.at)).toEqual([0, 1, 2]);
	});
	test('an edit that changes nothing is not remembered', () => {
		const a = initial();
		expect(edit((g) => g)(a)).toBe(a);
		expect(edit(addTrack(newTrack(envOf([])('four')!, envOf([]))))(a).past).toHaveLength(1);
	});
});

test('the scheduler plays a hit once per cycle, whatever the slices', () => {
	for (const [at, span] of [[0, 4], [3.99, 4], [1 / 3, 3.5], [0, 1.5]]) {
		const seen: number[] = [];
		for (let i = 0; i < 28 * 8; i++) {
			const t = occurrence(at, span, i / 8, (i + 1) / 8);
			if (t !== null) seen.push(t);
		}
		expect(seen).toHaveLength(Math.ceil((28 - at) / span - 1e-9));
	}
});

test('imports the state of the prototype', () => {
	const old: unknown = {
		v: 3,
		groove: {
			bpm: 90, feel: 'shuffle',
			layers: [
				{ uid: 'a', terms: [{ op: '+', id: 'maqsoum', vel: 100 }], mix: { low: { drum: 'floor', drag: 10 } } },
				{ uid: 'b', terms: [{ op: '+', id: 'one', vel: 100 }], mix: { '': { drum: 'bell' } }, len: 1.5 },
				{ uid: 'c', terms: [{ op: '+', id: 'dembow', pick: 'high', vel: 100 }], mix: { '': { drum: 'snare' } }, shift: 2 }
			]
		},
		own: { rhythms: [{ id: 'own-1', name: 'Mine', on: 'kick', rhythm: { kind: 'line', mini: 'w7500@3 w10000@1', len: 4 } }] }
	};
	if (!isPrototype(old)) throw new Error('not recognised');
	const saved = importPrototype(old);
	const p = plan(saved.groove, envOf(saved.own.rhythms));
	const lanes = p.tracks.flatMap((t) => t.lanes.map((l) => [l.drum, l.hits.map((h) => h.at * 2).sort((a, b) => a - b)]));
	expect(saved.groove.swing).toEqual({ pair: 1, by: 1 / 3 });
	expect(lanes).toEqual([['floor', [0, 4]], ['rim', [1, 3, 6]], ['bell', [0, 3, 6]], ['snare', [2.5, 4, 6.5, 8].map((x) => x % 8).sort((a, b) => a - b)]]);
	expect(saved.own.rhythms[0].rhythm).toMatchObject({ kind: 'line', hits: [{ at: 0, vel: 0.75 }, { at: 3, vel: 1 }] });
});
