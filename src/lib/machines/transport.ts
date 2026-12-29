/**
 * What sounds. One thing at a time.
 *
 *   stopped --toggle(s)--> playing(s)
 *   playing(s) --toggle(s)--> stopped
 *   playing(s) --toggle(t)--> playing(t)
 *   playing --stop--> stopped
 */
export type Source = { kind: 'groove' } | { kind: 'rhythm' | 'entry'; id: string };
export type Transport = { at: 'stopped' } | { at: 'playing'; source: Source };
export type TransportEvent = { type: 'toggle'; source: Source } | { type: 'stop' };

export const sameSource = (a: Source, b: Source) =>
	a.kind === b.kind && (a.kind === 'groove' || a.id === (b as { id: string }).id);
export const isPlaying = (t: Transport, source: Source) => t.at === 'playing' && sameSource(t.source, source);

export function transport(t: Transport, e: TransportEvent): Transport {
	if (e.type === 'stop' || isPlaying(t, e.source)) return { at: 'stopped' };
	return { at: 'playing', source: e.source };
}
