import type { Attachment } from 'svelte/attachments';
import { gestured, type Target } from '../app';
import { app } from '../store.svelte';

/** Makes an element something the pointer can hold. `target` says what, at the moment of the press. */
export const grip =
	(target: (e: PointerEvent) => Target | null): Attachment<HTMLElement> =>
	(node) => {
		const down = (e: PointerEvent) => {
			if (e.button !== 0) return;
			const held = target(e);
			if (!held) return;
			e.stopPropagation();
			node.setPointerCapture(e.pointerId);
			app.update(gestured({ type: 'press', target: held, x: e.clientX, base: app.state.groove }));
		};
		const holds = (e: PointerEvent) => node.hasPointerCapture(e.pointerId);
		const move = (e: PointerEvent) => holds(e) && app.update(gestured({ type: 'move', x: e.clientX }));
		const up = (e: PointerEvent) => holds(e) && app.update(gestured({ type: 'release' }));
		const cancel = () => app.update(gestured({ type: 'cancel' }));
		node.addEventListener('pointerdown', down);
		node.addEventListener('pointermove', move);
		node.addEventListener('pointerup', up);
		node.addEventListener('pointercancel', cancel);
		return () => {
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', cancel);
		};
	};
