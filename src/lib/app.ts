import {
	STRAIGHT, addTrack, moveRegion, newTrack, regionOf, resizeRegion, resizeTrack, toggleStep, uid,
	type Groove, type Track
} from './core/groove';
import { measure, type Env, type Role } from './core/rhythm';
import { GROOVES, RHYTHMS, type Entry, type GrooveEntry } from './data/dictionary';
import { KNOBS, dragged, type KnobId, type Place } from './knobs';
import { gesture, type Gesture, type GestureEvent } from './machines/gesture';
import type { Transport } from './machines/transport';

/** What a gesture can hold. `beats` is beats per pixel at the press. */
export type Target =
	| { kind: 'knob'; knob: KnobId; place: Place; from: number }
	| { kind: 'move'; region: string; from: number; beats: number; step?: { role: Role; beat: number } }
	| { kind: 'resize'; region: string; from: number; beats: number }
	| { kind: 'cycle'; track: string; from: number; beats: number };

/** A groove saved by the user is a whole Groove, not a list of layers. */
export type SavedGroove = { id: string; name: string; groove: Groove };
export type Saved = {
	version: 1;
	groove: Groove;
	past: Groove[];
	own: { rhythms: Entry[]; grooves: SavedGroove[] };
	selected: string | null;
	view: 'groove' | 'dictionary';
	tab: 'rhythms' | 'grooves';
	query: string;
};
/** The whole state of the application. The last two fields are machines, and are not saved. */
export type App = Saved & { gesture: Gesture<Target, Groove>; transport: Transport };
export type Change = (a: App) => App;

export const envOf = (own: Entry[]) => {
	const all = new Map([...RHYTHMS, ...own].map((e) => [e.id, e]));
	return (id: string) => all.get(id);
};
export const entriesOf = (a: Saved): Entry[] => [...a.own.rhythms, ...RHYTHMS];

const builtin = envOf([]);
export const buildGroove = (e: Pick<GrooveEntry, 'bpm' | 'swing' | 'layers'>, env = builtin): Groove => ({
	bpm: e.bpm,
	swing: e.swing ?? STRAIGHT,
	tracks: e.layers.map(({ id, drum, level }): Track => {
		const t = newTrack(env(id)!, env);
		return drum ? { ...t, lanes: { '': { drum, ...(level && { level }) } } } : t;
	})
});

export const initial = (): App => ({
	version: 1,
	groove: buildGroove({ bpm: 108, layers: [{ id: 'off', drum: 'ohat' }, { id: 'back', drum: 'snare' }, { id: 'tres', drum: 'kick' }] }),
	past: [],
	own: { rhythms: [], grooves: [] },
	selected: null,
	view: 'groove',
	tab: 'rhythms',
	query: '',
	gesture: { at: 'idle' },
	transport: { at: 'stopped' }
});

const HISTORY = 60;
const remember = (past: Groove[], g: Groove) => [...past, g].slice(-HISTORY);

/** The one way to change the groove outside a gesture: one call, one undo step. */
export const edit = (fn: (g: Groove) => Groove): Change => (a) => {
	const groove = fn(a.groove);
	return groove === a.groove ? a : { ...a, groove, past: remember(a.past, a.groove) };
};
export const undo: Change = (a) =>
	a.past.length ? { ...a, groove: a.past[a.past.length - 1], past: a.past.slice(0, -1) } : a;
export const select = (id: string | null): Change => (a) => ({ ...a, selected: id });

const drag = (t: Target, dx: number, env: Env): ((g: Groove) => Groove) => {
	switch (t.kind) {
		case 'knob':
			return KNOBS[t.knob].set(dragged(t.knob, t.from, dx), t.place, env);
		case 'move':
			return moveRegion(t.region, t.from + dx * t.beats);
		case 'resize':
			return resizeRegion(t.region, t.from + dx * t.beats);
		case 'cycle':
			return resizeTrack(t.track, t.from + dx * t.beats);
	}
};

/** Runs the gesture machine and applies its effect. A whole drag is one undo step. */
export const gestured = (e: GestureEvent<Target, Groove>): Change => (a) => {
	const { state, effect } = gesture(a.gesture, e);
	const next = { ...a, gesture: state };
	if (!effect) return next;
	const env = envOf(a.own.rhythms);
	switch (effect.type) {
		case 'drag':
			return { ...next, groove: drag(effect.target, effect.dx, env)(effect.base) };
		case 'commit':
			return { ...next, past: remember(a.past, effect.base) };
		case 'revert':
			return { ...next, groove: effect.base };
		case 'tap': {
			const t = effect.target;
			if (t.kind !== 'move') return next;
			// The first tap selects a region. Taps on its steps then edit them.
			if (a.selected === t.region && t.step)
				return edit(toggleStep(t.region, t.step.role, t.step.beat, entriesOf(a), env))(next);
			return { ...next, selected: t.region };
		}
	}
};

const inGroove: Change = (a) => ({
	...a, view: 'groove',
	transport: a.transport.at === 'playing' ? { at: 'playing', source: { kind: 'groove' } } : a.transport
});
export const useRhythm = (e: Entry): Change => (a) => {
	const t = newTrack(e, envOf(a.own.rhythms));
	return { ...inGroove(edit(addTrack(t))(a)), selected: t.regions[0].id };
};
export const useGroove = (g: Groove): Change => (a) => ({ ...inGroove(edit(() => g)(a)), selected: null });

export const saveRhythm = (e: Entry): Change => (a) => ({ ...a, own: { ...a.own, rhythms: [e, ...a.own.rhythms] } });
export const saveGroove = (name: string): Change => (a) => ({
	...a, own: { ...a.own, grooves: [{ id: uid(), name, groove: a.groove }, ...a.own.grooves] }
});
export const removeGroove = (id: string): Change => (a) => ({
	...a, own: { ...a.own, grooves: a.own.grooves.filter((g) => g.id !== id) }
});
/** Regions that use a removed rhythm keep its notes, in the past and in saved grooves too. */
export const removeRhythm = (id: string): Change => (a) => {
	const gone = a.own.rhythms.find((e) => e.id === id);
	if (!gone) return a;
	const inline = (g: Groove): Groove => ({
		...g,
		tracks: g.tracks.map((t) => ({
			...t,
			lanes: Object.fromEntries(
				Object.keys({ ...measure(gone.rhythm, () => undefined).voices, ...t.lanes }).map((role) => [
					role,
					{ drum: typeof gone.on === 'string' ? gone.on : gone.on[role], ...t.lanes[role] }
				])
			),
			regions: t.regions.map((r) => ({
				...r,
				terms: r.terms.map((x) => (x.of.kind === 'ref' && x.of.id === id ? { ...x, of: gone.rhythm } : x))
			}))
		}))
	});
	return {
		...a,
		groove: inline(a.groove),
		past: a.past.map(inline),
		own: {
			rhythms: a.own.rhythms.filter((e) => e.id !== id),
			grooves: a.own.grooves.map((g) => ({ ...g, groove: inline(g.groove) }))
		}
	};
};

/** What sounds now, as a groove. A rhythm from the dictionary comes with a quiet click on its pulse. */
export const sounding = (a: App): Groove | null => {
	if (a.transport.at === 'stopped') return null;
	const { source } = a.transport;
	if (source.kind === 'groove') return a.groove;
	if (source.kind === 'entry') {
		const own = a.own.grooves.find((g) => g.id === source.id);
		const entry = GROOVES.find((g) => g.id === source.id);
		return own?.groove ?? (entry ? buildGroove(entry) : null);
	}
	const env = envOf(a.own.rhythms);
	const e = env(source.id);
	if (!e) return null;
	const { len } = measure(e.rhythm, env);
	const drums = typeof e.on === 'string' ? [e.on] : Object.values(e.on);
	let at = 0;
	const pulses = e.group
		? e.group.map((n) => ((at += n / 2), at - n / 2))
		: Array.from({ length: Math.ceil(len) }, (_, i) => i);
	const click: Track = {
		id: 'click', len,
		lanes: { '': { drum: drums.includes('hat') ? 'rim' : 'hat', level: 40 } },
		regions: [{
			id: 'click', at: 0, len, shift: 0, speed: 1, feel: {},
			terms: [{ op: '+', vel: 100, of: { kind: 'line', len, hits: pulses.map((at) => ({ at, len: 0.25, vel: 0.75 })) } }]
		}]
	};
	return { ...a.groove, tracks: [newTrack(e, env), click] };
};

export const selectedRegion = (a: App) => regionOf(a.groove, a.selected);
