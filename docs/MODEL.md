# The model

## A rhythm

A rhythm means a length in beats and, for each of its voices, a set of hits. `measure()` computes that meaning. A hit has a start, a length and a velocity.

```
Rhythm = line(hits, len)          one voice
       | seq(Rhythm...)           one after the other
       | par(role: Rhythm...)     at the same time
       | ref(id)                  an entry of the dictionary
       | mix(terms)               a formula: + - ×
       | turn(Rhythm, shift, speed)
       | fit(Rhythm, len)         looped or cut to a length
```

`line`, `seq` and `par` are the primitive, `:+:` and `:=:` of Euterpea (Hudak), and `cat` and `stack` in Strudel. The others are operators on them.

- **`seq`** adds lengths. The same role in two parts is the same voice.
- **`par`** lasts as long as its longest part. A shorter part loops, and restarts with the longest.
- **`fit`** cuts at its edge, and the edge is the restart. This is hard sync on a synthesizer: a loop of three 8ths fitted to eight is 3-3-2, the tresillo.

A **role** names a voice ("low", "high", "left"). It is never a drum. The only voice of a line has the role `''`.

### Formulas

Terms apply from left to right. The first gives the length, and the others are looped to it.

| Operator | On hits | On voices |
|---|---|---|
| `+` | The louder of the two, when start and length agree | Union of the roles |
| `×` | Each hit is replaced by the whole other rhythm, squeezed into its length | Pairs the roles |
| `−` | Softens the hits that start together, by a percentage | Role by role; a line softens every voice |

With hits read as affine maps `t -> at + len·t`, `×` is a convolution over their composition, in the semiring (max, ·). So it is associative, distributes over `+`, and its neutral is one hit that lasts the whole cycle. It is not commutative. `−` is outside this algebra. `tests/core.test.ts` checks these laws on samples.

`project()` keeps one hit per start, the loudest. It loses lengths, so it comes after every operator.

## A groove

A groove is itself a rhythm: a `par` of tracks, each a `seq` of regions. `toRhythm()` gives that reading. The app stores a normal form of it that is easier to edit.

```
Groove = { bpm, swing, tracks }
Track  = { len, lanes: role -> { drum, level, mute, solo }, regions }
Region = { at, len, terms, loop?, shift, speed, lane?, feel: role -> { drag, swing } }
```

- A **track** is not a drum. Its **lanes** are the union of the voices of its regions, drawn stacked. A maqsoum has two voices, so its track has two lanes: no folder and no linked regions are needed.
- A **region** is a child of the `seq`, over all the lanes of its track. Gaps between regions are silence. Regions of one track never overlap; what overlaps goes on another track, or in the formula.
- A single voice placed on a track with several lanes sits on one of them (`lane`, the first by default).
- A track shorter than the groove loops, because the groove is a `par`. Its `len` can go past its last region, which leaves a silence at the end.

Timing is not part of the rhythm. `plan()` applies it last: swing (the voice's own, else the groove's) warps time inside each pair of notes, then drag shifts by milliseconds. Triplet rhythms do not swing. Hits that two lanes share on one drum sound once, at the louder level (`audible()`).

Invariant, tested: before timing, `plan()` has exactly the hits of `measure(toRhythm(groove))`.

An edited formula that means the same as a dictionary entry takes its name (`sameRhythm()`): same length, roles and starts, and as many levels of loudness.

## The machines

Notation: UML state machines, `event / effect`.

```
gesture    idle ──press──▶ pressed ──release / tap──▶ idle
                           pressed ──move beyond 3 px / drag──▶ dragging
                           dragging ──move / drag──▶ dragging
                           dragging ──release / commit──▶ idle
                           pressed, dragging ──cancel / revert──▶ idle

transport  stopped ──toggle(s)──▶ playing(s)
           playing(s) ──toggle(s), stop──▶ stopped
           playing(s) ──toggle(t)──▶ playing(t)
```

`gesture` keeps the groove as it was at the press. Every drag is computed from it, so a whole drag is one undo step, and Escape restores the groove exactly. Both machines are fields of the one `App` state, and are not saved.

Selection is not a machine: it is the id of a region or nothing, and an id that no longer exists selects nothing. The first tap on a region selects it, and only a selected region has steps to tap.
