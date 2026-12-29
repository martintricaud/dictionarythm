/**
 * The pointer gesture, as a pure machine. One gesture at a time, on any target.
 *
 *   idle --press--> pressed --release--> idle            / tap
 *                   pressed --move beyond SLOP--> dragging / drag
 *                   dragging --move--> dragging            / drag
 *                   dragging --release--> idle             / commit
 *                   pressed, dragging --cancel--> idle     / revert
 *
 * `base` is what the target acted on when the press began. A drag is always computed from it,
 * so a gesture has no memory of its path and cancelling is exact.
 */
export type Gesture<T, B> =
	| { at: 'idle' }
	| { at: 'pressed'; target: T; x: number; base: B }
	| { at: 'dragging'; target: T; x: number; base: B };

export type GestureEvent<T, B> =
	| { type: 'press'; target: T; x: number; base: B }
	| { type: 'move'; x: number }
	| { type: 'release' }
	| { type: 'cancel' };

export type GestureEffect<T, B> =
	| { type: 'tap'; target: T }
	| { type: 'drag'; target: T; dx: number; base: B }
	| { type: 'commit'; base: B }
	| { type: 'revert'; base: B };

export const SLOP = 3; // pixels

export function gesture<T, B>(
	s: Gesture<T, B>,
	e: GestureEvent<T, B>
): { state: Gesture<T, B>; effect?: GestureEffect<T, B> } {
	if (s.at === 'idle')
		return e.type === 'press' ? { state: { at: 'pressed', target: e.target, x: e.x, base: e.base } } : { state: s };
	switch (e.type) {
		case 'press':
			return { state: s }; // a second finger is ignored
		case 'move': {
			const dx = e.x - s.x;
			if (s.at === 'pressed' && Math.abs(dx) <= SLOP) return { state: s };
			return { state: { ...s, at: 'dragging' }, effect: { type: 'drag', target: s.target, dx, base: s.base } };
		}
		case 'release':
			return {
				state: { at: 'idle' },
				effect: s.at === 'pressed' ? { type: 'tap', target: s.target } : { type: 'commit', base: s.base }
			};
		case 'cancel':
			return { state: { at: 'idle' }, effect: { type: 'revert', base: s.base } };
	}
}
