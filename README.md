# Dictionarythm

A playable dictionary of drum rhythms, and a composer for grooves made of them. It gives a songwriter named, composable terms to brief a drummer with, instead of sheet music: put a tresillo on the kick, loop a laz against a backbeat, rush the snare by 12 ms, then copy the result as a written brief.

It is online at https://martintricaud.github.io/dictionarythm/.

It is a static SvelteKit site. There is no server and no account: the state lives in the browser.

| Command | Effect |
|---|---|
| `pnpm install` | Installs the dependencies |
| `pnpm dev` | Serves the app with live reload |
| `pnpm test` | Runs the unit tests |
| `pnpm check` | Type-checks the sources and the tests |
| `pnpm build` | Writes the static site to `build/` |

## Where to read next

- `CLAUDE.md`: how the code is organised, the rules to keep, and the state of the project. Start here to continue the work.
- `docs/MODEL.md`: what a rhythm is, and what the groove, the machines and the screen are in terms of it.
- `docs/DECISIONS.md`: what was decided, why, and what would reopen it.
- `.claude/plan-backlog/`: the work that is planned.

## Bringing a groove from the prototype

The project continues the Claude artifact "Rhythm dictionary" (https://claude.ai/artifact/WBbsYg18PJkYqUw99EYyYG, last version `1798023557-d792`). The artifact stores its state in its own origin, so the app cannot read it.

1. Open the artifact and make any small change, so that it saves in its latest format.
2. Open the browser console, choose the artifact's frame as its context, and run `copy(localStorage.getItem('rhythm-dictionary-2'))`.
3. Paste the result in a file that ends in `.json`, and choose it with **Import**.

Import replaces the groove on screen, which Undo brings back. Own rhythms and saved grooves are added to the ones already there.

## Licence

The code is under the PolyForm Noncommercial License 1.0.0, in `LICENSE`: it may be used, changed and shared for any noncommercial purpose.

Required Notice: Copyright Martin Tricaud
