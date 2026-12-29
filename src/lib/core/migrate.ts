import type { Saved } from '../app';
import type { Drum } from '../data/drums';
import { RHYTHMS, type Entry } from '../data/dictionary';
import { newRegion, uid, type Feel, type Groove, type Lane, type Swing, type Track } from './groove';
import { line, measure, par, ref, seq, type Op, type Rhythm, type Term } from './rhythm';

/** The state of the artifact this project comes from (localStorage key `rhythm-dictionary-2`, version 3). */
type OldRhythm =
	| { kind: 'line'; mini: string; len: number }
	| { kind: 'seq'; parts: OldRhythm[] }
	| { kind: 'par'; parts: Record<string, OldRhythm> };
type OldTerm = { op: Op; vel: number; id?: string; rhythm?: OldRhythm; tap?: boolean; mini?: string; len?: number; role?: string; pick?: string };
type OldSwing = { div: 4 | 8; by: number };
type OldVoice = { drum?: Drum; level?: number; mute?: boolean; solo?: boolean; drag?: number; swing?: OldSwing };
type OldLayer = { uid?: string; terms: OldTerm[]; mix: Record<string, OldVoice>; len?: number; shift?: number; speed?: number };
type OldGroove = { bpm: number; feel?: string | OldSwing; layers: OldLayer[]; sync?: string };
type OldEntry = Omit<Entry, 'rhythm'> & { rhythm: OldRhythm };
export type Prototype = {
	v: 3;
	groove: OldGroove;
	past?: OldGroove[];
	own?: { rhythms?: OldEntry[]; grooves?: (OldGroove & { id: string; name: string })[] };
};

export const isPrototype = (x: unknown): x is Prototype =>
	typeof x === 'object' && x !== null && 'v' in x && x.v === 3 && 'groove' in x;

const FEELS: Record<string, OldSwing> = {
	straight: { by: 0, div: 4 }, light8: { by: 1 / 6, div: 4 }, shuffle: { by: 1 / 3, div: 4 },
	light16: { by: 1 / 6, div: 8 }, shuf16: { by: 1 / 3, div: 8 }
};
const swingOf = (s: OldSwing): Swing => ({ pair: s.div === 4 ? 1 : 0.5, by: s.by });

const rhythmOf = (r: OldRhythm): Rhythm => {
	switch (r.kind) {
		case 'line': return line(r.mini, r.len);
		case 'seq': return seq(...r.parts.map(rhythmOf));
		case 'par': return par(Object.fromEntries(Object.entries(r.parts).map(([k, p]) => [k, rhythmOf(p)])));
	}
};

export function importPrototype(old: Prototype): Saved {
	const own: Entry[] = (old.own?.rhythms ?? []).map((e) => ({ ...e, rhythm: rhythmOf(e.rhythm) }));
	const entries = new Map([...RHYTHMS, ...own].map((e) => [e.id, e]));
	const env = (id: string) => entries.get(id);

	const termOf = (t: OldTerm): Term => {
		if (t.tap) {
			const taps = line(t.mini ?? '~', t.len ?? 4);
			return { op: t.op, vel: t.vel, tap: true, of: t.role ? par({ [t.role]: taps }) : taps };
		}
		const of = t.rhythm ? rhythmOf(t.rhythm) : ref(t.id ?? '');
		if (!t.pick) return { op: t.op, vel: t.vel, of };
		const m = measure(of, env); // one voice of a rhythm, kept as its notes
		return { op: t.op, vel: t.vel, of: { kind: 'line', len: m.len, hits: m.voices[t.pick] ?? [] } };
	};

	const grooveOf = (g: OldGroove): Groove => {
		const layers = g.layers.map((l) => {
			const terms = l.terms.map(termOf);
			return { l, terms, cycle: l.len ?? (terms[0] ? measure(terms[0].of, env).len : 4) };
		});
		const longest = Math.max(4, ...layers.map((x) => x.cycle));
		const leader = layers.find((x) => x.l.uid && x.l.uid === g.sync)?.cycle;
		// Layers that drifted get a region long enough for them to meet again, up to 64 beats.
		const free = g.sync === 'free' ? Array.from({ length: 128 }, (_, i) => (i + 1) / 2).find((n) => n >= longest && layers.every((x) => Number.isInteger(+(n / x.cycle).toFixed(6)))) ?? 64 : undefined;
		const span = free ?? leader ?? (layers.length ? Math.max(...layers.map((x) => x.cycle)) : 4);
		return {
			bpm: g.bpm,
			swing: swingOf(typeof g.feel === 'object' ? g.feel : (FEELS[g.feel ?? ''] ?? FEELS.straight)),
			tracks: layers.map(({ l, terms }): Track => {
				const lanes: Record<string, Lane> = {};
				const feel: Record<string, Feel> = {};
				for (const [role, { drag, swing, ...lane }] of Object.entries(l.mix)) {
					lanes[role] = lane;
					feel[role] = { ...(drag && { drag }), ...(swing && { swing: swingOf(swing) }) };
				}
				const region = { ...newRegion(terms, span), feel, shift: (l.shift ?? 0) / 4, speed: l.speed ?? 1, loop: l.len };
				return { id: uid(), len: span, lanes, regions: [region] };
			})
		};
	};

	return {
		version: 1,
		groove: grooveOf(old.groove),
		past: (old.past ?? []).map(grooveOf),
		own: {
			rhythms: own,
			grooves: (old.own?.grooves ?? []).map((g) => ({ id: g.id, name: g.name, groove: grooveOf(g) }))
		},
		selected: null, view: 'groove', tab: 'rhythms', query: ''
	};
}
