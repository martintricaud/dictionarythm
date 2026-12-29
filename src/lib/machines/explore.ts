/**
 * Visits every state a pure machine can reach from `initial` with the given events (breadth first), for tests.
 * `keep` says which part of a state matters, so that an unbounded machine has finitely many.
 */
export function explore<S, E>(
	initial: S,
	events: readonly E[],
	step: (s: S, e: E) => S,
	keep: (s: S) => unknown = (s) => s
) {
	const key = (s: S) => JSON.stringify(keep(s));
	const states = new Map([[key(initial), initial]]);
	const next = new Map<string, Set<string>>();
	for (const [k, s] of states) {
		const reached = events.map((e) => step(s, e));
		next.set(k, new Set(reached.map(key)));
		for (const r of reached) if (!states.has(key(r))) states.set(key(r), r);
	}
	/** The states from which no sequence of events leads to `goal`. */
	const traps = (goal: (s: S) => boolean): S[] => {
		const good = new Set([...states].filter(([, s]) => goal(s)).map(([k]) => k));
		for (let grew = true; grew; ) {
			grew = false;
			for (const [k, out] of next)
				if (!good.has(k) && [...out].some((o) => good.has(o))) grew = !!good.add(k);
		}
		return [...states].filter(([k]) => !good.has(k)).map(([, s]) => s);
	};
	return { states: [...states.values()], traps };
}
