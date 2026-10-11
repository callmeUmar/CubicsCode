# CubeCode – Stage 3 architecture (outcome of the spike, Step 0.1)

Date: 2026-10-10. Status: proposal, waiting for the owner's decision. Nothing here is
built yet. No production code was changed to write it.

This document answers items A to K of Step 0.1 in `docs/stage-3-plan.md`. A one-page
summary is in that file.

## How to read the numbers

Every number in this document is one of three kinds, and each is marked:

- **measured**: produced by a scratch experiment during the spike. The experiments are
  throwaway TypeScript files kept outside the repository (section "Experiments" at the
  end lists them). Timings are from this machine (Apple M2, Node 25.1) and are single
  runs, so read them as "about".
- **quoted**: copied from a named source (WCA Regulations, a licence file, Wikipedia).
- **estimate**: worked out from measured numbers but not itself measured. Each one says
  so and says which step will measure it.

Nothing is stated from memory as a fact. Where I had a remembered value, it is listed
in the report's provenance as a check on a computed one.

Words used below: a **piece** is one physical block of a puzzle (a corner, an edge, a
centre). A **sticker** is one coloured square. A **layer** is one slab of the puzzle
that can turn. An **orbit** is a set of pieces that can swap places with each other
(corners only ever go to corner places, and so on).

---

## A. The puzzle model

### A.1 Proposal in one paragraph

Every piece is a solid object, and the only thing that ever happens to it is that it
gets rotated along with a layer. So the complete state of a piece is one thing: **the
rotation that carries it from its home to where it is now**. I call that the piece's
**pose**. A pose says both where the piece is and which way it is turned. A puzzle's
state is one pose per piece. A move is a lookup table "pose before → pose after". This
is the "pieces in orbits, position plus orientation" model of the plan, written so
that position and orientation are one number, and so that it can be generated from a
description of the puzzle.

### A.2 What a description contains

A puzzle is described by data:

- the solid: its faces and their colours;
- the turning axes, and for each axis the angle of one turn (90° on a cube face, 180°
  on the long sides of a cuboid, 120° on a Pyraminx corner);
- the cut depths on each axis (where the layers are);
- the notation (names of the moves);
- how the pieces look (normally: coloured stickers; for a shape mod: their shapes).

From that, a generator works out everything else: the whole-puzzle rotations (by
combining the turn rotations until nothing new appears), the pieces, the orbits, the
poses, the move tables, and a table that turns a state into sticker colours.

**measured.** I built this generator for cubes of any size as a prototype. For a cube
all the arithmetic is whole numbers (a cube rotation only swaps and negates
coordinates), so there is no rounding anywhere. What it found:

| Size | Pieces | Stickers | Orbits (pieces × orientations each) |
|---|---|---|---|
| 2x2 | 8 | 24 | 8×3 |
| 3x3 | 26 | 54 | 8×3, 12×2, 6×4 |
| 4x4 | 56 | 96 | 8×3, 24×1, 24×1 |
| 5x5 | 98 | 150 | 8×3, 24×1, 12×2, 24×1, 24×1, 6×4 |
| 6x6 | 152 | 216 | 8×3, 24×1 (two orbits), 24×1 (four orbits) |
| 7x7 | 218 | 294 | 8×3, 24×1 (two orbits), 12×2, 24×1 (six orbits), 6×4 |

The generator found 24 whole-cube rotations. In every orbit, pieces × orientations is
24: every piece of a cube has exactly 24 poses. That is the model's central fact, and
it is why one small number per piece is enough.

The "6×4" orbit is the six face centres of an odd cube, each with four orientations.
On a normal cube you cannot see a centre's orientation. The model tracks it anyway
(see A.5).

Checks on the prototype, all **measured**:

- For the 3x3, the generated sticker layout equals `src/engine/layout.ts`, and all 18
  generated move tables equal today's `MOVE_TABLES` exactly (18 of 18).
- For the 3x3, the piece model shown as stickers equals today's engine on 300 seeded
  random sequences of 1 to 40 face turns (300 of 300).
- For 2x2 to 7x7, every one of the 3N single-layer quarter turns returns to the
  identical state after exactly 4 repeats and not after 1, 2 or 3, and is undone by
  its inverse.
- For 2x2 to 7x7, the piece model and a plain sticker model agree on 50 random
  60-turn sequences each.
- Building the 7x7 from its description took 1.1 ms.

### A.3 Compared with a pure sticker-permutation model

A sticker model stores the colour (or identity) of every sticker and treats a move as
a shuffle of stickers. It is what the 3x3 engine does today.

| Question | Sticker model | Pose model (proposed) |
|---|---|---|
| Does it exist already? | Yes, for the 3x3 | No |
| Simple to explain? | Yes | Slightly less |
| Tracks centre orientation? | **No.** A one-sticker piece turned in place is the same sticker in the same place. | Yes |
| Knows which piece is where? | Only by decoding colours; impossible when pieces look alike | Yes, directly |
| Can draw a shape mod? | No: it has no pieces to give shapes to | Yes: put each piece's shape in its pose |
| Speed, 7x7 (**measured**) | 5.4 million moves a second | 7.2 million moves a second |
| Good for goal pictures and masks? | Yes: that is exactly what a picture is | Through a derived sticker view |

The first "No" is decisive. **measured:** on the 3x3 with face turns, the sticker
model has 43,252,003,274,489,856,000 states and the pose model has
88,580,102,706,155,225,088,000. The ratio is exactly 2,048: the centre orientations a
sticker model cannot see. On even cubes the two counts are equal (no single-sticker
piece sits on a turning axis), and on 5x5 and 7x7 the ratio is again 2,048.

So the proposal is: **the pose model is the state; the sticker array is a view of
it.** The view is what goals, masks, pictures and the flat net use. For the 3x3 the
view is today's 54-sticker array in today's numbering, which is what makes the
migration safe (section D).

### A.4 Pieces that look identical

The four centre pieces of one colour on a 4x4 face look the same. The model handles
this in two places:

- **The state never treats them as the same.** Each piece has its own pose. This is
  the "identical state" of the plan, and it is what the puzzle suite's "returns to the
  identical state" tests compare.
- **Goals compare the view.** A goal is a picture plus a mask, as today. Two states
  that differ only by swapping look-alike pieces give the same picture, so they match
  the same goals with no special code.
- **Reachability of a picture** ("can this picture be reached?") is the one place
  that needs care. It is handled by the invariants, with one extra rule for
  look-alikes (section B.4).

### A.5 Orientation you cannot see

Because a pose is a full rotation, a face centre has 4 poses in its place, even though
all 4 look the same on a normal cube. Nothing in the engine has to change for a
Supercube or a picture cube: they are the same state with a different view (stickers
that show which way the centre is turned). The same holds for the many shape mods
where a centre's orientation shows in its shape.

### A.6 Shape mods

A shape mod (Mirror cube, Fisher cube, Mastermorphix, Ghost cube) is the same state
and the same moves as its base puzzle. What changes is the description's "how the
pieces look" part: a shape per piece instead of flat stickers, and a different idea of
which pieces look alike. The renderer places each piece's shape using its pose. No
engine change (this is the Wave 5 gate).

### A.7 Puzzles without fixed centres, and the solved rule

On a 2x2 or a 4x4 nothing stays still, and on a 5x5 the middle slices can turn, so
"solved" cannot mean "every piece at home".

**Proposed solved rule, one for every puzzle: the puzzle is solved when its picture
equals the solved picture after some whole-puzzle rotation.** For a cube that is "each
face is one colour".

- On the 3x3 track nothing changes. With face turns only, the centres never move, so
  "solved up to rotation" and today's exact comparison are the same thing.
- **Goals with a mask** on the new tracks are judged the same way by default: the
  state matches if some whole-puzzle rotation of it agrees with the goal picture on
  the masked stickers. This fits R7 (turning the whole puzzle never counts). A problem
  can ask for a fixed orientation instead, for the rare problem that says "with yellow
  on top".
- **Solvers and searches use a fixed reference piece** instead, because it makes the
  space 24 times smaller. For even cubes the far corner (down-back-left) is held
  still, which means only layers that miss it are turned. For odd cubes the centres
  are held still. **measured:** the 2x2 has 88,179,840 states if all six faces turn
  and exactly 3,674,160 with the far corner held, and 88,179,840 / 24 = 3,674,160.
  I also checked that turning both layers of an axis together is exactly a whole-cube
  rotation, so holding the corner loses nothing.

### A.8 Room for the misfits (R5)

The session, the validator and the UI will talk to a small **puzzle contract**, not to
the pose model directly: a solved state, "apply this move", "is it solved", "the
picture of this state", "parse and print moves", "count moves", and an optional "which
moves are legal now". The pose model is one implementation of that contract, used by
everything in Waves 1 to 5. The misfits get their own implementation when their wave
comes:

- **Rubik's Clock**: dials that add up modulo 12. Its own tiny model.
- **Square-1**: legal moves depend on the shape. Its own model, using "which moves
  are legal now".
- **Bandaged puzzles**: the pose model plus a list of glued pairs; a move is legal
  only if no glued pair straddles the cut. A small extension, added in Wave 6.
- **Jumbling puzzles**: their ordinary (non-jumbling) moves fit the pose model. The
  jumbling moves take pieces to places outside the 24 poses and do not fit. Wave 6
  decision.
- **Gear cube**: one turn drags other parts by a gear ratio. It can be written as
  explicit move tables on the pose model, but its moves cannot be generated from cut
  planes, and "the order of a move is 360° divided by the turn angle" (R10) is not
  true for it. Wave 6 decision.

Nothing is built for these now. The contract is the room.

### A.9 Move metric and merging

The plan asks for a metric that is fair to drag input: what one gesture does counts
as one move. On a big cube there are two kinds of gesture:

- a drag turns **one layer**, outer or inner;
- a notation button or typed move can turn an **outer block** of layers (WCA's `Rw`,
  `3Rw`).

WCA's own metric (quoted in G.1) counts an outer block as 1 but has no single inner
slice at all, so a dragged inner slice would cost 2. A "count every layer" metric
would charge `Rw` as 2. Neither is fair to both gestures.

**Proposal for all cube and cuboid tracks: the block turn metric. One move is one
block of neighbouring layers on one axis, turned together by any amount. Turning every
layer of an axis is a whole-puzzle rotation and counts 0.**

- On the 2x2, and on the 3x3 with face turns, this is exactly today's half-turn
  metric. The 3x3 track is unchanged.
- **Merging**, as on the 3x3: consecutive turns of the same block (same axis, same
  layers) count as one move and are shown merged (`Rw Rw` is `Rw2`). Turns of
  different blocks do not merge, even on the same axis.
- A solver's "optimal" label will always mean optimal in the track's own metric.

Other families get their metric when their wave comes (Pyraminx: one corner or tip
turn is one move; Megaminx: one face turn is one move). The metric is a field of the
puzzle registry (section I).

The alternative is WCA's outer block metric with an inner slice counted as 2. It
matches competition practice but breaks "one gesture, one move". This is question K2.

---

## B. Group toolkit

A "group toolkit" answers questions about all the states a puzzle can reach, using
only the move tables. I prototyped one (the Schreier–Sims method, plus invariants) and
ran it on 2x2 to 7x7 and on generator sets for later-wave puzzles.

### B.1 Exact state counts

**measured.** "Identical states" counts every piece and every orientation, with the
reference piece held still. "Pictures" counts what you can actually see, up to
whole-cube rotation: the number usually quoted for a puzzle.

| Size | Identical states (reference held) | Pictures | Time to compute |
|---|---|---|---|
| 2x2 | 3,674,160 | 3,674,160 | under 0.01 s |
| 3x3 | 88,580,102,706,155,225,088,000 | 43,252,003,274,489,856,000 | 0.01 s |
| 4x4 | about 7.072 × 10^53 | 7,401,196,841,564,901,869,874,093,974,498,574,336,000,000,000 | 0.03 s |
| 5x5 | about 5.289 × 10^93 | about 2.829 × 10^74 | 0.17 s |
| 6x6 | about 1.310 × 10^148 | about 1.572 × 10^116 | 0.67 s |
| 7x7 | about 3.039 × 10^211 | about 1.950 × 10^160 | 1.45 s |

All of these are exact whole numbers in the experiment output; the long ones are
shortened here. Three independent checks, all **measured**:

1. **Two computations agree.** The chain method gives a count that can only be too
   small. The invariants (B.3) give a count that can only be too large. They are equal
   for every size, so both are exact.
2. **Exhaustive search of the 2x2.** A plain search of every position found exactly
   3,674,160, the same as the toolkit.
3. **Published values.** The picture counts for 4x4, 5x5, 6x6 and 7x7 equal, digit
   for digit (46, 75, 117 and 161 digits), the full numbers printed on the English
   Wikipedia pages "Rubik's Revenge", "Professor's Cube", "V-Cube 6" and "V-Cube 7",
   and the formulas printed there. 3x3 equals the number on "Rubik's Cube".

With all six faces of an even cube turning (no piece held), each count is exactly 24
times larger, and the picture count divided by 24 gives the same number again.

**How identical pieces and rotations are counted.** The toolkit counts identical
states. To get pictures it divides by the number of reachable rearrangements that
leave the solved picture unchanged: swaps of look-alike centres and invisible centre
twists. That number is itself computed, not assumed. **measured:** 2,048 on the 3x3
(centre twists), 95,551,488 on the 4x4 (half of 24^6, because of a parity link),
about 1.87 × 10^19 on the 5x5. Whole-puzzle rotations are removed by holding the
reference piece.

### B.2 Cost on the 7x7 and on the largest later puzzles

**measured**, single runs:

| Puzzle | Pieces | Chain build time |
|---|---|---|
| 7x7, reference held (18 generators) | 218 | 1.45 s |
| 7x7, every layer (21 generators) | 218 | 2.54 s |
| 7x7, done on 294 stickers instead of poses | 218 | 5.14 s |
| Megaminx | 62 | 0.26 s |
| Pyraminx Crystal | 50 | 0.13 s |
| Master Pyraminx, Skewb, Dino, Pyraminx, Helicopter, Curvy Copter | 12 to 50 | under 0.02 s each |
| Gigaminx | 242 | 24.4 s |
| Teraminx (not in the plan; a stress test) | 542 | 482 s |

The later-wave rows use move definitions exported from cubing.js's puzzle generator in
the scratch folder (section C), run through my own chain code. They are a measurement
of cost, not definitions I propose to use. The Gigaminx is the largest puzzle in
section 4 that I can identify; its 24 s uses cubing.js's layout of 420 points, and our
own layout would have 360.

Conclusion: the toolkit is cheap enough for tests and scripts on every puzzle in the
plan (the Gigaminx belongs in `test:slow`). It is **not** something to run in the
browser on page load, and it does not need to be (B.5).

### B.3 Invariants computed from the generators

An invariant is a quantity no move can change, such as "the corner twists add up to a
multiple of 3". Stage 2 typed the 3x3's three invariants in by hand and tested them.
The toolkit computes them:

- For every orbit it records two numbers for each move: whether the move is an odd or
  even shuffle of that orbit's places, and how much total twist it adds.
- The combinations of those numbers that the moves can produce are the reachable
  "invariant classes". A rearrangement of the pieces is reachable exactly when its own
  numbers fall in a reachable class.

**measured**, reference held:

| Size | Reachable classes | Out of all classes |
|---|---|---|
| 2x2 | 2 | 18 |
| 3x3 | 4,096 | 98,304 |
| 4x4 | 4 | 72 |
| 5x5 | 8,192 | 786,432 |
| 6x6 | 8 | 1,152 |
| 7x7 | 16,384 | 25,165,824 |

For the 3x3 the share is 1 in 24: the "1 in 12" of Stage 2, times one more rule
about centre twists that a sticker model cannot see.

**The completeness check.** "Invariants are complete" means: everything that passes
them really is reachable. The check is the equality in B.1: the count allowed by the
invariants equals the count found by the chain. It passed for every size with the
reference held.

It also **fails when it should.** If the middle layers of an odd cube are allowed to
turn, the six centres move around, but only as a rigid set. Treating them as a freely
shuffled orbit over-counts, and the check reports it: the invariant count is exactly
30 times the chain count on the 3x3, 5x5 and 7x7. That is the reason for holding a
reference piece, and it shows the check is not a formality.

### B.4 Reachability checker, including look-alike pieces

- **A full assignment of pieces** is reachable when its invariant numbers are in a
  reachable class. **measured:** on 1,000 random rearrangements each of the 2x2, 3x3,
  4x4, 5x5 and 7x7, this test and membership in the chain agreed 1,000 times out of
  1,000, and the share found reachable matched the table above (for example 34 of
  1,000 on the 3x3 against an expected 41.7).
- **A picture** with look-alike pieces is reachable when *some* way of assigning the
  look-alikes is reachable. The toolkit computes which invariant classes can be fixed
  by swapping look-alikes or by invisible twists, and allows those. This is what the
  "possible" problem kind needs on a 4x4, where, for example, a single swapped pair of
  edges is reachable because two look-alike centres can absorb the parity.

Cost, **measured** on the 7x7: 0.022 ms by invariants, 0.094 ms by the chain.

### B.5 Uniform random states

Draw every orbit's pieces in a random order and random orientation, draw one of the
reachable invariant classes at random, and repair each wrong invariant with one swap
or one twist. Every reachable state is equally likely.

**measured:** 1,000 states made this way for each of 2x2, 3x3, 4x4, 5x5 and 7x7 were
all confirmed reachable by the chain (5,000 of 5,000). Time per state: 0.003 ms on the
2x2, 0.036 ms on the 7x7.

This needs only the small invariant tables, so **the browser never runs
Schreier–Sims**. The chain's job is to prove, in tests, that the invariant tables are
complete.

### B.6 Generic fallback solver

The chain can "solve" any state, but its answers are useless. **measured:** the
average length of the chain's own solution is about 100,000 moves on the 3x3 and about
2.7 billion on the 7x7.

A different generic method works. For any orbit whose pieces have one pose per place:

1. Search short commutators (do A, do B, undo A, undo B) for ones that move exactly
   three pieces and nothing else.
2. Extend them with set-up moves until every three-piece cycle of the orbit is known.
3. Solve the orbit three pieces at a time, always taking the cycle that fixes the most
   pieces per turn.

Every macro is found by the search; none is typed in. **measured** on 20 uniformly
random states per size, wings and movable centres only, counted in single-layer turns:

| Size | Macro search | Cycles found | Solution, min / median / max | Verified | Solve time, median |
|---|---|---|---|---|---|
| 4x4 | 0.11 s | 8,096 of 8,096 | 139 / 155 / 179 | 20 of 20 | 9 ms |
| 5x5 | 0.24 s | 12,144 of 12,144 | 204 / 217 / 239 | 20 of 20 | 10 ms |
| 6x6 | 0.46 s | 24,288 of 24,288 | 412 / 436 / 456 | 20 of 20 | 23 ms |
| 7x7 | 0.97 s | 32,384 of 32,384 | 519 / 569 / 596 | 20 of 20 | 28 ms |

"Verified" means the solution was applied to the starting state from scratch and
every wing and centre then showed its solved colour. Corners (and middle edges on odd
cubes) are not in these numbers; they are solved first by the 2x2 or 3x3 solver
(section F).

The longest single solve was 155 ms (the first call, before the code is warmed up).

### B.7 Recommendation for B

Build the toolkit in Step 1.3 as engine code with no UI: chain, counts, invariants
with the completeness check, look-alike rule, random states. Use the chain in tests
and scripts only. Use the invariant tables at runtime. Use the three-cycle method as
the generic fallback solver, labelled "reference".

---

## C. cubing.js

Everything here is from a scratch install in a folder outside the repository. It is
not in `package.json`.

### C.1 What it offers

Version 0.65.1, published 2026-10-09. Its modules, as listed by the package itself:

- **`cubing/puzzle-geometry`**: generates a puzzle from a base solid and cut depths.
  It lists 72 named puzzles: cubes 2x2x2 to 13x13x13 (and 20, 30, 40), Skewb, Master
  Skewb, Dino, Helicopter, Curvy Copter, Pyramorphix, Mastermorphix, Pyraminx, Master
  Pyraminx, Megaminx, Gigaminx, Teraminx, Pyraminx Crystal, FTO and others. The list has no
  cuboids. It includes its own Schreier–Sims.
- **`cubing/kpuzzle`**: its state model. Orbits with a number of pieces and a number
  of orientations; a move is a permutation plus an orientation change per orbit. This
  is the same idea as section A, without the "pose" formulation.
- **`cubing/alg`**: parsing and printing of move sequences, including wide moves
  (`3Rw`) and numbered inner slices (`2R`, `2-3Rw`).
- **`cubing/puzzles`**: ready definitions for 3x3x3, 2x2x2, 4x4x4 to 7x7x7, Clock,
  Megaminx, Pyraminx, Skewb, Square-1, FTO, Gigaminx, Kilominx, Redi cube and a few
  more.
- **`cubing/scramble`**: scrambles per event. Its own table says: random state for
  2x2, 3x3, 4x4, Clock, Pyraminx, Skewb, Square-1; random moves for 5x5, 6x6, 7x7 and
  Megaminx. **measured** in Node: a 4x4 random-state scramble took 1.4 s and was 46
  moves; 5x5, 6x6 and 7x7 scrambles were 60, 80 and 100 moves.
- **`cubing/search`**: solvers for 2x2, 3x3 (ignoring centres), Megaminx, Pyraminx and
  Skewb. No public solver for arbitrary 4x4 to 7x7 states.
- **`cubing/twisty`**: a 3D and 2D player (`<twisty-player>`), built on its own copy
  of three.js (it depends on three 0.170; we use 0.186).

### C.2 Licence

The package's `package.json` says, for version 0.65.1:

> "license": "MPL-2.0 OR GPL-3.0-or-later"

The npm package contains no licence file. The repository has `LICENSE-MPL.md`, which
begins "Mozilla Public License Version 2.0", and `LICENSE-GPL.md`, which begins "GNU
GENERAL PUBLIC LICENSE Version 3, 29 June 2007". The README says:

> This project is licensed under the Mozilla Public License. This means that
> `cubing.js` is **free to use** in any public or private project. […] However, if you
> modify the source code of `cubing.js` to fit your needs then you **must publish your
> modifications to the `cubing.js` source code** (e.g. publish a fork put it on
> GitHub).

and, under "Fine Print":

> All original code in this project is dual-licensed as both GPL and MPL, but the
> codebase contains additional vendored code under the Apache, MIT, and Ubuntu Font
> licenses.

The clauses of `LICENSE-MPL.md` that matter for shipping it inside our bundle:

> **3.2. Distribution of Executable Form** If You distribute Covered Software in
> Executable Form then: (a) such Covered Software must also be made available in
> Source Code Form, as described in Section 3.1, and You must inform recipients of the
> Executable Form how they can obtain a copy of such Source Code Form by reasonable
> means in a timely manner […]

> **3.3. Distribution of a Larger Work** You may create and distribute a Larger Work
> under terms of Your choice, provided that You also comply with the requirements of
> this License for the Covered Software.

I am not a lawyer; the summaries in C.5 are my reading, not legal advice.

### C.3 Bundle cost

**measured** with a scratch build (esbuild, minified, code splitting on). "First load"
is the entry file plus everything it imports directly. "With lazy chunks" adds what it
would fetch later.

| What is imported | First load | Gzipped | With lazy chunks |
|---|---|---|---|
| `cubing/alg` | 20.8 kB | 6.0 kB | 20.8 kB |
| `cubing/kpuzzle` | 29.7 kB | 8.1 kB | 29.7 kB |
| `cubing/puzzles` (one 4x4 definition used) | 64.6 kB | 16.7 kB | 362.7 kB |
| `cubing/puzzle-geometry` | 90.8 kB | 28.4 kB | 90.8 kB |
| `cubing/scramble` | 79.9 kB | 23.1 kB | 1,214.9 kB |
| `cubing/twisty` | 185.5 kB | 50.8 kB | 993.0 kB |

The smallest module is larger than the whole 15 kB first-load allowance of R9, so
nothing from cubing.js could be in our first load. It could only ever be loaded
lazily.

### C.4 Maintenance

**measured** from npm and the GitHub API on 2026-10-10: 313 published versions since
September 2018; 17 releases so far in 2026, the latest (0.65.1) on 2026-10-09; last
commit to the repository on 2026-10-09; 366 stars, 65 forks, 191 open issues; not
archived. It is actively maintained; the five most recent commits are all by one
author. It is still below version 1.0, the README calls it "still under development", and many of its functions are
named `experimental…`, so its interfaces can change between releases. It requires
Node 22.3 or newer (we run 25.1).

### C.5 The four options

| Option | Licence consequence (my reading) | Bundle consequence | Other |
|---|---|---|---|
| **1. Runtime dependency** | We may ship it. We must say that it is MPL-licensed and where its source is, and publish any changes we make to its files. Our own files stay ours. | Nothing in first load; 20 kB to 1.2 MB of lazy chunks depending on the module. `twisty` would bring a second copy of three.js. | Two models in one app (ours and theirs). Interfaces may change. |
| **2. Build-time generator, output committed** | Unclear to me. The committed files would be produced by MPL code; whether generated definitions count as "Covered Software" is a legal question I cannot settle. | Zero code. The definitions are data (the 17 I exported are 293 kB of JSON). | Our puzzle definitions would not come from our own descriptions, which works against R2 and R5. |
| **3. Dev-only test oracle** | Nothing is distributed, so no distribution duties. | Zero. | Needs your approval (R12). Pin an exact version. |
| **4. Not used** | None. | Zero. | Fewer independent checks in Waves 3 and 4. |

### C.6 Recommendation: option 3, dev-only test oracle

Reasons:

- We do not need its renderer (we have one) or its state model (ours tracks what its
  model tracks, generated from our own descriptions).
- The one thing it has that we cannot easily match is a strong 4x4 random-state
  scrambler. But it has no solver for 5x5 to 7x7, so we need our own big-cube solver
  either way.
- R10 asks for an independent implementation to test against "wherever one exists".
  For everything except the 3x3, cubing.js is the only one I know of.

What the oracle would be used for, in tests only:

- **Move definitions**: for each WCA puzzle, random move sequences applied in both
  must agree. Two models number their pieces differently, so the test compares things
  that do not depend on numbering (for example, how many repeats of a random sequence
  return to the start, and whether one sequence undoes another).
- **Counts**: its Schreier–Sims as a second opinion. **measured already:** its
  definitions of the 3x3 and the 7x7, run through my chain code, give exactly the same
  identical-state counts as my own definitions (for the 7x7, a 213-digit number).
- **Scrambles** (R10): apply its scramble in our engine, solve with our solver, apply
  our solution in its engine, and check that its engine says "solved".
- **Notation**: its parser as a reference for the round-trip tests.

If you say no, option 4 still works for Wave 1: the old 3x3 engine, cubejs, the
published counts and the quoted WCA text cover it. The cost of "no" comes in Waves 3
and 4.

---

## D. Migration of the 3x3 track

### D.1 What exists

`src/engine` is a sticker engine: a state is 54 colours, and a move is a table from
`moves.ts`. About 62 files import it. `src/cube3x3` (pieces, invariants, the cubejs
bridge) is used by about 40 files outside itself. There are 26 test files and 588
tests.

### D.2 The facade

The 3x3's public interface does not change at all. Only the place the 18 move tables
come from changes:

- Today `moves.ts` derives them from `layout.ts`.
- After Step 1.2 `moves.ts` asks the core for "the 3x3, as stickers, in the standard
  numbering" and exposes the same `MOVE_TABLES`.

**measured:** the tables the prototype generates for N = 3 are identical to today's,
all 18. So everything built on them (notation, masks, search, constraints, predict,
the six kinds, the validator, Mix, the session engine, the UI) gets bit-for-bit the
same tables and needs no edit. No file under `src/problems` changes.

`src/cube3x3` stays where it is and as it is. It is the "clearly 3x3-specific module"
Stage 2 asked for, and the cubejs bridge depends on its conventions. Step 1.3 tests
the new toolkit against it instead of replacing it.

### D.3 The old engine as an oracle

Step 1.2 copies today's table derivation (the relevant parts of `layout.ts` and
`moves.ts`, frozen) to a folder that the app never imports, for example
`tests/oracle/engine3x3/`. Differential tests then compare old and new on all 18 moves
and on seeded random sequences. The Wave 1 gate decides whether to delete it.

### D.4 Two paths, on purpose

After Step 1.2 there are two ways a problem reaches the engine:

- **3x3 problems**: exactly today's code, on today's 54-colour state.
- **Problems on other puzzles**: the generic path, on the puzzle contract of A.8.

This is duplication, and it is deliberate: it is what keeps the frozen track frozen.
Moving the 3x3 problems onto the generic path as well would touch every kind and every
test for no visible gain. I suggest reviewing that at the Wave 1 gate, not before.

### D.5 Session engine, storage, validator

- The session engine (`PlaySetup`, moves, undo, replay) is written for the 3x3's state
  and move types. In Step 1.7 it gains a generic variant for the puzzle contract; the
  3x3 instance keeps its behaviour and its tests.
- Progress is stored per problem id, so new problems need nothing new. Mix stats are
  per difficulty today; per-puzzle stats go under a new storage key so that existing
  Mix data is untouched.
- The validator keeps its 3x3 rules as they are and gains a generic branch (Step 1.6).

---

## E. Rendering and input

### E.1 One renderer for many shapes

The renderer takes, from the puzzle: one shape per piece (a body and its coloured
faces), the rotation for each pose, and the current state. It draws each piece at its
pose. It knows nothing about cubes. Shapes come from the description: boxes and
squares for cubes and cuboids, cut polyhedra for other solids, hand-made shapes for
curved puzzles.

### E.2 Instanced meshes

Today's scene makes one object per cubie and one per sticker: 80 on the 3x3. The same
approach on a 7x7 is 512 objects. With instancing, all bodies are one draw call and
all stickers another.

**measured** in headless Chrome using the real GPU (the browser reported "ANGLE Metal
Renderer: Apple M2"), 900×700 canvas, 240 frames, a layer turning the whole time and
the camera orbiting:

| Scene | Objects | Draw calls | Work per frame, median | Longest | Frame rate |
|---|---|---|---|---|---|
| 3x3, one object per piece (today's way) | 80 | 80 | 0.4 ms | 1.7 ms | 59.9 fps |
| 7x7, one object per piece | 512 | 512 | 2.2 ms | 3.7 ms | 59.9 fps |
| 3x3, instanced | 2 | 2 | 0.3 ms | 1.3 ms | 59.9 fps |
| 7x7, instanced | 2 | 2 | 0.3 ms | 0.6 ms | 59.9 fps |

No frame gap was longer than 16.8 ms in any run. Instancing cuts the 7x7's per-frame
work about sevenfold. Honest limits of this measurement: it is a desktop GPU, with a
scripted turn and no pointer handling. Chrome's 4x CPU throttle gave numbers no higher
than the unthrottled ones, because the work per frame is too short for the throttle to
bite; I do not treat those as evidence. Step 1.5 measures the real renderer with real
dragging, as the plan says.

During a turn, only the pieces in the turning layer get new positions each frame (at
most 49 of the 7x7's 218).

### E.3 Drag-to-turn derived from the geometry

No per-puzzle input code:

1. Pointer down. Cast a ray and find where it hits the solid (for a cube, one of six
   flat faces: plain arithmetic, no mesh search). That gives the sticker and its piece.
2. If it hits nothing, the drag moves the camera, as today.
3. Otherwise list the layers that contain that piece, leaving out the one whose axis
   points straight out of the touched face. On a cube that leaves two.
4. After the pointer has moved a few pixels, pick the layer whose turning direction,
   projected on the screen, best matches the drag. The layer then follows the pointer.
5. On release, snap to the nearest whole turn. No turn means no move. Otherwise it is
   one move in the track's metric: one gesture, one move.

Touch uses the same pointer events: one finger turns or orbits, two fingers always
orbit. All of this needs only the axes and cut depths that the description already
has, so it works for inner slices and for other solids.

### E.4 Lazy loading per puzzle

The registry (section I) holds only names and small facts. Each family's generator,
notation, shapes, solver and tables are separate chunks fetched when a puzzle of that
family is opened. three.js is already a lazy chunk and stays shared.

### E.5 The sandbox

`/sandbox?puzzle=4x4`, dev only, removed from production builds the same way as the
Stage 2 samples page and review mode (`import.meta.env.DEV`), and checked the same way
(search the production bundle for its strings).

### E.6 The 3x3 pages

Step 1.5 says the 3x3 problem pages must look and behave as before. The safest way to
guarantee that is to leave them on today's `CubeScene` during Wave 1 and use the new
renderer for the new puzzles and the sandbox. Whether the 3x3 pages get drag-to-turn
is question K6.

---

## F. Solvers

Labels are the four of R8.

| Puzzle | Method | Label | Size and cost | Where it runs |
|---|---|---|---|---|
| 2x2 | Complete distance table | **optimal** (after the Step 1.4 checks) | 3,674,160 entries (**measured**): 3.67 MB at a byte each, 1.84 MB at four bits. Build: 7.5 s in the prototype (**measured**, unoptimised). Solve: 0.02 ms (**measured**). | Table built in a worker on first use |
| 3x3 | cubejs, unchanged | **near-optimal** | As today | Worker, as today |
| 4x4 to 7x7 | Corners by the 2x2 table (even sizes) or corners and middle edges by cubejs (odd sizes), then the three-cycle method of B.6 | **reference** | Macro search 0.1 to 1.0 s; solutions about 155, 217, 436 and 569 turns plus the first stage (**measured**, medians) | Worker |
| Any puzzle, short problems | Shortest-solution search (today's `findShortestSolution`, made generic) | **optimal** up to its depth limit | See below | Scripts and validation; worker if used in the page |

**2x2 details, measured.** An exhaustive search of all 3,674,160 positions:

- half-turn metric, positions by distance 0 to 11: 1, 9, 54, 321, 1847, 9992, 50136,
  227536, 870072, 1887748, 623800, 2644. Farthest: 11 moves.
- quarter-turn metric, distance 0 to 14: 1, 6, 27, 120, 534, 2256, 8969, 33058,
  114149, 360508, 930588, 1350852, 782536, 90280, 276. Farthest: 14 moves.

Two separate searches (one with a hash set, one with a compact table) gave the same
lists, and both lists equal the table on the English Wikipedia page "Pocket Cube",
which cites Jaap's Puzzle Page. On 1,000 random positions, walking down the table gave
a solution of exactly the table's distance every time.

The 7.5 s build is too slow for a page and is why it must be a worker. I expect a
tighter implementation to be several times faster; that is an **estimate**, and Step
1.4 measures it.

**Big cubes.** A true reduction solver (build centres, pair edges, then solve as a
3x3) would give shorter solutions and could be labelled "best known". It is much more
code and has size-specific special cases. The three-cycle method is one generic
algorithm, already working in the prototype on all four sizes, and it will also serve
later puzzles. I propose shipping it in Wave 1 under the honest label "reference", and
treating a reduction solver as a possible later improvement. This is question K7.

**Generic search depth.** **measured** move speeds on poses: 16.6 million moves a
second on the 4x4, 7.2 million on the 7x7 (the 3x3 engine today: 5.9 million). In the
block turn metric the 4x4 has 81 moves and the 7x7 has 243. **Estimate** from those
figures: a plain search reaches depth 4 on the 4x4 in about 2 s and depth 3 on the 7x7
in about 2 s; each further level costs about 80 or 240 times more. Searching from both
ends would roughly double the reachable depth. Step 1.4 sets the real limits from real
timings, as the plan says. Vitest runs these searches about 4 times slower than a
script, as in Stage 2.

**Later waves, for orientation only.** With cubing.js's definitions and my chain code,
the identical-state counts including whole-puzzle rotations came out as 906,992,640
for the Pyraminx, 1,209,323,520 for the Skewb and 239,500,800 for the Dino
(**measured**). These are small enough for complete tables. The real numbers will be
recomputed from our own descriptions in Wave 3.

---

## G. Notation, colours and scrambles

### G.1 Notation for cubes: the WCA text

Quoted from the WCA Regulations, "Version: April 1, 2026", Article 12 (fetched from
the `official` branch of github.com/thewca/wca-regulations):

> 12a1) Face Moves (outer slice):
> 12a1a) Clockwise, 90 degrees: F (front face), B (back face), R (right face), L (left
> face), U (upper face), D (bottom face).
> 12a1b) Counter-clockwise, 90 degrees: F', B', R', L', U', D'.
> 12a1c) 180 degrees: F2, B2, R2, L2, U2, D2.
>
> 12a2) Outer Block Moves (outer slice with adjacent inner slices). For each of the
> moves defined below, n is the total number of slices to move, which must be in the
> range 1 < n < N (where N is the number of layers in the puzzle). n may also be
> omitted, for an implicit value of n = 2 slices. Outer Block Moves are:
> 12a2a) Clockwise, 90 degrees: nFw, nBw, nRw, nLw, nUw, nDw.
> 12a2b) Counter-clockwise, 90 degrees: nFw', nBw', nRw', nLw', nUw', nDw'.
> 12a2c) 180 degrees: nFw2, nBw2, nRw2, nLw2, nUw2, nDw2.
>
> 12a4) Rotations (entire puzzle):
> 12a4a) Clockwise, 90 degrees: x (same direction as R or L'), y (same direction as U
> or D'), z (same direction as F or B').
>
> 12a5) Outer Block Turn Metric (OBTM) is defined as:
> 12a5a) Each move of the categories Face Moves and Outer Block Moves is counted as 1
> move.
> 12a5b) Each move of the Rotations category is counted as 0 moves.

The same article defines Square-1 (12c), Megaminx (12d), Pyraminx (12e), Clock (12g)
and Skewb (12h); those are quoted when their waves come.

**The gap.** WCA notation has no way to write a single inner slice, which a drag can
produce. I propose one extension, documented in the README:

- `2R` is the second layer from the right, alone; `3R` the third; and so on.
- `2-3Rw` is the block of layers 2 to 3 from the right.

cubing.js uses the same spelling. **measured** in its engine: on its 4x4 and 5x5, `2R`
equals `Rw R'` and `2-3Rw` equals `3Rw R'`. So the extension matches an existing
convention and can be tested against the oracle.

**Canonical form** (for "parse, then print" tests): a block is named from the face it
is nearer to; the exact middle layer of an odd cube is named from R, U or F; `Rw` is
printed without the 2; whole-puzzle rotations `x y z` can be parsed, are applied, and
count 0. The 3x3 track keeps its face-turns-only input unchanged.

### G.2 One colour scheme

Today's 3x3: yellow up, white down, green front, blue back, orange right, red left.
That is the standard scheme turned upside down. I propose the same scheme for every
cube and cuboid.

The WCA text on orientation:

> 4d1) NxNxN Cubes and Megaminx are scrambled starting with the white face (if not
> possible, then the lightest face) on the top and the darkest adjacent green face (if
> not possible, then the darkest adjacent face) on the front.

Consequences:

- **In Mix**, a scramble is shown for the cube as we draw it (yellow up, green front).
  It is just as random; it simply is not the picture a competitor would have. If we
  ever want to show the official picture for an official sequence, the sequence is
  re-lettered by swapping U with D and R with L (and `Uw` with `Dw`, `Rw` with `Lw`).
  Stage 2 already has this re-lettering for the 3x3 (`relabelMoves` with `Z2_RELABEL`).
- **In the independent scramble checks**, the reference engine holds white on top. The
  test either re-letters the sequence as above before comparing pictures, or compares
  in a way that ignores colours (which piece is where). Either is exact.

### G.3 Which WCA events use which kind of scramble

Quoted from the WCA Regulations, version April 1, 2026:

> 4b3) Specification for a scramble program: An official scramble sequence must
> produce a random state from all states that require at least 2 moves to solve (equal
> probability for each state). The following additions/exceptions apply:
> 4b3b) 2x2x2 Cube: The (random) state must require at least 4 moves to solve.
> 4b3c) Skewb: The (random) state must require at least 7 moves to solve.
> 4b3d) Square-1: The (random) state must require at least 11 moves to solve. […]
> 4b3e) 5x5x5 Cube, 6x6x6 Cube, 7x7x7 Cube, and Megaminx: sufficiently many random
> moves (instead of random state), at least 2 moves to solve.
> 4b3f) Pyraminx: The (random) state must require at least 6 moves to solve.

So: **random state** for 2x2, 3x3, 4x4, Pyraminx, Skewb, Square-1 and Clock; **random
moves** for 5x5, 6x6, 7x7 and Megaminx. cubing.js's own table of events says the same.

What that means for Mix in Wave 1:

| Puzzle | State | Scramble text shown? |
|---|---|---|
| 2x2 | Uniform random state; the "at least 4 moves" rule applied using the distance table | Yes: the inverse of the optimal solution, at most 11 moves |
| 3x3 | As today | As today |
| 4x4 | Uniform random state | No. Our solution is about 170 turns, which is not a reasonable sequence to show |
| 5x5, 6x6, 7x7 | Random moves, as WCA does | Yes: the sequence itself. cubing.js produced 60, 80 and 100 moves (**measured** from its output; the Regulations only say "sufficiently many") |

How many random moves is "sufficient" is not given by the Regulations. I propose to
use 60, 80 and 100, naming cubing.js as the source.

---

## H. Fit table

"Fits" means: it is a description on the pose model, with no new engine code.
Identifications of the (?) puzzles are my best guesses from the names in the plan. I
have not seen the photos, and puzzle mechanisms are exactly what R2 says not to trust
from memory, so **every (?) row is a question for you**, and each will be confirmed
again before its wave (R6).

### Wave 1

| Puzzle | Fit | Evidence |
|---|---|---|
| 2x2, 4x4, 5x5, 6x6, 7x7 | Fits | Prototype, section A.2 |

### Wave 2 (cuboids)

| Puzzle | Fit | Notes and questions |
|---|---|---|
| 3x3x2 cuboid (?) | Fits, with the extension "a turn angle per axis" (Wave 2) | My guess: the "Domino", a 3x3 with one layer removed. Top and bottom turn by 90°, the four sides by 180° only. **Is that it?** |
| 2x2x4 tower | Fits, same extension | Modelled without shape-shifting: the four layers turn by 90° about the long axis, the sides by 180°. The physical puzzle can also be twisted out of shape; the Wave 2 gate ("half-turn-only layers enforced") says we do not model that. |
| 4x4x5 cuboid | Fits, same extension | 68 pieces by count (4·4·5 minus the hidden 2·2·3). |

The extension is small: the description already carries the turn angle per axis; the
solid becomes a box with unequal sides, and the whole-puzzle rotations shrink from 24
to those that fit the box.

### Wave 3

| Puzzle | Fit | Notes and questions |
|---|---|---|
| Pyraminx | Fits, with the extension "other solids and corner axes" (Wave 3) | cubing.js describes it with 6 edges ×2, 4 corners ×3, 4 tips ×3. Whole numbers still suffice. |
| Skewb | Fits, same extension | Two sets of 4 corners ×3 and 6 centres. Shares the corner-axis generator with the Pyraminx (the Wave 3 gate). |
| Redi cube | Fits | 8 corners that only twist, 12 edges. |
| Dino cube | Fits | 12 edges. |
| Ivy cube | Fits as a description; **needs a hand-made mesh** | Its cuts are curved, so its shapes cannot come from cut planes. My understanding: 4 turning corners and 6 leaf-shaped centres. To be confirmed in Wave 3. |
| Pyramorphix | Fits | A 2x2 in the shape of a pyramid. Four of its pieces have an orientation that cannot be seen, which the model already tracks. |
| Master Pyraminx | Fits | 30 pieces in cubing.js's description. |
| Rex cube (?) | Probably fits | My guess: a corner-turning cube with deeper cuts than the Dino, with 6 centres, 12 edges and 24 petal pieces and no visible corners; equivalent to a Master Skewb with the corners hidden. Curved cuts, so a hand-made mesh. **Is that it?** |
| Corner-turning X cube (?) | **Unknown** | I cannot tell from the name. It may be a Dino-type cube whose faces show an X. **Can you describe how it turns, or send the photo?** |

### Wave 4

| Puzzle | Fit | Notes and questions |
|---|---|---|
| Kilominx | Fits, with the extension "dodecahedron arithmetic" (Wave 4) | The 60 rotations of a dodecahedron need √5, so the generator either uses exact arithmetic with √5 or a tolerance. Decided in Wave 4. |
| Megaminx | Fits, same extension | 62 pieces; toolkit cost 0.26 s. |
| Gigaminx | Fits, same extension | 242 pieces; toolkit cost about 24 s, so `test:slow`. |
| Pyraminx Crystal (?) | Fits, same extension | My guess: a dodecahedron cut deeper than a Megaminx, with 20 corners and 30 edges and no centres. cubing.js lists a puzzle of this name with exactly those pieces. **Is that it?** |

### Wave 5 (variants: same engine, new look)

| Puzzle | Fit | Notes and questions |
|---|---|---|
| Mirror 2x2 (?) | Fits: 2x2 state, new mesh | My guess: a 2x2 with offset cuts, one colour, solved by shape. **Is that it?** |
| Void cube | Fits: 3x3 state, centres not drawn | Needs the look-alike rule of B.4: with no centres, some pictures that are impossible on a 3x3 are reachable. |
| Supercube 3x3 | Fits: 3x3 state, centre orientation shown | This is why centre orientation is tracked from the start. |
| Supercube / picture 4x4 (?) | Fits: 4x4 state, every centre distinct | My guess: a 4x4 with a picture on each face, so centres must go to exact places. **Is that it?** |
| Banded-colour 3x3 (?) | Fits if it is what I think | My guess: a 3x3 whose stickers carry stripes or bands, so that centre orientation shows. **Is that it?** |
| Pillowed 7x7 (?) | Fits: 7x7 state, rounded mesh | My guess: an ordinary 7x7 with bulging faces. **Is that it?** |
| Mirror cube | Fits: 3x3 state, new mesh | Solved by shape; every piece distinct. |
| Fisher / Windmill (?) | Fits: 3x3 state, new mesh | These are two different puzzles, both 3x3s cut at 45° about one axis. **Which one is in the photo?** |
| Axis cube | Fits: 3x3 state, new mesh | |
| Mastermorphix | Fits: 3x3 state, new mesh | A 3x3 in the shape of a rounded pyramid. |
| Mastermorphix variants (?) | Fit if they are 3x3 shape mods | **Which variants?** |
| Ghost cube | Fits: 3x3 state, new mesh | The mesh is the hard part: its pieces are irregular. |
| Megamorphix (?) | Fits if it is what I think | My guess: the 4x4 version of the Mastermorphix. **Is that it?** |

### Wave 6

| Puzzle | Fit | Notes and questions |
|---|---|---|
| Rubik's Clock | **Own model** | Dials that add modulo 12; not pieces that move. |
| Gear cube | **Needs an extension** (explicit move tables, gear ratio) | A.8. |
| Bandaged 3x3 (?) | Needs the extension "glued pairs" | **Which pieces are glued?** There are many bandaged cubes. |
| Twisted / bandaged tower (?) | **Unknown** | **Can you describe it?** |
| Square-1 | **Own model** | |
| Helicopter cube (?) | Fits without jumbling; jumbling needs its own model | cubing.js describes the non-jumbling version: 8 corners, 24 centres. **Do you want jumbling moves?** |
| Curvy Copter (?) | Same as Helicopter | 8 corners, 24 petals, 12 edges, 6 centres in cubing.js's description. |
| Curvy big cube (?) | **Unknown** | |
| Large multi-coloured sphere (?) | **Unknown** | |
| Fused / Siamese cube (?) | Probably fits | My guess: two 3x3s sharing a block. Then it is two 3x3s in which the faces that cut the shared block never turn. **Is that it?** |
| Odd small cube (?) | **Unknown** | |

Summary: 5 fit now; 3 need "turn angle per axis" (Wave 2); 9 need "other solids and
corner axes" (Wave 3), one of them unknown; 4 need dodecahedron arithmetic (Wave 4);
13 are new looks on an existing state (Wave 5); in Wave 6, 2 need their own model, 2
or 3 need an extension, and 4 are unknown.

---

## I. Data and UI

### I.1 Puzzle registry

One small table in first-load code, with everything heavy behind loaders:

```ts
// illustration only; not written yet
interface PuzzleEntry {
  id: string;                 // '3x3', '4x4', 'pyraminx'
  name: string;               // shown to users
  family: 'nxn' | 'cuboid' | 'corner-turning' | 'tetrahedron' | 'dodecahedron' | 'variant' | 'other';
  rating: 'Easy' | 'Medium' | 'Hard';   // the track rating of section 4
  wca: boolean;
  metric: 'block-turn' | 'face-turn' | ...;  // named, with its rule in the README
  kinds: readonly ProblemKind[];        // which problem kinds this track allows
  load(): Promise<PuzzleModule>;        // description, notation, move tables
  loadSolver?(): Promise<SolverModule>; // with its R8 label
  loadMesh?(): Promise<MeshModule>;
}
```

`Problem.puzzle` already exists (today its only value is `'3x3'`); it becomes a
registry id.

### I.2 "Rating = track rating" in the validator

The rule itself is one line: a problem's rating must equal its puzzle's rating in the
registry. What it does to the existing 60 problems is question K1, because every
option has a cost.

### I.3 Kinds on other puzzles

I agree with your proposal: **match, possible and cycle** on every puzzle;
**predict, multi and chain** stay 3x3-only this stage, and the validator says so
clearly if one is declared on another puzzle.

- match needs a view, a mask and the solved rule: all generic.
- possible needs the reachability checker of B.4: generic.
- cycle needs "repeat until it returns": generic. One point to settle: on a puzzle
  without fixed centres, "returns" should mean "to the identical state", not "to a
  solved-looking picture", or the answers differ. I propose identical state, since
  that is what the puzzle suite uses.
- predict builds its wrong answers from a model of 3x3 mistakes; multi and chain need
  the session engine's multi-cube and multi-stage parts. Those are the 3x3-specific
  parts.

### I.4 Filters, picker and tracks

Kept minimal:

- The problem list and the gallery get a "Puzzle" filter beside the existing ones, and
  each card shows its puzzle. The choice goes in the URL (`/?puzzle=4x4`).
- Mix gets a puzzle picker above its difficulty choice; stats are kept per puzzle.
- There is no separate "tracks" page. A track is what you see when the puzzle filter
  is set: the puzzle's name, its rating, and its problems.

Mix levels on the new puzzles: Easy and Medium ("a few moves from solved") need exact
short distances, which the generic search gives; Hard is the random state or random
scramble of G.3.

---

## J. Risks, open questions and the Wave 1 step list

### J.1 Risks

1. **The metric decides a lot.** Counts, "optimal" labels, validator checks and the
   search all depend on it. It should be settled before Step 1.1 (K2).
2. **Two code paths** for the 3x3 and for everything else (D.4). Cheap now; a decision
   at the gate.
3. **Long solutions on big cubes.** A 569-turn "show a solution" replay on a 7x7 is
   honest but long. The UI may need to offer it as text, or play it fast (K7).
4. **No scramble text on the 4x4** without a stronger solver (G.3).
5. **Goals up to rotation** are new behaviour. Problem authors must know that "the top
   face is yellow" also accepts the cube turned over, unless they ask for a fixed
   orientation.
6. **Performance on phones is unmeasured.** The benchmark was a desktop GPU.
7. **The first-load budget is tight.** 15 kB must cover the registry, the filters and
   the picker. Everything else has to be lazy, and each step must report it.
8. **Meshes are the real work in Wave 5**, not the engine. Curved and irregular
   shapes (Ivy, Rex, Ghost) cannot be generated from cut planes.
9. **Dodecahedron arithmetic** (Wave 4) is the first place whole numbers stop working.
10. **cubing.js, if approved, is below 1.0.** Pin the version; expect to adjust tests
    when upgrading.
11. **Test time.** The toolkit on 2x2 to 7x7 is a few seconds in total. Exhaustive
    2x2 work and the Gigaminx belong in `test:slow`.
12. **Unknown puzzles.** Five rows of the fit table cannot be assessed at all yet.

### J.2 The Wave 1 step list

Your list fits. I suggest four clarifications and no reordering:

- **Step 1.1** also fixes the inner-slice notation (G.1), builds the sticker view with
  today's 3x3 numbering, and implements the generator for cube-shaped solids only,
  while keeping the description format general (axes, angles, depths).
- **Step 1.2** is smaller than it reads: the facade is "the 18 tables come from the
  core". The "old engine" kept as an oracle is the table derivation, not the whole
  `src/engine` folder, most of which is not being replaced.
- **Step 1.3 or 1.4**, whichever first needs it, adds the `npm run test:slow` script.
- **Step 1.5** leaves the 3x3 problem pages on today's scene unless you decide
  otherwise (K6).

One thing your list does not mention and I would add to **Step 1.4**: the search for
three-cycle macros, with the macros stored the Stage 2 way (found by a script, kept as
data with provenance, re-verified by tests).

---

## K. Questions for you

**K1. What happens to the ratings of the existing 60 problems?** Under "rating = track
rating" the 3x3 is Medium. Today they are 21 Easy, 23 Medium, 16 Hard.

| Option | What it means | Consequences |
|---|---|---|
| **(a) All 60 become Medium.** | One rating per track, exactly as section 1 says. | The Easy/Medium/Hard filter stops being useful inside the 3x3 track; the only order left is the problem number. Either the `difficulty` field of 37 problem files is edited to "Medium" (which touches data R4 freezes), or the field stays and is ignored (a field that lies). The difficulty-rule tests and every `difficultyNote` lose their purpose. Stored progress is unaffected. |
| **(b) Two things: the track's rating, and each problem's level within its track.** | The registry gives the 3x3 track "Medium". Each problem keeps its Easy/Medium/Hard as a *level* inside the track. Cards show both. | No problem data changes; the existing rule and its tests stay and gain a new sibling rule. New tracks' starter problems also get a level. It is more information for users, but it is not literally "every problem on a track carries that rating". |
| **(c) Track rating for new puzzles only; the 3x3 keeps its three difficulties.** | An exception for the old track. | No data changes. But the list becomes inconsistent: a one-move 3x3 warm-up shows "Easy" while a one-move 4x4 warm-up shows "Medium". |

I lean towards (b), because it loses nothing and touches no frozen data, but it
changes the wording of your rule, so it is your call.

**K2. The metric for cubes.** Block turn metric (one block of neighbouring layers,
any amount, is one move), as proposed in A.9? Or WCA's outer block metric, with a
dragged inner slice counting 2?

**K3. Inner-slice notation.** `2R` and `2-3Rw`, as in G.1, with blocks named from the
nearer face?

**K4. cubing.js as a dev-only test oracle** (one dev dependency, pinned, tests only;
R12)? If no, I proceed without it.

**K5. The solved rule and goals.** "Solved up to whole-puzzle rotation" for every
puzzle, and masked goals on the new tracks judged up to rotation by default, with a
per-problem option for a fixed orientation?

**K6. Drag-to-turn on the 3x3 problem pages.** R7 says every puzzle can be dragged; R4
freezes the 3x3 track's input. Options: leave the 3x3 pages exactly as they are in
Wave 1; or add dragging of outer faces only (same moves as the buttons, so nothing
else changes) and report it as the one visible difference.

**K7. Big-cube solver.** Accept the three-cycle solver labelled "reference" for
4x4 to 7x7 in Wave 1 (about 170 to 590 turns), with no scramble text for 4x4 Mix? Or
do you want a reduction solver ("best known") built in Step 1.4, which makes that step
much larger?

**K8. Cycle problems on puzzles without fixed centres:** "returns" means the identical
state (my proposal), or a solved-looking picture?

**K9. Colour scheme.** Today's 3x3 scheme (yellow up, green front) for every cube and
cuboid?

**K10. Random-move scramble lengths** for 5x5, 6x6, 7x7: 60, 80, 100, citing cubing.js?

**K11. The (?) puzzles.** The questions in the fit table (section H). None blocks
Wave 1.

**K12. CLAUDE.md** still describes Stage 2 and names the branch `stage-2`. Proposed
text is in the stop report; I have not edited the file (R14).

---

## Experiments

All scratch files are in the session's scratch folder, outside the repository; nothing
was added to the project and no dependency was installed in it. They can be copied
into the repository later if you want them kept.

| File | What it measured |
|---|---|
| `nxn.mts` | The cube generator: rotations, pieces, orbits, poses, move tables, sticker view |
| `exp1.mts` | N = 3 against today's engine; orbit tables; move orders; pose model against sticker model |
| `ss.mts`, `exp2.mts` | Schreier–Sims; counts and timings on poses and on stickers; random elements; the chain's own word lengths |
| `inv.mts`, `exp3.mts` | Invariants from generators; completeness check; look-alikes; picture counts |
| `exp4.mts`, `exp8.mts` | 2x2 exhaustive searches in both metrics; the compact table; solving by table |
| `exp5.mts` | Random states and reachability against the chain; move speeds |
| `exp6.mts` | The chain on later-wave generator sets exported from cubing.js |
| `exp7.mts` | The three-cycle solver on 4x4 to 7x7 |
| `render-bench/` | The instancing benchmark |
| `cubing-eval/` | The scratch install of cubing.js 0.65.1: exports, events, sample scrambles, bundle sizes, notation check |
| `web/` | The fetched WCA Regulations, licence files, repository data and Wikipedia pages |
