# Dictionarythm: working notes

Read `docs/MODEL.md` before changing anything in `src/lib/core`. It is short, and the code is a direct reading of it.

## Layout

| Path | Holds | May import |
|---|---|---|
| `src/lib/core/` | The model, as pure functions: `rhythm.ts` (type and meaning), `mini.ts` (notation parser), `groove.ts` (document, `plan()`, transforms), `brief.ts` (the groove in words), `migrate.ts` (prototype import) | `data/` |
| `src/lib/data/` | The vocabulary: `dictionary.ts` (rhythms and grooves), `drums.ts` | `core/` |
| `src/lib/machines/` | Pure state machines: `gesture.ts`, `transport.ts`; `explore.ts` checks them in tests | nothing |
| `src/lib/knobs.ts` | Every continuous value of the interface, as data | `core/` |
| `src/lib/app.ts` | The state of the application, and its changes as pure functions `App -> App` | all of the above |
| `src/lib/store.svelte.ts` | The one store: `app.state`, `app.update(change)`; saves to localStorage | `app.ts` |
| `src/lib/audio/` | `kit.ts` (synthesised drums), `engine.ts` (scheduler) | `data/` |
| `src/lib/ui/`, `src/routes/` | Svelte components. They read `app.state` and `plan()`, and call `app.update` | anything |

Data goes one way: `app.state.groove` -> `plan()` -> what is drawn, written and heard. Nothing else computes where a hit falls.

## Rules

Architecture:

- State changes only through `app.update(...)`. Operations are pure transforms passed to it, never methods of the store.
- One source of truth. The only local component state is text being typed, and messages.
- A new feature is first looked for as a configuration of what exists: an entry in `dictionary.ts`, an entry in `KNOBS`, a constructor of `Rhythm`. At each change, ask whether an older structure has become obsolete, and remove it.
- A rhythm never names a drum. Drums belong to lanes.
- Every state machine is a pure function, and has a test with `explore()`: the states it reaches, and that none is a trap.
- Saved data is never lost. A change to `Saved` needs a new `version` and a migration in `parseSaved`, with a test.

Interface (each one corrects something the prototype got wrong):

- Things with different functions never share a form: a state switch (mute) fills, a command (add) does not.
- One mechanism per function. The pointer goes through `ui/grip.ts`, continuous values through `ui/Knob.svelte`, hits through `ui/Hits.svelte`.
- A value is shown as a number. Dragging it is the instrument: no slider appears.
- The drum, mute, solo and volume are at the left of the lane. Everything about the beat is at its right.
- Separate with 1px borders, not with padding. Do not label what is obvious.
- Formulas are built from fields, never typed.

Before saying that a change works: `pnpm test && pnpm check`, then look at the page in a browser at about 1240 and 390 px wide, and listen if the change touches sound.

## State of the project (29 December 2026)

Works, and was checked in a browser: the dictionary (42 rhythms, 16 grooves), listening, tracks with several lanes, regions (add, move, resize, delete, edit steps), formulas, own rhythms and grooves, undo, written brief, export and import.

Checked once, against the prototype, with a script that is not kept: the parser gives the same hits as Strudel on every pattern of the dictionary, and 40 random grooves imported from the prototype sound identical (3,108 hits).

Never tried: a real phone, Safari, Firefox.

The site is at https://martintricaud.github.io/dictionarythm/. Each push to `main` runs `.github/workflows/deploy.yml`, which tests, checks, builds with `BASE_PATH=/dictionarythm` and publishes to GitHub Pages.

The planned work is in `.claude/plan-backlog/`, one file per subject. Rename a file from `TODO-` to `DONE-` when it is finished, and update this section.
