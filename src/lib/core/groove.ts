import { clamp, mapValues } from 'remeda';
import { UNIT } from './mini';
import type { Drum } from '../data/drums';
import type { Entry } from '../data/dictionary';
import {
	gridOf, isWhole, loop, measure, near, par, project, ref, sameRhythm, seq, silence, wrap,
	type Env, type Hit, type Measured, type Rhythm, type Role, type Term
} from './rhythm';

/** `by`: how late the second note of a pair falls (0 even, 1/3 triplet). `pair`: beats in a pair (1 swings 8ths, 0.5 swings 16ths). */
export type Swing = { pair: 1 | 0.5; by: number };
export type Feel = { drag?: number; swing?: Swing };
export type Lane = { drum?: Drum; level?: number; mute?: boolean; solo?: boolean };
/** A stretch of time filled by one formula. `at`, `len`, `loop` and `shift` are in beats. */
export type Region = {
	id: string;
	at: number;
	len: number;
	terms: Term[];
	loop?: number;
	shift: number;
	speed: number;
	/** Which lane a single voice sits on, when the track has several. */
	lane?: Role;
	feel: Record<Role, Feel>;
};
/** `len` is the track's own cycle: a shorter track loops under a longer one. */
export type Track = { id: string; len: number; lanes: Record<Role, Lane>; regions: Region[] };
export type Groove = { bpm: number; swing: Swing; tracks: Track[] };

export const uid = () => 'r' + Math.random().toString(36).slice(2, 9);
export const STRAIGHT: Swing = { pair: 1, by: 0 };
export const drumsOf = (e: Entry | undefined): Record<Role, Drum> =>
	!e ? {} : typeof e.on === 'string' ? { '': e.on } : e.on;

// ---- Reading: the groove is a rhythm

export const cycleOf = (r: Region): Rhythm => ({ kind: 'mix', terms: r.terms, len: r.loop });
const voiced = (r: Region): Rhythm => ({ kind: 'turn', of: cycleOf(r), shift: r.shift, speed: r.speed });
export const naturalLen = (r: Region, env: Env) => (r.terms[0] ? measure(r.terms[0].of, env).len : 4);

/** The lanes of a track: the union of its regions' voices. A single voice joins an existing lane instead of adding one. */
export const rolesOf = (t: Track, env: Env): Role[] => {
	const named = new Set<Role>();
	for (const r of t.regions) for (const role in measure(cycleOf(r), env).voices) if (role) named.add(role);
	const mixed = t.regions.some((r) => {
		const voices = Object.keys(measure(cycleOf(r), env).voices);
		return voices.includes('') && voices.length > 1;
	});
	return named.size ? [...named, ...(mixed ? [''] : [])] : [''];
};
const laneFor = (r: Region, role: Role, voices: number, roles: Role[]): Role =>
	role || voices > 1 ? role : r.lane !== undefined && roles.includes(r.lane) ? r.lane : roles[0];

/** The whole groove as one Rhythm: a par of tracks, each a seq of regions. plan() must agree with measure() of this. */
export const toRhythm = (g: Groove, env: Env): Rhythm =>
	par(
		Object.fromEntries(
			g.tracks.map((t) => {
				const roles = rolesOf(t, env);
				let end = 0;
				const parts = t.regions.flatMap((r) => {
					const fitted: Rhythm = { kind: 'fit', of: voiced(r), len: r.len };
					const voices = Object.keys(measure(cycleOf(r), env).voices);
					const lane = laneFor(r, '', voices.length, roles);
					const gap = r.at - end;
					end = r.at + r.len;
					const placed = voices.length === 1 && !voices[0] && lane ? par({ [lane]: fitted }) : fitted;
					return gap > 1e-6 ? [silence(gap), placed] : [placed];
				});
				return [t.id, seq(...parts, ...(t.len - end > 1e-6 ? [silence(t.len - end)] : []))];
			})
		)
	);

export type PlannedHit = { at: number; x: number; vel: number; sound: number; repeat: boolean; region: string };
export type PlannedVoice = { role: Role; lane: Role; steps: number; hits: Hit[]; swings: boolean; swing: Swing };
export type PlannedRegion = { region: Region; cycle: number; voices: PlannedVoice[]; group?: number[] };
export type PlannedLane = { role: Role; drum: Drum; lane: Lane; on: boolean; hits: PlannedHit[] };
export type PlannedTrack = { track: Track; lanes: PlannedLane[]; regions: PlannedRegion[] };
export type Plan = { span: number; tracks: PlannedTrack[] };

export const drumFor = (t: Track, role: Role, dict: (id: string) => Entry | undefined): Drum => {
	const chosen = t.lanes[role]?.drum;
	if (chosen) return chosen;
	for (const key of [role, ...role.split('·').reverse()])
		for (const r of t.regions)
			for (const { of } of r.terms) {
				const drum = of.kind === 'ref' ? drumsOf(dict(of.id))[key] : undefined;
				if (drum) return drum;
			}
	return t.lanes['']?.drum ?? 'snare';
};

/** Swing warps time inside each pair of notes, so no hit can cross into the next pair. */
export const swung = (beat: number, { pair, by }: Swing) => {
	const p = beat / pair;
	const i = Math.floor(p + 1e-9);
	const u = Math.max(0, p - i);
	const middle = 0.5 + by / 2;
	return (i + (u < 0.5 ? u * 2 * middle : middle + (u - 0.5) * 2 * (1 - middle))) * pair;
};

/** Everything that is drawn, written or heard comes from here. */
export function plan(g: Groove, dict: (id: string) => Entry | undefined): Plan {
	const span = Math.max(0, ...g.tracks.map((t) => t.len)) || 4;
	const tracks = g.tracks.map((track): PlannedTrack => {
		const roles = rolesOf(track, dict);
		const regions = track.regions.map((region): PlannedRegion => {
			const m = measure(voiced(region), dict);
			const voices = Object.entries(m.voices).map(([role, all], _, list): PlannedVoice => {
				const hits = project(all);
				const steps = gridOf(hits, m.len);
				const perBar = (steps * 4) / m.len;
				return {
					role, hits, steps,
					lane: laneFor(region, role, list.length, roles),
					swings: near(perBar, 8) || isWhole(perBar / 16), // a triplet rhythm is already swung
					swing: region.feel[role]?.swing ?? g.swing
				};
			});
			const first = region.terms[0]?.of;
			const group = !region.loop && first?.kind === 'ref' ? dict(first.id)?.group : undefined;
			return { region, cycle: m.len, voices, group };
		});
		const lanes = roles.map((role): PlannedLane => {
			const lane = track.lanes[role] ?? {};
			const hits: PlannedHit[] = [];
			for (let start = 0; start < span - 1e-6; start += track.len)
				for (const { region, cycle, voices } of regions)
					for (const v of voices.filter((v) => v.lane === role))
						for (const h of loop(v.hits, cycle, region.len)) {
							const at = start + region.at + h.at;
							if (at > span - 1e-6) continue;
							const drag = ((region.feel[v.role]?.drag ?? 0) * g.bpm) / 60000;
							const x = (v.swings ? swung(at, v.swing) : at) + drag;
							hits.push({
								at, x, region: region.id,
								sound: wrap(x, span),
								vel: Math.min(1, (h.vel * (lane.level ?? 100)) / 100),
								repeat: start > 0 || h.at > cycle - 1e-6
							});
						}
			return { role, lane, hits, drum: drumFor(track, role, dict), on: true };
		});
		return { track, regions, lanes };
	});
	const solo = tracks.some((t) => t.lanes.some((l) => l.lane.solo));
	for (const t of tracks) for (const l of t.lanes) l.on = !l.lane.mute && (!solo || !!l.lane.solo);
	return { span, tracks };
}

/** What the drums play: hits that two lanes share on one drum play once, at the louder level. */
export const audible = (p: Plan): { drum: Drum; at: number; vel: number }[] => {
	const out = new Map<string, { drum: Drum; at: number; vel: number }>();
	for (const l of p.tracks.flatMap((t) => t.lanes))
		if (l.on)
			for (const h of l.hits) {
				const key = `${l.drum}@${Math.round(h.sound * 1e5)}`;
				if (h.vel > (out.get(key)?.vel ?? 0)) out.set(key, { drum: l.drum, at: h.sound, vel: h.vel });
			}
	return [...out.values()];
};

// ---- Writing: every operation is a pure transform Groove -> Groove

type Transform = (g: Groove) => Groove;
export const regionOf = (g: Groove, id: string | null) =>
	g.tracks.flatMap((t) => t.regions).find((r) => r.id === id);
export const trackOf = (g: Groove, regionId: string) =>
	g.tracks.find((t) => t.regions.some((r) => r.id === regionId));

export const editTrack = (id: string, fn: (t: Track) => Track): Transform => (g) => ({
	...g,
	tracks: g.tracks.map((t) => (t.id === id ? fn(t) : t))
});
export const editRegion = (id: string, fn: (r: Region) => Region): Transform => (g) => ({
	...g,
	tracks: g.tracks.map((t) => ({ ...t, regions: t.regions.map((r) => (r.id === id ? fn(r) : r)) }))
});
export const editLane = (track: string, role: Role, change: Lane): Transform =>
	editTrack(track, (t) => ({ ...t, lanes: { ...t.lanes, [role]: { ...t.lanes[role], ...change } } }));
export const editFeel = (region: string, role: Role, change: Feel): Transform =>
	editRegion(region, (r) => ({ ...r, feel: { ...r.feel, [role]: { ...r.feel[role], ...change } } }));

export const newRegion = (terms: Term[], len: number): Region => ({
	id: uid(), at: 0, len, terms, shift: 0, speed: 1, feel: {}
});
export const named = (id: string, vel = 100): Term => ({ op: '+', vel, of: ref(id) });
export const newTrack = (e: Entry, env: Env): Track => {
	const len = measure(e.rhythm, env).len;
	return {
		id: uid(), len,
		lanes: mapValues(drumsOf(e), (drum) => ({ drum })),
		regions: [newRegion([named(e.id)], len)]
	};
};
export const addTrack = (t: Track): Transform => (g) => ({ ...g, tracks: [t, ...g.tracks] });
export const removeTrack = (id: string): Transform => (g) => ({ ...g, tracks: g.tracks.filter((t) => t.id !== id) });

const endOf = (t: Track) => Math.max(0, ...t.regions.map((r) => r.at + r.len));
/** Sets the time a region covers, kept clear of its neighbours. A track that ended with its last region still does. */
const place = (id: string, fn: (r: Region, low: number, high: number) => { at: number; len: number }): Transform => (g) => {
	const t = trackOf(g, id);
	if (!t) return g;
	return editTrack(t.id, (t) => {
		const i = t.regions.findIndex((r) => r.id === id);
		const before = t.regions[i - 1];
		const low = before ? before.at + before.len : 0;
		const high = t.regions[i + 1]?.at ?? Infinity;
		const regions = t.regions.with(i, { ...t.regions[i], ...fn(t.regions[i], low, high) });
		const end = endOf({ ...t, regions });
		return { ...t, regions, len: near(t.len, endOf(t)) ? end : Math.max(t.len, end) };
	})(g);
};
export const SNAP = 0.5;
const snap = (x: number) => Math.round(x / SNAP) * SNAP;
export const moveRegion = (id: string, at: number): Transform =>
	place(id, (r, low, high) => ({ at: clamp(snap(at), { min: low, max: high - r.len }), len: r.len }));
export const resizeRegion = (id: string, len: number): Transform =>
	place(id, (r, _, high) => ({ at: r.at, len: clamp(snap(len), { min: SNAP, max: high - r.at }) }));
export const resizeTrack = (id: string, len: number): Transform =>
	editTrack(id, (t) => ({ ...t, len: Math.max(snap(len), endOf(t)) }));

export const appendRegion = (track: string, id: string): Transform =>
	editTrack(track, (t) => {
		const last = t.regions[t.regions.length - 1];
		const region = { ...last, id, at: t.len };
		return { ...t, len: t.len + last.len, regions: [...t.regions, region] };
	});
/** Removing leaves silence behind, unless the region was the last thing in its track. */
export const removeRegion = (id: string): Transform => (g) => {
	const t = trackOf(g, id);
	if (!t) return g;
	const regions = t.regions.filter((r) => r.id !== id);
	if (!regions.length) return removeTrack(t.id)(g);
	const end = endOf({ ...t, regions });
	return editTrack(t.id, (t) => ({ ...t, regions, len: near(t.len, endOf(t)) ? end : t.len }))(g);
};

// ---- Formulas

const hasHits = (r: Rhythm): boolean =>
	r.kind === 'line' ? r.hits.length > 0 : r.kind === 'par' ? Object.values(r.parts).some(hasHits) : true;
/** Taps stay last, so that they win over the rhythms before them. The first term is always a +. */
export const tidy = (terms: Term[]): Term[] => {
	const named = terms.filter((t) => !t.tap);
	const taps = terms.filter((t) => t.tap && hasHits(t.of));
	const out = [...named, ...taps];
	while (out[0] && out[0].op !== '+') {
		if (out[0].tap) out.shift();
		else out[0] = { ...out[0], op: '+' };
	}
	return out;
};
export const editTerms = (id: string, fn: (terms: Term[]) => Term[]): Transform =>
	editRegion(id, (r) => ({ ...r, terms: tidy(fn(r.terms)) }));

const tapped = (role: Role, hits: Hit[], len: number): Rhythm => {
	const taps: Rhythm = { kind: 'line', hits, len };
	return role ? par({ [role]: taps }) : taps;
};
const setTap = (terms: Term[], op: '+' | '-', role: Role, at: number, len: number, add: boolean): Term[] => {
	const roleOf = (t: Term) => (t.of.kind === 'par' ? Object.keys(t.of.parts)[0] : '');
	const i = terms.findIndex((t) => t.tap && t.op === op && roleOf(t) === role);
	if (i < 0 && !add) return terms;
	const old = i < 0 ? [] : measure({ kind: 'fit', of: terms[i].of, len }, () => undefined).voices[role];
	const hits = old.filter((h) => !near(h.at, at));
	if (add) hits.push({ at, len: 0.25, vel: UNIT });
	const term: Term = { op, tap: true, vel: i < 0 && op === '+' ? (terms[0]?.vel ?? 100) : (terms[i]?.vel ?? 100), of: tapped(role, hits, len) };
	return i < 0 ? [...terms, term] : terms.with(i, term);
};

/** Adds or removes the hit at `beat` of the region's cycle. A result that has a name takes it. */
export const toggleStep = (id: string, role: Role, beat: number, entries: Entry[], env: Env): Transform =>
	editRegion(id, (r) => {
		const len = r.loop ?? naturalLen(r, env);
		const at = wrap(wrap(beat - r.shift, len) * r.speed, len);
		const sounds = (terms: Term[]) =>
			(measure({ kind: 'mix', terms, len }, env).voices[role] ?? []).some((h) => near(h.at, at));
		const was = sounds(r.terms);
		let terms = setTap(r.terms, was ? '+' : '-', role, at, len, false);
		if (sounds(terms) === was) terms = setTap(terms, was ? '-' : '+', role, at, len, true);
		terms = tidy(terms);
		const added = terms.filter((t) => t.op === '+');
		if (terms.filter((t) => !t.tap).length < 2 && added.every((t) => t.vel === added[0].vel)) {
			const result: Measured = measure({ kind: 'mix', terms, len }, env);
			const match = entries.find((e) => sameRhythm(measure(e.rhythm, env), result));
			if (match) return { ...r, loop: undefined, terms: [named(match.id, added[0]?.vel)] };
		}
		return { ...r, terms };
	});

/** A formula as a rhythm of its own, for saving under a name. */
export const freeze = (r: Region, env: Env): Rhythm => {
	const { len, voices } = measure(cycleOf(r), env);
	const lines = mapValues(voices, (hits): Rhythm => ({ kind: 'line', hits: [...hits].sort((a, b) => a.at - b.at), len }));
	const roles = Object.keys(lines);
	return roles.length === 1 && !roles[0] ? lines[''] : par(lines);
};
