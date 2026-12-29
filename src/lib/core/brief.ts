import type { Entry } from '../data/dictionary';
import { DRUMS, type Drum } from '../data/drums';
import type { Groove, PlannedRegion, PlannedTrack, Plan, Swing } from './groove';
import { isWhole, near, project, measure, type Env, type Hit, type Term } from './rhythm';

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const nameOn = (e: Entry, drum?: Drum) => (drum && e.as?.[drum] ? cap(e.as[drum]) : e.name);
type Dict = (id: string) => Entry | undefined;

export const termName = (t: Term, dict: Dict) => {
	if (t.tap) return t.op === '-' ? 'Hits you removed' : 'Hits you added';
	return (t.of.kind === 'ref' && dict(t.of.id)?.name) || 'Unnamed rhythm';
};
export const formulaName = (terms: Term[], dict: Dict) =>
	terms.map((t, i) => (i ? ` ${t.op === '*' ? '×' : t.op === '-' ? '−' : '+'} ` : '') + termName(t, dict)).join('') || 'Empty';

const swingName = ({ pair, by }: Swing) => {
	if (near(by, 0)) return 'straight';
	const size = by < 0 ? 'reverse-swung' : by < 0.13 ? 'barely swung' : by < 0.25 ? 'lightly swung' : by < 0.42 ? 'shuffled' : 'hard-swung';
	return `${size} ${pair === 1 ? '8ths' : '16ths'} (${Math.round(50 + by * 50)}%)`;
};
export const lengthName = (beats: number) =>
	isWhole(beats) ? `${beats} beat${beats === 1 ? '' : 's'}` : isWhole(beats * 2) ? `${beats * 2} 8ths` : `${+beats.toFixed(2)} beats`;
export const meterName = (len: number, group?: number[]) =>
	group ? `${group.reduce((a, b) => a + b)}/8${group.length > 1 ? `, grouped ${group.join('-')}` : ''}` : near(len, 3) ? '3/4' : near(len, 4) ? '' : lengthName(len);

/** "1, 2&, 4". Empty when there are too many hits to read, or when they are on no common grid. */
const count = (hits: Hit[], group?: number[]) => {
	if (!hits.length || hits.length > 7) return '';
	if (group)
		return hits.every((h) => isWhole(h.at * 4)) ? hits.map((h) => `${Math.floor(h.at * 2 + 1e-6) + 1}${isWhole(h.at * 2) ? '' : '&'}`).join(', ') : '';
	const names = [['', 'e', '&', 'a'], ['', ' trip', ' let']].find((n) => hits.every((h) => isWhole(h.at * n.length)));
	return names
		? hits.map((h) => Math.round(h.at * names.length)).map((s) => Math.floor(s / names.length) + 1 + names[s % names.length]).join(', ')
		: '';
};

const lower = (s: string) => (/^(Be My|Purdie|Charleston|Laz|Scotch)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

const formula = (r: PlannedRegion, drum: Drum | undefined, dict: Dict) =>
	r.region.terms
		.map((t, i) => {
			const entry = t.of.kind === 'ref' ? dict(t.of.id) : undefined;
			if (t.tap) {
				const hits = Object.values(measure(t.of, dict).voices).flat();
				return ` ${t.op === '-' ? (t.vel < 100 ? `${t.vel}% softer on` : 'without') : 'with extra hits on'} ${count(project(hits), r.group) || 'some steps'}`;
			}
			const how = !i ? '' : t.op === '-' ? (t.vel < 100 ? `, ${t.vel}% softer on the hits of ` : ' minus the hits of ') : t.op === '*' ? ', each hit played as ' : ' plus ';
			if (!entry) return i ? how + 'an unnamed rhythm' : '';
			const name = lower(nameOn(entry, drum));
			return how + (entry.ask ? `${entry.ask} (${name})` : name) + (t.op !== '-' && t.vel < 100 ? ` at ${t.vel}% velocity` : '');
		})
		.join('')
		.trim();

const shiftName = (beats: number) => {
	const a = Math.abs(beats);
	return `starting ${a === 0.25 ? 'a 16th' : a === 0.5 ? 'an 8th' : a === 1 ? 'a beat' : `${a * 4} 16ths`} ${beats < 0 ? 'early' : 'late'}`;
};
const where = (at: number, len: number) => {
	const [unit, size] = isWhole(at / 4) && isWhole(len / 4) ? ['bar', 4] : ['beat', 1];
	const [a, b] = [at / size + 1, (at + len) / size];
	return b - a < 1e-6 ? `${unit} ${+a.toFixed(2)}` : `${unit}s ${+a.toFixed(2)}–${+b.toFixed(2)}`;
};

const regionText = (t: PlannedTrack, r: PlannedRegion, span: number, dict: Dict): string | null => {
	const voices = r.voices.flatMap((v) => {
		const lane = t.lanes.find((l) => l.role === v.lane);
		return lane?.on ? [{ v, lane }] : [];
	});
	if (!voices.length) return null;
	const one = r.voices.length === 1;
	const { region } = r;
	const feel = ({ v, lane }: (typeof voices)[number]) => {
		const level = lane.lane.level ?? 100;
		const { drag, swing } = region.feel[v.role] ?? {};
		return [
			level === 100 ? '' : level < 60 ? 'soft' : level < 100 ? 'a little soft' : level < 120 ? 'a little loud' : 'loud',
			swing && v.swings ? swingName(swing) : '',
			drag ? `${drag < 0 ? 'rushing' : 'dragging'} about ${Math.abs(drag)} ms` : ''
		];
	};
	const details = [
		formula(r, one ? voices[0].lane.drum : undefined, dict),
		...(one ? feel(voices[0]) : []),
		isWhole(region.len / r.cycle) ? '' : r.cycle > region.len ? `cut off after ${lengthName(region.len)}` : `looping every ${lengthName(r.cycle)}`,
		region.speed > 1 ? `played ${region.speed} times as fast` : '',
		region.shift ? shiftName(region.shift) : ''
	].filter(Boolean).join(', ');
	const hits = ({ v }: (typeof voices)[number]) => count(v.hits, r.group);
	const text = one
		? [details, hits(voices[0]) && `hits on ${hits(voices[0])}`].filter(Boolean).join(', ')
		: `${details ? details + ': ' : ''}${voices.map((x) => [DRUMS[x.lane.drum] + (hits(x) ? ` on ${hits(x)}` : ''), ...feel(x)].filter(Boolean).join(', ')).join('; ')}`;
	const whole = t.regions.length === 1 && near(region.at, 0) && near(region.len, t.track.len);
	return whole ? text : `${where(region.at, region.len)}, ${text}`;
};

/** The groove in words, for a drummer. */
export const brief = (g: Groove, p: Plan, dict: Env & Dict): string => {
	const lead = p.tracks.find((t) => near(t.track.len, p.span));
	const group = lead?.regions.length === 1 && near(lead.regions[0].cycle, p.span) ? lead.regions[0].group : undefined;
	const meter = isWhole(p.span / 4) && !group ? (p.span > 4 ? `${p.span / 4} bars of 4` : '') : meterName(p.span, group);
	const lines = p.tracks.flatMap((t) => {
		const texts = t.regions.map((r) => regionText(t, r, p.span, dict)).filter((x) => x !== null);
		if (!texts.length) return [];
		const title = t.lanes.length === 1 ? DRUMS[t.lanes[0].drum] : '';
		const loops = near(t.track.len, p.span) || isWhole(p.span / t.track.len) ? '' : `, repeating every ${lengthName(t.track.len)}`;
		return [cap(`${title ? title + ': ' : ''}${texts.join('. Then ')}${loops}.`)];
	});
	return [`${g.bpm} bpm, ${swingName(g.swing)}${meter ? ', ' + meter : ''}.`, ...lines].join('\n');
};
