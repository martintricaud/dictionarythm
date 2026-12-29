import type { Hit } from './rhythm';

/** Velocity of each mini-notation word. A plain hit is UNIT, so that an accent has room above it. */
export const UNIT = 0.75;
const VELOCITY: Record<string, number> = { x: UNIT, X: 1, g: 0.22 };
// `w7500` = velocity 0.75. The prototype wrote it when saving a formula; only the import still meets it.
const velocityOf = (word: string) => VELOCITY[word] ?? (/^w\d+$/.test(word) ? +word.slice(1) / 1e4 : UNIT);

type Step = { weight: number; hits: Hit[] };

/**
 * The part of TidalCycles mini-notation the dictionary uses, stretched over one cycle [0, 1):
 * `x X g` hits, `~` rest, `[a b]` group, `a, b` stacked, `a*3` three times as fast, `a@3` three steps long.
 */
export function parseMini(source: string): Hit[] {
	const tokens = source.match(/[[\],*@~]|[\w.]+/g) ?? [];
	let i = 0;
	const stack = (): Hit[] => {
		const layers = [sequence()];
		while (tokens[i] === ',') {
			i++;
			layers.push(sequence());
		}
		return layers.flat().sort((a, b) => a.at - b.at);
	};
	const sequence = (): Hit[] => {
		const steps: Step[] = [];
		while (i < tokens.length && tokens[i] !== ']' && tokens[i] !== ',') steps.push(step());
		const total = steps.reduce((sum, s) => sum + s.weight, 0);
		let start = 0;
		return steps.flatMap(({ weight, hits }) => {
			const at = start / total;
			start += weight;
			return hits.map((h) => ({ ...h, at: at + (h.at * weight) / total, len: (h.len * weight) / total }));
		});
	};
	const step = (): Step => {
		const token = tokens[i++];
		let hits: Hit[];
		if (token === '[') {
			hits = stack();
			if (tokens[i++] !== ']') throw new Error(`Unclosed [ in "${source}"`);
		} else if (token === '~') hits = [];
		else if (/^[a-z]/i.test(token)) hits = [{ at: 0, len: 1, vel: velocityOf(token) }];
		else throw new Error(`Unexpected "${token}" in "${source}"`);
		let weight = 1;
		while (tokens[i] === '*' || tokens[i] === '@') {
			const operator = tokens[i++];
			const n = Number(tokens[i++]);
			if (!(n > 0)) throw new Error(`Expected a number after ${operator} in "${source}"`);
			if (operator === '@') weight = n;
			else {
				const once = hits;
				hits = Array.from({ length: n }, (_, k) =>
					once.map((h) => ({ ...h, at: (k + h.at) / n, len: h.len / n }))
				).flat();
			}
		}
		return { weight, hits };
	};
	const hits = stack();
	if (i < tokens.length) throw new Error(`Unexpected "${tokens[i]}" in "${source}"`);
	return hits;
}
