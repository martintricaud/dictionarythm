import { clamp } from 'remeda';
import { editFeel, editLane, editRegion, editTerms, naturalLen, regionOf, type Groove, type Swing } from './core/groove';
import { near, type Env, type Role } from './core/rhythm';

/** Which value of the groove a control is on. Unused fields stay empty. */
export type Place = { track?: string; region?: string; role?: Role; term?: number };
export type KnobId = keyof typeof KNOBS;

type Knob = {
	label: string;
	min: number;
	max: number;
	get: (g: Groove, p: Place, env: Env) => number;
	set: (v: number, p: Place, env: Env) => (g: Groove) => Groove;
	/** The value as text around its number: ["swing", "50%", "8ths"]. */
	show: (v: number) => [string, string, string?];
	/** What a double click gives. */
	rest: (g: Groove, p: Place, env: Env) => number;
};

// The named swings keep their exact fractions.
const toPercent = (s: Swing) => Math.round(50 + s.by * 50);
const fromPercent = (v: number) => (v === 67 ? 1 / 3 : v === 58 ? 1 / 6 : (v - 50) / 50);
const eighths = (r: { loop?: number } | undefined, natural: number) => Math.round((r?.loop ?? natural) * 2);
const natural = (g: Groove, p: Place, env: Env) => {
	const r = regionOf(g, p.region!);
	return r ? naturalLen(r, env) : 4;
};
const ownSwing = (g: Groove, p: Place) => regionOf(g, p.region!)?.feel[p.role!]?.swing ?? g.swing;

const define = <K extends string>(knobs: Record<K, Knob>) => knobs;

/** Every continuous value of the interface. Adding a value is adding an entry here and a <Knob> where it belongs. */
export const KNOBS = define({
	bpm: {
		label: 'Tempo', min: 50, max: 200,
		get: (g) => g.bpm,
		set: (bpm) => (g) => ({ ...g, bpm }),
		show: (v) => ['', `${v}`, 'bpm'],
		rest: () => 108
	},
	swing: {
		label: 'Swing', min: 1, max: 99,
		get: (g) => toPercent(g.swing),
		set: (v) => (g) => ({ ...g, swing: { ...g.swing, by: fromPercent(v) } }),
		show: (v) => ['swing', `${v}%`],
		rest: () => 50
	},
	level: {
		label: 'Drum volume', min: 0, max: 150,
		get: (g, p) => g.tracks.find((t) => t.id === p.track)?.lanes[p.role!]?.level ?? 100,
		set: (level, p) => editLane(p.track!, p.role!, { level }),
		show: (v) => ['', `${v}%`],
		rest: () => 100
	},
	velocity: {
		label: 'Velocity', min: 1, max: 100,
		get: (g, p) => regionOf(g, p.region!)?.terms[p.term!]?.vel ?? 100,
		set: (vel, p) => editTerms(p.region!, (ts) => ts.map((t, i) => (i === p.term ? { ...t, vel } : t))),
		show: (v) => ['', `${v}%`],
		rest: () => 100
	},
	drag: {
		label: 'Rush or drag', min: -45, max: 45,
		get: (g, p) => regionOf(g, p.region!)?.feel[p.role!]?.drag ?? 0,
		set: (drag, p) => editFeel(p.region!, p.role!, { drag }),
		show: (v) => [v < 0 ? 'rush' : 'drag', `${Math.abs(v)} ms`],
		rest: () => 0
	},
	ownSwing: {
		label: 'Swing of this voice', min: 1, max: 99,
		get: (g, p) => toPercent(ownSwing(g, p)),
		set: (v, p) => (g) => editFeel(p.region!, p.role!, { swing: { ...ownSwing(g, p), by: fromPercent(v) } })(g),
		show: (v) => ['swing', `${v}%`],
		rest: (g) => toPercent(g.swing)
	},
	start: {
		label: 'Start', min: -8, max: 8,
		get: (g, p) => Math.round((regionOf(g, p.region!)?.shift ?? 0) * 4),
		set: (v, p) => editRegion(p.region!, (r) => ({ ...r, shift: v / 4 })),
		show: (v) => ['start', `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`, '/16'],
		rest: () => 0
	},
	speed: {
		label: 'Speed', min: 1, max: 4,
		get: (g, p) => regionOf(g, p.region!)?.speed ?? 1,
		set: (speed, p) => editRegion(p.region!, (r) => ({ ...r, speed })),
		show: (v) => ['speed', `${v}×`],
		rest: () => 1
	},
	loop: {
		label: 'Loop length', min: 1, max: 16,
		get: (g, p, env) => eighths(regionOf(g, p.region!), natural(g, p, env)),
		set: (v, p, env) => (g) =>
			editRegion(p.region!, (r) => ({ ...r, loop: near(v / 2, naturalLen(r, env)) ? undefined : v / 2 }))(g),
		show: (v) => ['loop', `${v}`, '/8'],
		rest: (g, p, env) => eighths(undefined, natural(g, p, env))
	}
});

const PIXELS = 200; // a drag that covers the whole range, at least 1 px and at most 12 px per unit
export const dragged = (id: KnobId, from: number, dx: number) => {
	const { min, max } = KNOBS[id];
	return clamp(Math.round(from + dx / clamp(PIXELS / (max - min), { min: 1, max: 12 })), { min, max });
};
