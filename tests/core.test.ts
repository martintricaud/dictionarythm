import { describe, expect, test } from 'vitest';
import { buildGroove, envOf } from '../src/lib/app';
import { brief } from '../src/lib/core/brief';
import * as G from '../src/lib/core/groove';
import { parseMini } from '../src/lib/core/mini';
import { line, measure, near, par, project, ref, sameRhythm, seq, type Rhythm, type Term } from '../src/lib/core/rhythm';
import { GROOVES, RHYTHMS } from '../src/lib/data/dictionary';

const env = envOf([]);
/** The starts of each voice, in 8ths. */
const eighths = (r: Rhythm) =>
	Object.fromEntries(Object.entries(measure(r, env).voices).map(([role, hits]) => [role, project(hits).map((h) => +(h.at * 2).toFixed(3))]));
const groove = (...ids: string[]) => buildGroove({ bpm: 120, layers: ids.map((id) => ({ id })) });
const region = (g: G.Groove, track = 0) => g.tracks[track].regions[0];
const mix = (...terms: Term[]): Rhythm => ({ kind: 'mix', terms });
const plus = (id: string, vel = 100): Term => ({ op: '+', vel, of: ref(id) });

describe('mini-notation', () => {
	test('weights, speed, groups and stacks', () => {
		expect(parseMini('x@3 x@3 x@2').map((h) => h.at * 8)).toEqual([0, 3, 6]);
		expect(parseMini('[~ x]*2').map((h) => h.at * 4)).toEqual([1, 3]);
		expect(parseMini('x*2, ~ x').map((h) => h.at * 2)).toEqual([0, 1, 1]);
	});
	test.each(['[x', 'x]', 'x*', '3'])('refuses %s', (bad) => expect(() => parseMini(bad)).toThrow());
});

describe('rhythms', () => {
	test('seq adds lengths and keeps a role one voice', () => {
		expect(eighths(ref('cifte'))).toEqual({ low: [0, 8, 10], high: [3, 6, 12] });
	});
	test('par loops the shorter part, and the edge restarts it', () => {
		expect(eighths(par({ a: line('x*4'), b: line('x', 1.5) })).b).toEqual([0, 3, 6]);
	});
	test('a loop of three in a bar of eight is a tresillo', () => {
		const cut = measure({ kind: 'fit', of: line('x ~ ~', 1.5), len: 4 }, env);
		expect(sameRhythm(cut, measure(ref('tres'), env))).toBe(true);
	});
	test('+ plays a shared hit once, at the louder level', () => {
		const hits = project(measure(mix(plus('tres'), plus('eight', 50)), env).voices['']);
		expect(hits.map((h) => +h.vel.toFixed(3))).toEqual([0.75, 0.375, 0.375, 0.75, 0.375, 0.375, 0.75, 0.375]);
	});
	test('- takes hits away, and * nests', () => {
		expect(eighths(mix(plus('eight'), { op: '-', vel: 100, of: ref('four') }))['']).toEqual([1, 3, 5, 7]);
		expect(eighths(mix(plus('onethree'), { op: '*', vel: 100, of: ref('maqsoum') }))).toEqual({ low: [0, 2, 4, 6], high: [0.5, 1.5, 3, 4.5, 5.5, 7] });
	});
	test('* is associative, distributes over +, and has a neutral', () => {
		const same = (a: Rhythm, b: Rhythm) => {
			const sorted = (r: Rhythm) => [...measure(r, env).voices['']].sort((x, y) => x.at - y.at || x.len - y.len);
			const [x, y] = [sorted(a), sorted(b)];
			return x.length === y.length && x.every((h, i) => near(h.at, y[i].at) && near(h.len, y[i].len) && near(h.vel, y[i].vel));
		};
		const [a, b, c] = [ref('tres'), ref('back'), ref('charl')];
		const times = (x: Rhythm, y: Rhythm) => mix({ op: '+', vel: 100, of: x }, { op: '*', vel: 100, of: y });
		const sum = (x: Rhythm, y: Rhythm) => mix({ op: '+', vel: 100, of: x }, { op: '+', vel: 100, of: y });
		expect(same(times(times(a, b), c), times(a, times(b, c)))).toBe(true);
		expect(same(times(sum(a, b), c), sum(times(a, c), times(b, c)))).toBe(true);
		expect(same(times(a, line('x')), a) && same(times(line('x'), a), a)).toBe(true);
	});
	test('every entry of the dictionary has hits, inside its length, and a unique id', () => {
		expect(new Set(RHYTHMS.map((e) => e.id)).size).toBe(RHYTHMS.length);
		for (const e of RHYTHMS) {
			const { len, voices } = measure(e.rhythm, env);
			for (const [role, hits] of Object.entries(voices)) {
				expect(hits.length, e.id).toBeGreaterThan(0);
				expect(hits.every((h) => h.at >= 0 && h.at + h.len <= len + 1e-6), e.id).toBe(true);
				expect(G.drumsOf(e)[role], `${e.id} ${role}`).toBeDefined();
			}
			if (e.group) expect(e.group.reduce((a, b) => a + b) / 2, e.id).toBe(len);
		}
	});
});

describe('grooves', () => {
	test('plan() agrees with the groove read as one rhythm', () => {
		let g = groove('maqsoum', 'laz', 'tres');
		const [a, , c] = g.tracks;
		g = G.appendRegion(a.id, 'next')(g);
		g = G.editRegion('next', (r) => ({ ...r, terms: [plus('charl')], lane: 'high', loop: 1.5, shift: 0.5 }))(g);
		g = G.moveRegion(c.regions[0].id, 2)(g);
		const p = G.plan(g, env);
		const m = measure(G.toRhythm(g, env), env);
		expect(p.span).toBe(m.len);
		for (const t of p.tracks)
			for (const l of t.lanes) {
				const key = l.role ? `${t.track.id}/${l.role}` : t.track.id;
				expect(l.hits.map((h) => +h.at.toFixed(4)).sort((x, y) => x - y), key).toEqual(project(m.voices[key]).map((h) => +h.at.toFixed(4)));
			}
	});
	test('every groove of the dictionary builds', () => {
		for (const e of GROOVES) expect(G.audible(G.plan(buildGroove(e), env)).length, e.id).toBeGreaterThan(0);
	});
	test('two lanes on one drum play a shared hit once', () => {
		const g = buildGroove({ bpm: 120, layers: [{ id: 'four', drum: 'kick' }, { id: 'tres', drum: 'kick' }] });
		expect(G.audible(G.plan(g, env)).map((h) => h.at * 2).sort((a, b) => a - b)).toEqual([0, 2, 3, 4, 6]);
	});
	test('solo silences the others, mute wins over solo', () => {
		let g = groove('maqsoum', 'four');
		g = G.editLane(g.tracks[0].id, 'low', { solo: true })(g);
		expect(G.plan(g, env).tracks.flatMap((t) => t.lanes.map((l) => l.on))).toEqual([true, false, false]);
		g = G.editLane(g.tracks[0].id, 'low', { mute: true })(g);
		expect(G.audible(G.plan(g, env))).toEqual([]);
	});
	test('swing moves offbeats only, and never past the next beat', () => {
		expect(G.swung(1, { pair: 1, by: 1 / 3 })).toBeCloseTo(1);
		expect(G.swung(1.5, { pair: 1, by: 1 / 3 })).toBeCloseTo(1 + 2 / 3);
		expect(G.swung(1.999, { pair: 1, by: 0.98 })).toBeLessThan(2);
	});
	test('a tap and the same tap again gives the name back', () => {
		for (const [id, role] of [['tres', ''], ['maqsoum', 'high'], ['cifte', 'low']]) {
			const g = groove(id);
			const tap = G.toggleStep(region(g).id, role, 1, RHYTHMS, env);
			expect(region(tap(g)).terms, id).toHaveLength(2);
			expect(region(tap(tap(g))).terms, id).toEqual([plus(id)]);
		}
	});
	test('a tap edits the step that was tapped, whatever the start and the speed', () => {
		const g = groove('tres');
		const id = region(g).id;
		const moved = G.editRegion(id, (r) => ({ ...r, shift: 0.5, speed: 2 }))(g);
		const before = G.plan(moved, env).tracks[0].regions[0].voices[0].hits.map((h) => h.at);
		const beat = 1;
		expect(before.some((at) => near(at, beat))).toBe(false);
		const after = G.plan(G.toggleStep(id, '', beat, RHYTHMS, env)(moved), env).tracks[0].regions[0].voices[0].hits;
		expect(after.some((h) => near(h.at, beat))).toBe(true);
	});
	test('regions keep clear of each other and tracks grow with them', () => {
		let g = groove('tres');
		const { id } = g.tracks[0];
		const first = region(g).id;
		g = G.appendRegion(id, 'b')(g);
		expect(g.tracks[0].len).toBe(8);
		expect(region(G.resizeRegion(first, 99)(g)).len).toBe(4);
		expect(region(G.moveRegion(first, 3)(g)).at).toBe(0);
		expect(G.resizeRegion('b', 8)(g).tracks[0].len).toBe(12);
		expect(G.removeRegion('b')(g).tracks[0].len).toBe(4);
		expect(G.removeRegion(first)(g).tracks[0]).toMatchObject({ len: 8, regions: [{ id: 'b', at: 4 }] });
		expect(G.resizeTrack(id, 1)(g).tracks[0].len).toBe(8);
	});
});

test('the brief says it in words', () => {
	const g = groove('back', 'maqsoum');
	expect(brief(g, G.plan(g, env), env)).toBe(
		'120 bpm, straight.\nSnare: backbeat, hits on 2, 4.\nLow high, high low, high, over 8ths (maqsoum): kick on 1, 3; side stick on 1&, 2&, 4.'
	);
	const two = G.appendRegion(g.tracks[0].id, 'b')(g);
	expect(brief(two, G.plan(two, env), env)).toContain('Snare: bar 1, backbeat, hits on 2, 4. Then bar 2, backbeat');
});
test('seq and par nest', () => {
	expect(eighths(seq(par({ a: line('x', 1) }), par({ a: line('x', 1), b: line('x', 1) })))).toEqual({ a: [0, 2], b: [2] });
});
