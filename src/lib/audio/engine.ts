import type { Drum } from '../data/drums';
import { createKit } from './kit';

/** What to play: hits in a cycle of `span` beats. */
export type Score = { bpm: number; span: number; hits: { drum: Drum; at: number; vel: number }[] };

const AHEAD = 0.13; // seconds scheduled in advance
const TICK = 25; // milliseconds
const SLICE = 1 / 8; // beats
const EPS = 1e-9;

/** The beats at which a hit that repeats every `span` starts in [from, to). At most one, as long as to - from <= span. */
export const occurrence = (at: number, span: number, from: number, to: number): number | null => {
	const t = Math.ceil((from - at) / span - EPS) * span + at;
	return t < to - EPS ? t : null;
};

/**
 * Plays whatever `read` returns, from the start until stop(). `read` is called for every slice, so edits are heard
 * at once. `show` receives the position in the cycle (0..1) once per frame.
 */
export function createEngine(read: () => Score | null, show: (position: number) => void) {
	let context: AudioContext | undefined;
	let halt: (() => void) | undefined;

	const stop = () => {
		halt?.();
		halt = undefined;
	};
	const start = () => {
		stop();
		if ('audioSession' in navigator) (navigator.audioSession as { type: string }).type = 'playback'; // iOS silent switch
		const c = (context ??= new AudioContext());
		void c.resume();
		const kit = createKit(c);
		let beat = 0;
		let when = c.currentTime + 0.08;
		let marks: { t: number; beat: number; perBeat: number }[] = [];

		const tick = () => {
			while (when < c.currentTime + AHEAD) {
				const score = read();
				if (!score) return;
				const perBeat = 60 / score.bpm;
				for (const h of score.hits) {
					const at = occurrence(h.at, score.span, beat, beat + SLICE);
					if (at !== null) kit.hit(h.drum, when + Math.max(0, at - beat) * perBeat, h.vel);
				}
				marks = [...marks.slice(-40), { t: when, beat, perBeat }];
				when += SLICE * perBeat;
				beat += SLICE;
			}
		};
		let frame = 0;
		const draw = () => {
			const mark = marks.findLast((m) => m.t <= c.currentTime);
			const span = read()?.span;
			if (mark && span) show(((mark.beat + (c.currentTime - mark.t) / mark.perBeat) % span) / span);
			frame = requestAnimationFrame(draw);
		};
		const timer = setInterval(tick, TICK);
		tick();
		draw();
		halt = () => {
			clearInterval(timer);
			cancelAnimationFrame(frame);
			kit.out.disconnect();
		};
	};
	return { start, stop };
}
