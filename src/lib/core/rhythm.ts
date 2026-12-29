import { mapValues } from 'remeda';
import { parseMini, UNIT } from './mini';

/** One hit. `at` and `len` are in beats, `vel` in 0..1. */
export type Hit = { at: number; len: number; vel: number };
/** The name of a voice inside a rhythm ("low", "high"). '' is the only voice of a line. Never a drum. */
export type Role = string;
export type Op = '+' | '-' | '*';
export type Term = { op: Op; vel: number; of: Rhythm; tap?: true };

/** See docs/MODEL.md. `line`, `seq` and `par` are Euterpea's primitive, :+: and :=:. The others are operators on them. */
export type Rhythm =
	| { kind: 'line'; hits: Hit[]; len: number }
	| { kind: 'seq'; parts: Rhythm[] }
	| { kind: 'par'; parts: Record<Role, Rhythm> }
	| { kind: 'ref'; id: string }
	| { kind: 'mix'; terms: Term[]; len?: number }
	| { kind: 'turn'; of: Rhythm; shift: number; speed: number }
	| { kind: 'fit'; of: Rhythm; len: number };

/** What a rhythm means: a length in beats, and the hits of each voice. */
export type Measured = { len: number; voices: Record<Role, Hit[]> };
export type Env = (id: string) => { rhythm: Rhythm } | undefined;

export const line = (mini: string, len = 4): Rhythm => ({
	kind: 'line',
	len,
	hits: parseMini(mini).map((h) => ({ at: h.at * len, len: h.len * len, vel: h.vel }))
});
export const seq = (...parts: Rhythm[]): Rhythm => ({ kind: 'seq', parts });
export const par = (parts: Record<Role, Rhythm>): Rhythm => ({ kind: 'par', parts });
export const ref = (id: string): Rhythm => ({ kind: 'ref', id });
export const silence = (len: number): Rhythm => ({ kind: 'line', hits: [], len });

const EPS = 1e-6;
export const near = (a: number, b: number) => Math.abs(a - b) < EPS;
export const isWhole = (x: number) => near(x, Math.round(x));
/** x modulo n in [0, n), where a value that rounding put just under n is 0. */
export const wrap = (x: number, n: number) => {
	const m = ((x % n) + n) % n;
	return n - m < EPS ? 0 : m;
};

/** Loops `hits` (a cycle of `len`) to fill `to` beats, and cuts what crosses the edge. The edge is the restart. */
export const loop = (hits: Hit[], len: number, to: number): Hit[] => {
	if (near(len, to)) return hits;
	const out: Hit[] = [];
	for (let start = 0; start < to - EPS; start += len)
		for (const h of hits)
			if (start + h.at < to - EPS)
				out.push({ ...h, at: start + h.at, len: Math.min(h.len, to - start - h.at) });
	return out;
};

/** The louder of the two, hit by hit. Two hits are the same when both start and length agree. */
const join = (hits: Hit[]): Hit[] =>
	hits.reduce<Hit[]>((out, h) => {
		const i = out.findIndex((o) => near(o.at, h.at) && near(o.len, h.len));
		if (i < 0) out.push(h);
		else if (h.vel > out[i].vel) out[i] = h;
		return out;
	}, []);

type Voices = Record<Role, Hit[]>;

/**
 * + is the union of the voices.
 * - softens hits that start together, role by role; a line softens every voice.
 * * replaces each hit with the whole other rhythm, squeezed into its length, and pairs the roles.
 */
const combine: Record<Op, (a: Voices, b: Measured, k: number) => Voices> = {
	'+': (a, { voices }, k) => {
		const out = { ...a };
		for (const role in voices)
			out[role] = join([...(out[role] ?? []), ...voices[role].map((h) => ({ ...h, vel: h.vel * k }))]);
		return out;
	},
	'-': (a, { voices }, k) =>
		mapValues(a, (hits, role) => {
			const cut = voices[role] ?? voices[''] ?? (role === '' ? Object.values(voices).flat() : []);
			return hits.flatMap((h) => {
				if (!cut.some((c) => near(c.at, h.at))) return [h];
				const vel = h.vel * (1 - k);
				return vel > 0.005 ? [{ ...h, vel }] : [];
			});
		}),
	'*': (a, { len, voices }, k) => {
		const out: Voices = {};
		for (const x in a)
			for (const y in voices)
				out[x && y ? `${x}·${y}` : x || y] = join(
					a[x].flatMap((f) =>
						voices[y].map((g) => ({
							at: f.at + (f.len * g.at) / len,
							len: (f.len * g.len) / len,
							vel: (f.vel * g.vel * k) / UNIT
						}))
					)
				);
		return out;
	}
};

export function measure(r: Rhythm, env: Env): Measured {
	switch (r.kind) {
		case 'line':
			return { len: r.len, voices: { '': r.hits } };
		case 'ref':
			return measure(env(r.id)?.rhythm ?? silence(4), env);
		case 'seq': {
			const voices: Voices = {};
			let len = 0;
			for (const part of r.parts.map((p) => measure(p, env))) {
				for (const role in part.voices)
					(voices[role] ??= []).push(...part.voices[role].map((h) => ({ ...h, at: h.at + len })));
				len += part.len;
			}
			return { len, voices };
		}
		case 'par': {
			const parts = Object.entries(r.parts).map(([role, p]) => [role, measure(p, env)] as const);
			const len = Math.max(0, ...parts.map(([, m]) => m.len));
			const voices: Voices = {};
			for (const [role, m] of parts)
				for (const inner in m.voices)
					voices[inner ? `${role}/${inner}` : role] = loop(m.voices[inner], m.len, len);
			return { len, voices };
		}
		case 'mix': {
			const terms = r.terms.map((t) => ({ ...t, m: measure(t.of, env) }));
			const len = r.len ?? terms[0]?.m.len ?? 4;
			const voices = terms.reduce<Voices>((acc, { op, vel, m }) => {
				const b = op === '*' ? m : { len, voices: mapValues(m.voices, (hits) => loop(hits, m.len, len)) };
				return combine[op](acc, b, vel / 100);
			}, {});
			return { len, voices: Object.keys(voices).length ? voices : { '': [] } };
		}
		case 'turn': {
			const m = measure(r.of, env);
			return {
				len: m.len,
				voices: mapValues(m.voices, (hits) =>
					Array.from({ length: r.speed }, (_, k) =>
						hits.map((h) => ({
							...h,
							at: wrap((h.at + k * m.len) / r.speed + r.shift, m.len),
							len: h.len / r.speed
						}))
					).flat()
				)
			};
		}
		case 'fit': {
			const m = measure(r.of, env);
			return { len: r.len, voices: mapValues(m.voices, (hits) => loop(hits, m.len, r.len)) };
		}
	}
}

/** What is heard and drawn: one hit per start, the loudest. Lengths no longer matter after this. */
export const project = (hits: Hit[]): Hit[] =>
	hits
		.reduce<Hit[]>((out, h) => {
			const i = out.findIndex((o) => near(o.at, h.at));
			if (i < 0) out.push(h);
			else if (h.vel > out[i].vel) out[i] = h;
			return out;
		}, [])
		.sort((a, b) => a.at - b.at);

const levels = (hits: Hit[]) => new Set(hits.map((h) => Math.round(h.vel * 100))).size;

/** Same length, same voices, same starts and as many levels of loudness. This is how an edited rhythm gets a name. */
export const sameRhythm = (a: Measured, b: Measured) => {
	const roles = Object.keys(a.voices);
	return (
		near(a.len, b.len) &&
		roles.length === Object.keys(b.voices).length &&
		roles.every((role) => {
			if (!b.voices[role]) return false;
			const [x, y] = [project(a.voices[role]), project(b.voices[role])];
			return x.length === y.length && x.every((h, i) => near(h.at, y[i].at)) && levels(x) === levels(y);
		})
	);
};

/** How many equal steps a cycle needs to hold every hit, preferring 8ths in long cycles, then 16ths, then triplets. */
export const gridOf = (hits: Hit[], len: number): number => {
	const holds = (n: number) => isWhole(n) && hits.every((h) => isWhole((h.at / len) * n));
	const preferred = [len > 4 ? 2 * len : 4 * len, 4 * len, 3 * len].find(holds);
	if (preferred) return Math.round(preferred);
	for (let n = 1; n <= 2048; n++) if (holds(n)) return n;
	return 2048;
};
