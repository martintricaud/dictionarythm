import { initial, type App, type Change, type Saved } from './app';
import { importPrototype, isPrototype } from './core/migrate';

const KEY = 'dictionarythm';

/** Reads what this app saved, or what the prototype exported. Returns null when it is neither. */
export const parseSaved = (text: string): Saved | null => {
	try {
		const data: unknown = JSON.parse(text);
		if (isPrototype(data)) return importPrototype(data);
		return typeof data === 'object' && data !== null && 'version' in data && data.version === 1 ? (data as Saved) : null;
	} catch {
		return null;
	}
};
export const toSaved = ({ gesture: _, transport: __, ...saved }: App): Saved => saved;

function createStore() {
	let state = $state.raw<App>(initial());
	return {
		get state() {
			return state;
		},
		/** The only way state changes. Every mutation site in the code reads `app.update(...)`. */
		update(change: Change) {
			const before = state;
			state = change(state);
			// A drag is saved when it ends: until then its groove is a preview.
			if (state !== before && state.gesture.at === 'idle')
				try {
					localStorage.setItem(KEY, JSON.stringify(toSaved(state)));
				} catch {
					// Private browsing or a full disk: the session goes on unsaved.
				}
		},
		load() {
			const saved = parseSaved(localStorage.getItem(KEY) ?? '');
			if (saved) state = { ...initial(), ...saved };
		}
	};
}
export const app = createStore();
