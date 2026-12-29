# Decisions

Newest last. Each entry says what would reopen it.

**1. The model is recursive, and has no drum in it.** The prototype began with "a rhythm is one line on one drum", which broke on dembow, maqsoum and the paradiddle. Martin proposed a recursive type, then that a rhythm belongs to a region and not to a track, then that a rhythm with two voices is simply two lanes drawn stacked. `docs/MODEL.md` is the result. The prototype's layers, sync menu and per-layer length are gone: regions replace the three of them.

**2. No library for the state machines.** There are two, with three and two states, no hierarchy, no parallel regions and no asynchronous call. As pure functions they are typed by discriminated unions, they live in the one store, and `explore()` checks every reachable state in twenty lines. XState would add an actor runtime with its own state beside the store. *Reopen* when a machine needs nested or parallel states, or invokes something asynchronous (loading samples, MIDI, recording).

**3. Not built on oldowan yet.** The gesture machine is an instrument in oldowan's sense, and `ui/grip.ts` is its only contact with the DOM, so the exchange would stay local. But oldowan is a private `link:` dependency still in motion, and there is one pointer and one hand here. *Reopen* for two hands at once, or an instrument the user picks up (a brush for velocities, for example).

**4. Strudel is replaced by a parser of 60 lines.** The prototype used Strudel only to read mini-notation. Its licence is AGPL-3.0, which would have extended to this whole project, and it weighed 178 kB. The parser reads the subset listed in `mini.ts`. *Reopen* if users should type arbitrary mini-notation, or if Tidal's pattern functions are wanted; decide the project's licence first.

**5. The licence is PolyForm Noncommercial 1.0.0.** Anyone may read, run, change and share the code for a noncommercial purpose, and nobody else may earn money with it. Martin holds all the copyright, so he can change the licence alone. *Reopen* before merging a contribution from someone else, which would end that, or when commercial use should be allowed.

**6. A static site with no server rendering.** The state is in localStorage. Export and import move it between browsers. *Reopen* for sharing a groove by link.

**7. Laz and the fandangos are simplified from sources.** Several sources disagree, and some patterns were read from scores. Laz is the common D-D-T-- skeleton. The abandolao accent is on 3 as in the Junta de Andalucía score, and on 2 elsewhere. The Basque fandango is reduced to three even strokes; only its metre and its accent are sourced. The sung fandango is reduced to its pulses. Fandangos naturales, sung malagueñas and granaínas have no fixed pulse, so they are left out.
