import type { Drum } from '../data/drums';

/** The drum sounds, synthesised. `out` can be disconnected to cut every tail at once. */
export function createKit(c: BaseAudioContext) {
	const out = c.createGain();
	out.gain.value = 0.65;
	const pre = c.createGain();
	pre.gain.value = 1 / 3;
	const limiter = c.createWaveShaper(); // a soft curve: many drums at once never clip
	limiter.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.tanh((i / 2048 - 1) * 3) / Math.tanh(3));
	out.connect(pre).connect(limiter).connect(c.destination);

	const white = c.createBuffer(1, c.sampleRate, c.sampleRate);
	const samples = white.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

	const decay = (t: number, v: number, seconds: number) => {
		const g = c.createGain();
		g.gain.setValueAtTime(v, t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
		g.connect(out);
		return g;
	};
	const tone = (t: number, v: number, from: number, to: number, sweep: number, seconds: number, type: OscillatorType = 'sine') => {
		const o = c.createOscillator();
		o.type = type;
		o.frequency.setValueAtTime(from, t);
		o.frequency.exponentialRampToValueAtTime(to, t + sweep);
		o.connect(decay(t, v, seconds));
		o.start(t);
		o.stop(t + seconds);
	};
	const noise = (t: number, v: number, type: BiquadFilterType, frequency: number, q: number, seconds: number) => {
		const s = c.createBufferSource();
		s.buffer = white;
		s.loop = true;
		const f = c.createBiquadFilter();
		f.type = type;
		f.frequency.value = frequency;
		f.Q.value = q;
		s.connect(f).connect(decay(t, v, seconds));
		s.start(t, Math.random() * 0.5);
		s.stop(t + seconds);
	};

	// prettier-ignore
	const voices: Record<Drum, (t: number, v: number) => void> = {
		kick(t, v) { tone(t, v, 150, 48, .07, .32); noise(t, v * .25, 'highpass', 2500, .7, .012); },
		snare(t, v) { tone(t, v * .45, 230, 170, .04, .12); noise(t, v * .75, 'bandpass', 2600, .5, .17); },
		rim(t, v) { tone(t, v * .6, 1750, 1500, .01, .04, 'triangle'); noise(t, v * .4, 'bandpass', 3200, 3, .03); },
		clap(t, v) { for (const [o, k, s] of [[0, .5, .02], [.011, .5, .02], [.023, .9, .16]]) noise(t + o, v * k, 'bandpass', 1500, 1.4, s); },
		hat(t, v) { noise(t, v * .35, 'highpass', 8000, .8, .05); },
		ohat(t, v) { noise(t, v * .35, 'highpass', 7000, .8, .22); },
		ride(t, v) { noise(t, v * .16, 'highpass', 6500, 2, .4); tone(t, v * .06, 3400, 3380, .1, .3, 'square'); },
		crash(t, v) { noise(t, v * .4, 'highpass', 4200, .5, 1.1); },
		floor(t, v) { tone(t, v * .9, 130, 78, .1, .34); noise(t, v * .12, 'lowpass', 900, .7, .05); },
		roto(t, v) { tone(t, v * .7, 390, 265, .09, .3); noise(t, v * .08, 'bandpass', 1800, 1, .03); },
		bell(t, v) { tone(t, v * .16, 545, 540, .02, .24, 'square'); tone(t, v * .14, 815, 810, .02, .18, 'square'); },
		tamb(t, v) { noise(t, v * .32, 'bandpass', 9000, 1.6, .09); noise(t + .012, v * .16, 'highpass', 9500, 1, .07); },
		wood(t, v) { tone(t, v * .7, 920, 860, .02, .08); }
	};
	return { out, hit: (drum: Drum, t: number, v: number) => voices[drum](Math.max(t, c.currentTime), v) };
}
