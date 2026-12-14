# CubeCode – Stage 3 plan: new puzzles

This file is the plan for Stage 3. Sections 1 to 5 are the owner's prompt for the
spike and Wave 1, kept as written. The architecture summary after them is the
outcome of the spike (Step 0.1); the full write-up is in
`docs/stage-3-architecture.md`. The progress log is at the end.

Stage 3 adds about 49 new twisty puzzles in waves. This file covers the spike
(Step 0.1) and Wave 1 (Steps 1.1–1.9) in detail. The steps of each later wave will be
added here from that wave's own prompt, which the owner pastes after the previous
wave's gate passes. Exactly one step is done per go-ahead from the owner.

## 1. Goal

Turn CubeCode from a 3x3 site into a multi-puzzle site:

- One puzzle model shared by most puzzles. Adding a puzzle should mostly mean writing
  a description (geometry, cuts, colours, notation), not a new engine.
- Each puzzle is a track with a fixed rating (section 4). Every problem on a track
  carries that rating.
- Every new puzzle ships with correct moves and notation, click-and-drag turning, a Mix
  mode, an honestly labelled solver, and a starter set of 3–5 problems using existing
  problem kinds.
- Nothing on the 3x3 track breaks.

Out of scope for the whole stage: mosaic problems (on hold); Wave 7 (1x1, Penguin,
Fruits, Rubik's Magic); new problem kinds; rewriting the existing 60 problems; backend,
accounts, community features; restyling.

## 2. Rules for every step

**R1. One step at a time.** Do only the step I name; don't start or scaffold the next
one. If a step is much bigger than described, or the plan doesn't fit the code, stop
and say so instead of improvising.

**R2. Nothing from memory.** Notation, move definitions, puzzle geometry (axes, cut
depths), algorithms, state counts, move orders, invariants and "God's numbers" are
never typed in as facts. Compute them from the puzzle's description, prove them with
tests, or check them against an independent source named in the report. A remembered
value may only serve as a check on a computed one; if they disagree, report it.

**R3. Never make a check pass by changing intent.** Don't edit an expected value, a
test, a goal or a validator rule to match what the code produces. Report and stop.

**R4. The 3x3 track is frozen.** That covers its 60 problems and their data,
face-turns-only input, the half-turn metric, its colour scheme, Mix, the Algorithm
panel, the validate rules, and the 588 existing tests. The one planned exception is the
difficulty rule, which changes in Step 1.6. You may edit an existing test only to
update an import path, or for that difficulty-rule change, and you list every edit.
Stage 2's rules still apply to the 3x3 track.

**R5. One model.** Puzzles are descriptions on the shared model; puzzle-specific engine
code needs a stated reason. A puzzle that doesn't fit is reported, not forced in. Known
misfits: Rubik's Clock (dials mod 12, not a permutation puzzle), bandaged puzzles and
Square-1 (legal moves depend on the state), jumbling puzzles (positions outside the
normal group), Gear cube (linked moves). The model must leave room for them.

**R6. Identify before building.** Puzzles marked (?) were identified from photos. Before
any work on one, describe what you believe it is (mechanism, axes, pieces, how it turns,
closest known name) and ask me to confirm.

**R7. Notation and input.** WCA puzzles use WCA notation as the WCA Regulations define
it; quote the regulation text you rely on (fetch it, or ask me to paste it). Other
puzzles use a notation documented in the README. Every puzzle can be turned by
click-and-drag (mouse and touch). Whole-puzzle rotations and camera moves never count
as moves.

**R8. Honest solvers.** Label every solver with one of:

- "optimal": exact table or exhaustive proof;
- "near-optimal": pruned search, not proven;
- "best known": a method such as reduction;
- "reference": generic, possibly long.

Nothing is called optimal without proof.

**R9. Size and speed.** First-load JavaScript is about 416 kB; it may grow by at most
15 kB during this stage without my approval. A puzzle's code, meshes, solver and tables
load only when that puzzle is used. Large tables are built in a worker or at build
time, never on page load. Report first-load size and the new chunk sizes whenever a
step touches them.

*Amended by the owner on 2026-10-11 (see Step 1.8a in section 5): the first load after
Step 1.8a becomes the baseline, and for the rest of the stage the first load may grow
by at most 15 kB over it without approval. That figure is 312.54 kB.*

**R10. The puzzle suite.** Every puzzle passes:

- each move, repeated its order, returns to the identical state, and no smaller count
  does; the order comes from the geometry (360° divided by the turn angle), not from
  memory;
- each move followed by its inverse returns to the identical state;
- random-state generation yields only reachable states, checked by the puzzle's
  reachability checker or invariants;
- the solver solves random states, verified by applying its solutions;
- notation round-trips: parsing then formatting gives the canonical text, and
  formatting then parsing gives the same moves;
- WCA puzzles: scrambles are checked against an independent reference where one exists;
- wherever an independent implementation exists (the old 3x3 engine, cubejs, an
  oracle approved in the spike), random move sequences give identical states in both.

Keep `npm test` under about 2 minutes. Exhaustive checks go in `npm run test:slow`,
which must pass at every gate and in every report that touches them.

**R11. Layers.** Engine code has no React and imports nothing from UI or problem data.
Puzzle descriptions are data. The UI imports both.

**R12. Dependencies.** No new runtime dependency without my approval. A dev-only one
(such as a test oracle) needs my approval too.

**R13. Git.** Work on branch `stage-3`. Commit only after I approve a step, one commit
per step: "Stage 3 – Step N.k: <name>". Never push, never rewrite history.

**R14. CLAUDE.md is my file.** Don't edit it. If you think it needs a change, propose
the text in your report.

**R15. Stop report** at the end of every step, written for someone who isn't a puzzle
expert:

1. Done: one line per file or area.
2. Deviations, and why.
3. Checks: npm test (now / before), npm run test:slow if relevant, npm run validate
   (exit code, summary), npm run build (first-load size, new chunks).
4. Edited existing tests, with reasons.
5. Provenance: every definition, constant and notation decision in this step, and
   where it came from (computed; derived from the description; WCA Regulations,
   quoted; independent oracle; memory, checked by ...).
6. Corrections: anything remembered that turned out wrong, and what replaced it.
7. Needs your eye: what to look at, and where.
8. Review: what to try in the browser (sandbox, puzzle pages, gallery, Mix).
9. Next: the next step's name; confirm you haven't started it.

Append a dated entry to the progress log in docs/stage-3-plan.md.

## 3. Terms used below

- **Identical state:** every piece in the same place and orientation, including pieces
  that look alike.
- **Solved:** judged by the puzzle's solved rule (for example "up to whole-puzzle
  rotation"), decided in the spike.
- **Sandbox:** a dev-only page for trying any puzzle, built in Step 1.5.

## 4. Puzzles, ratings and waves

Ratings:

- **Easy:** a beginner solves it in an afternoon with a short guide.
- **Medium:** needs a real method or one tricky idea (parity, hidden centre orientation,
  shape reading). The 3x3 is the Medium baseline.
- **Hard:** defeats ordinary methods (shape-shifting, bandaging, jumbling) or is huge.

(?) means identified from a photo: confirm before building (R6).

**Wave 0 (built):** 3x3 – Medium – NxN – WCA.

**Wave 1:** 2x2 – Easy – WCA; 4x4, 5x5, 6x6, 7x7 – Medium – WCA. All NxN.

**Wave 2 (cuboids):** 3x3x2 cuboid (?) – Medium; 2x2x4 tower – Medium; 4x4x5 cuboid –
Hard.

**Wave 3:**

- Pyraminx – Easy – WCA (tetrahedron)
- Skewb – Easy – WCA (corner-turning cube)
- Redi cube, Ivy cube, Dino cube – Easy (corner-turning cubes)
- Pyramorphix – Easy (2x2 shape mod)
- Master Pyraminx – Medium (tetrahedron)
- Rex cube (?), corner-turning X cube (?) – Medium (corner-turning cubes)

**Wave 4:**

- Kilominx – Easy
- Megaminx – Medium – WCA
- Gigaminx – Medium
- Pyraminx Crystal (?) – Medium (deep-cut dodecahedron)

**Wave 5:**

- Mirror 2x2 (?) – Easy (2x2 shape mod)
- Void cube – Medium (3x3 without centres)
- Supercube 3x3, Supercube/picture 4x4 (?), banded-colour 3x3 (?) – Medium (centre
  orientation tracked)
- Pillowed 7x7 (?) – Medium (7x7 shape mod)
- Mirror cube, Fisher/Windmill (?), Axis cube, Mastermorphix, Mastermorphix variants
  (?) – Medium (3x3 shape mods)
- Ghost cube – Hard (3x3 shape mod)
- Megamorphix (?) – Hard (large shape mod)

**Wave 6:**

- Rubik's Clock – Easy – WCA (dials and pins)
- Gear cube – Medium (geared 3x3)
- Bandaged 3x3 (?), twisted/bandaged tower (?) – Hard (bandaged)
- Square-1 – Hard – WCA (shape-shifting)
- Helicopter cube (?), Curvy Copter (?), curvy big cube (?) – Hard (jumbling)
- large multi-coloured sphere (?), fused/Siamese cube (?), odd small cube (?) – Hard
  (giant / fused / unknown)

**Wave 7:** not built in this stage.

Gates:

- **Wave 1:** every existing 3x3 test passes on the new engine; 2x2 optimal solver
  verified; drag-to-turn on a 7x7 runs smoothly.
- **Wave 2:** half-turn-only layers enforced by the engine; shapes render correctly.
- **Wave 3:** Pyraminx and Skewb share one axis-based model; optimal solvers verified.
- **Wave 4:** Kilominx and Megaminx on the same model.
- **Wave 5:** each variant reuses an engine unchanged.
- **Wave 6:** decided puzzle by puzzle. Jumbling, giant and unidentified puzzles may be
  deferred or dropped; you propose, I decide.

Every gate also requires the puzzle suite passing for the wave's puzzles, earlier tests
unchanged, and the size budget kept.

## 5. Steps

### Step 0.1 – Spike (no production code)

Investigate and write docs/stage-3-architecture.md. Experiments are allowed in a
scratch branch; revert them and report the results.

**A. Puzzle model.** Propose the model for waves 1–5. A likely candidate: pieces grouped
in orbits, each with a position and an orientation; moves as permutations plus
orientation changes, derived from axes and cut planes, so that a new puzzle is mostly
a description. Compare it with a pure sticker-permutation model. Explain how your
proposal handles:

- pieces that look identical (e.g. centres on the 4x4 and up), when judging goals and
  reachability;
- puzzles without fixed centres (2x2, 4x4, Skewb, ...): goals judged up to
  whole-puzzle rotation, or against a fixed reference piece;
- orientation that is invisible on the normal puzzle but visible on a variant (centre
  orientation on Supercubes and many shape mods). It must be tracked from the start,
  so Wave 5 needs no engine change;
- shape mods as the same state with a different mesh;
- room for the R5 misfits without forcing them in;
- a move metric per family that is fair to drag input (what one gesture does counts
  as one move), and how a user's consecutive turns of the same layer merge, as on the
  3x3.

**B. Group toolkit.** Evaluate a generic permutation-group toolkit over the model (for
example Schreier–Sims). From the move definitions alone it could give:

- exact state counts;
- a reachability checker;
- uniform random states;
- invariants computed from the generators (orientation sums, parity relations), with
  a completeness check against the computed state count;
- a generic fallback solver.

Measure its cost on the 7x7 and estimate it for the largest later puzzles.

**C. cubing.js.** Find out:

- what it offers: puzzle-geometry generator and its supported puzzles, state model,
  notation parsing, random-state scramblers per WCA event, rendering;
- its licence: quote the licence file and version;
- its bundle cost, measured in a scratch build;
- its maintenance status.

Recommend one of: runtime dependency; build-time generator whose output we commit as
data; dev-only test oracle; not used. Spell out what each option means for licence and
bundle size.

**D. Migration.** How the 3x3 engine, the six kinds, the validator, Mix and the UI move
onto the new model without breaking the 588 tests or touching problem data. For
example: a facade that keeps today's API and sticker numbering, differential tests of
old against new, and the old engine kept as a test oracle until the Wave 1 gate.

**E. Rendering and input:** one renderer for many shapes, instanced meshes for big
puzzles, drag-to-turn derived from the geometry, lazy loading per puzzle, and the
dev-only sandbox.

**F. Solvers per puzzle class:**

- exact tables (sizes computed, not assumed);
- pruned search;
- method-based "best known" solvers for big puzzles;
- the generic fallback.

Say where each runs (worker or build time) and what it costs.

**G. Notation, colours and scrambles.**

- Notation per family; WCA puzzles per R7.
- One colour scheme across all cube puzzles. The 3x3 track has yellow on U and white
  on D, while WCA scrambles assume white on top and green in front. Say how Mix and
  the independent scramble checks handle that.
- Which WCA events use random-state scrambles and which use random-move scrambles
  (verify, don't assume).

**H. Fit table.** For every puzzle in section 4: fits as a description; needs extension
X (added in which wave); needs its own model; or unknown. Include your best
identification of every (?) puzzle as a question for me.

**I. Data and UI.**

- A puzzle registry: rating, family, WCA flag, notation, metric, loaders.
- "rating = track rating" in the validator.
- Which existing kinds work on other puzzles this stage. My proposal: match, possible
  and cycle; predict, multi and chain stay 3x3-only.
- Gallery and list filters for every puzzle; a puzzle picker in Mix.
- How tracks appear in the UI (keep it minimal).

**J. Risks, open questions,** and a revised Wave 1 step list if mine (below) doesn't
fit.

**K. Questions for me.** Include what happens to the existing 60 problems' ratings
under "rating = track rating" (they would all become Medium): list the options and
their consequences, and don't assume.

Then add a one-page summary of the proposal to docs/stage-3-plan.md and stop. I approve
or change the architecture before Step 1.1.

Acceptance: A–K answered; numbers measured, not guessed; no production code changed;
scratch work reverted.

### Step 1.1 – Core model and NxN descriptions (engine only)

- Implement the approved core model, and the 2x2 to 7x7 as descriptions on it: every
  layer turnable on every axis, quarter and half turns, notation per R7, inverses, and
  the approved solved rule.
- Compute and report each size's orbit structure (pieces per orbit, orientations per
  piece).
- Tests:
  - the puzzle-suite items that need no solver or random states;
  - notation round-trips;
  - for N = 3, a differential test against the existing 3x3 engine: all 18 face turns
    and 300 seeded random face-turn sequences give identical sticker states in
    today's sticker numbering.
- No UI, and no change to existing code paths.

Acceptance: all new tests pass; the 588 existing tests pass untouched; the orbit table
is in the report.

### Step 1.2 – Move the 3x3 track onto the core

- Today's 3x3 API becomes a facade over the core: same sticker numbering, same
  face-turns-only input, same metric, same masks, same cubejs bridge.
- The old 3x3 engine stays only as a test oracle, outside the app bundle, until the
  Wave 1 gate.

Acceptance:

- all 588 tests pass, with no edits beyond import paths (listed);
- `npm run validate` passes for all 60 problems with no problem data changed (show
  that `git diff --stat` lists no files under src/problems);
- the build passes within R9;
- by hand, a warm-up, a pattern and a multi problem from Stage 2 play exactly as
  before.

### Step 1.3 – Group toolkit (as approved in the spike)

- Compute state counts for 2x2–7x7, and explain how identical pieces and whole-puzzle
  rotations are counted. Where two independent computations exist (e.g. the toolkit
  and an exhaustive search for the 2x2), they must agree.
- Reachability checker that handles identical pieces; invariants computed from the
  generators, with the completeness check; seedable uniform random states.
- Tests:
  - the random-state items of the puzzle suite for 2x2–7x7;
  - the Stage 2 3x3 invariant checker and the new checker agree on 1,000 random
    states and on the four impossible changes from Stage 2.

Acceptance: the report has a table of counts and how each was computed.

### Step 1.4 – Solvers for 2x2–7x7

- 2x2: an optimal solver, verified against an exhaustive search of the whole state
  space in test:slow:
  - the number of positions found equals the toolkit's count;
  - the distance distribution is reported in the half-turn and quarter-turn metrics;
  - on 1,000 random states, the solver's length equals the exhaustive distance.
- 3x3: unchanged (cubejs).
- 4x4–7x7: the solver approved in the spike, labelled per R8, verified by applying its
  solutions to at least 20 random states per size (test:slow). Report lengths and
  times.
- A generic shortest-solution search for short problems on any puzzle (generalising
  findShortestSolution), with its depth limit set from measured timings.

Acceptance: the solver item of the puzzle suite passes for 2x2–7x7; any solver that
takes more than about 50 ms runs off the main thread.

### Step 1.5 – Rendering, drag-to-turn and sandbox

- A renderer for 2x2–7x7 with instanced meshes. Drag-to-turn on any layer of any axis,
  including inner slices; camera drag on the background; touch support.
- Lazy loading per puzzle (R9).
- The dev-only sandbox (/sandbox?puzzle=4x4), not in production builds. It has:
  - move buttons generated from the description;
  - a box to apply notation;
  - random-state scramble, reset and solve;
  - a readout of the state.
- On the 7x7, measure frame times while turning and dragging, both normally and with
  Chrome's 4x CPU throttling. Report median fps and longest frame. Target: smooth, no
  frame over about 50 ms unthrottled.

Acceptance: 3x3 problem pages look and behave as before (report every visible
difference); performance numbers and chunk sizes are in the report.

### Step 1.6 – Puzzle registry, ratings and validator

- The puzzle registry as approved in the spike.
- The difficulty rule becomes "rating = track rating", applied to the existing 3x3
  problems as I decided after the spike.
- The validator is generalised:
  - rules that can apply to any puzzle go through the core (reachability, references,
    masks, constraints, cycle orders);
  - the match, possible and cycle kinds work for every puzzle; other kinds stay
    3x3-only, with a clear message;
  - bestKnownMoves and provenOptimal use the puzzle's metric and solvers;
  - a broken-fixture test for every new or changed rule.

Acceptance: validate passes; its summary table shows puzzle and rating.

### Step 1.7 – Puzzles in the UI and Mix

- Problem list and gallery filters cover every puzzle. Problem pages and gallery cards
  render any puzzle. Tracks appear as approved in the spike.
- Mix gets a puzzle picker. For 2x2–7x7:
  - use random-state scrambles where we can generate them, following WCA practice per
    event as verified in the spike;
  - show scramble text only where a reasonable-length sequence exists;
  - keep personal stats per puzzle; Mix stays unranked.

Acceptance: tests that every generated Mix state is reachable and that any shown
scramble text produces it; first-load size within R9.

### Step 1.8 – Starter sets for 2x2, 4x4, 5x5, 6x6, 7x7

- First, without code, propose 3–5 problems per puzzle, each with its kind, its idea,
  and how its start and reference will be built. For example: a warm-up, a short
  scramble, a full solve, and one problem built around what the puzzle teaches, such
  as parity on the 4x4. Stop for my approval of the list.
- Then build them under Stage 2's construction rules: fixed seeded starts, verified
  references, provenance, honest optimality.

Acceptance: validate passes; every new problem appears in the report with provenance.

**Amended by the owner on 2026-10-11, after the list was proposed** (kept as written):

> List approved with changes. Do the loading change below as its own step first (Step
> 1.8a) and stop for review. Build the 23 problems only after that (Step 1.8b).
>
> Step 1.8a – Problem index and lazy problem data
> - Measure first: break down today's first load (largest modules; how much is problem
>   data, the 3D renderer, the engine, the solver bridge). A dev-only bundle analyser is
>   approved for this.
> - The first load carries only a small index of every problem: whatever the list,
>   filters and search need (id, number, title, puzzle, kind, rating or level, tags).
>   Generate the index from the problem files at build time, never by hand; a test fails
>   if it is stale.
> - Full problem data (starts, goals, hints, references, provenance) loads only when
>   needed, for every track including the 3x3. This is an approved exception to R4:
>   loading changes, behaviour and data don't. Choose per-problem or per-track chunks by
>   measurement and say why.
> - The list, filters and search are complete on first render. Problem pages show a
>   loading state, direct links to any problem work, and the gallery loads what it needs.
> - Loading must not depend on the id format. Prefixed ids for new tracks are fine as
>   names, but drop the proposed validator rule tying loading to them.
> - Report first load before and after. The new figure becomes the baseline: for the
>   rest of the stage, first load may grow by at most 15 kB over it without my approval.
> - List the next three biggest first-load savings you see, with estimates. Report only;
>   don't implement them.
> Acceptance: all tests pass, validate passes, 3x3 problems behave as before, first-load
> numbers before and after.
>
> For Step 1.8b, the list as written, plus:
> - B approved: add the validator rule (a cycle answer must be the same whether judged by
>   appearance or by every piece being home) and remove that dev sample.
> - C: keep the full solves on the 5x5, 6x6 and 7x7. When the reference is the scramble
>   reversed, the problem shows no move target and is not called "best known" anywhere a
>   user sees it; the data keeps the reference as proof the start is solvable.
> - D approved.
> - "Proven" means proven against the judge's own solved rule. Confirm that the search
>   behind every "proven" claim (61, 62, 66, 67, 71, 72, 76, 77, 80, 81) uses the same
>   goal test as the judge, including look-alike centres and whole-puzzle rotation where
>   the puzzle's rule allows it. Add a test with a position that looks solved without
>   every piece being home.
> - Each "impossible" answer (73, 82) names the computed invariant it breaks, and its
>   explanation teaches that invariant.
> - Titles: either make every title unique across the site, or show the puzzle next to
>   the title everywhere it appears (list, search, page title). Say which you chose.

### Step 1.9 – Wave 1 gate

Report against the gate, with evidence:

- every existing 3x3 test passes on the new core (edits only to import paths and the
  Step 1.6 difficulty-rule tests);
- the 2x2 optimal solver is verified (Step 1.4 numbers);
- 7x7 drag-to-turn is smooth (re-measured);
- the puzzle suite passes for 2x2–7x7, including test:slow;
- the size budget holds;
- the README covers the model, how to add a puzzle, notation per puzzle, metrics, and
  solvers with their labels.

Propose removing the old 3x3 engine, and remove it only if I approve.

### Later waves

The owner sent the prompts for Waves 2 to 6 on 2026-10-10, before Wave 1 was built,
and asked for them to be saved here. Each is kept below as written.

> **Recorded early, not started.** Every prompt begins "Wave N's gate has passed".
> That sentence describes the moment the prompt is meant to be used, not the state of
> the repository when it was saved: on 2026-10-10 only Step 0.1 was done. No step of a
> wave is done until the previous wave's gate has really passed and the owner gives
> the go-ahead for it. Wave 6's steps are not written yet: its prompt asks for a
> recommendation first (Step 6.1) and says the steps are added after the owner's
> decisions.

#### Wave 2 – cuboids

Wave 1's gate has passed. Every rule in docs/stage-3-plan.md applies. Add this wave's
steps to the plan file, then do Step 2.1 and stop.

Puzzles: 3x3x2 cuboid (?) – Medium; 2x2x4 tower – Medium; 4x4x5 cuboid – Hard.

What this wave adds to the model: boxes whose sides have different lengths. Which turns
a layer allows is derived from the geometry, not listed by hand: a layer with a square
cross-section may turn 90°; any other layer only 180°. The engine enforces this
everywhere: parser, drag input, Mix, solvers. Whole-puzzle rotations, and an "up to
rotation" solved rule if used, are limited to the box's own symmetries.

Steps:

- **2.1 Identify and plan (no code).** Confirm the 3x3x2 cuboid with me (R6). For each
  puzzle, give:
  - which layers allow 90° turns and which only 180°, derived from the geometry;
  - the orbit structure, and which pieces look identical;
  - the solved rule;
  - the solver plan (state count computed first, then exact table or search).

  Stop.
- **2.2 Descriptions and engine support,** with the puzzle suite and legality tests:
  every quarter turn of a half-turn-only layer is rejected by the parser, can't be
  made by dragging, and never appears in Mix scrambles or solver output. Stop.
- **2.3 Rendering, drag** (half-turn-only layers snap to 180°), sandbox, solvers
  labelled per R8, Mix, performance and chunk sizes. Stop.
- **2.4 Starter sets:** propose the list first and stop; build after my approval.
- **2.5 Gate report.**

Gate: half-turn-only layers enforced by the engine (the legality tests above); shapes
render correctly (I check in the sandbox); puzzle suite passes for all three; earlier
tests unchanged; size budget kept.

#### Wave 3 – corner-turning and tetrahedral puzzles

Wave 2's gate has passed. Every rule in docs/stage-3-plan.md applies. Add this wave's
steps to the plan file, then do Step 3.1 and stop.

Puzzles: Pyraminx – Easy – WCA; Skewb – Easy – WCA; Redi cube, Ivy cube, Dino cube –
Easy; Pyramorphix – Easy; Master Pyraminx – Medium; Rex cube (?), corner-turning X
cube (?) – Medium.

What this wave adds to the model: a second geometry, with axes through the corners of
a cube and through the vertices and faces of a tetrahedron, 120° turns, and the cut
depth deciding which puzzle it is. Pieces that only spin in place (such as Pyraminx
tips) are handled generally. Pyramorphix is a 2x2 shape mod: it reuses the Wave 1 2x2
engine unchanged with a tetrahedral mesh. Build that as the reusable "same state,
different mesh" mechanism that Wave 5 depends on.

Steps:

- **3.1 Identify and plan (no code).** Confirm the (?) puzzles. Per puzzle: axes, cut
  depths, orbits, trivial pieces, solved rule, state-count method, solver plan. For
  Pyraminx and Skewb, also the WCA notation and scramble type, quoting the
  Regulations. Stop.
- **3.2 The axis model with Pyraminx and Skewb only,** plus the puzzle suite. Both run
  through the same model code and differ only in their descriptions. Stop.
- **3.3 Optimal solvers for Pyraminx and Skewb,** verified like the 2x2: an exhaustive
  search in test:slow agrees with the computed count, and with the solver on 1,000
  random states. WCA scrambles checked against an independent reference. Rendering,
  drag, sandbox, Mix. Stop.
- **3.4 The remaining puzzles as descriptions,** with Pyramorphix built through the
  shape-mod mechanism; solvers labelled per R8; Mix. Stop.
- **3.5 Starter sets:** propose the list first and stop; build after my approval.
- **3.6 Gate report.**

Gate:

- Pyraminx and Skewb share one axis-based model, with no puzzle-specific branches in
  the core (show it);
- their optimal solvers are verified, and the WCA scramble checks pass;
- the puzzle suite passes for every puzzle in the wave;
- earlier tests unchanged; size budget kept.

#### Wave 4 – dodecahedra

Wave 3's gate has passed. Every rule in docs/stage-3-plan.md applies. Add this wave's
steps to the plan file, then do Step 4.1 and stop.

Puzzles: Kilominx – Easy; Megaminx – Medium – WCA; Gigaminx – Medium; Pyraminx Crystal
(?) – Medium.

What this wave adds to the model: dodecahedral geometry on the Wave 3 axis model, with
72° turns, pentagon stickers, and deep cuts (Pyraminx Crystal). Megaminx scrambles use
WCA notation (quote the Regulations); solving notation is documented in the README.

Steps:

- **4.1 Identify and plan (no code).** Confirm Pyraminx Crystal. Per puzzle: cuts,
  orbits, solved rule, state-count method, solver plan; the WCA Megaminx scramble
  format. Stop.
- **4.2 Kilominx and Megaminx as descriptions on the axis model,** with the puzzle
  suite and the WCA scramble check against an independent reference. List and justify
  any change to the axis model's core. Stop.
- **4.3 Gigaminx and Pyraminx Crystal;** rendering, drag, sandbox, solvers labelled per
  R8, Mix. Measure Gigaminx performance the way the 7x7 was measured. Stop.
- **4.4 Starter sets:** propose the list first and stop; build after my approval.
- **4.5 Gate report.**

Gate:

- Kilominx and Megaminx run on the same axis model as Wave 3, with no puzzle-specific
  core code;
- Megaminx scrambles verified; Gigaminx drag smooth;
- the puzzle suite passes;
- earlier tests unchanged; size budget kept.

#### Wave 5 – variants

Wave 4's gate has passed. Every rule in docs/stage-3-plan.md applies. Add this wave's
steps to the plan file, then do Step 5.1 and stop.

Puzzles:

- Mirror 2x2 (?) – Easy
- Void cube – Medium
- Supercube 3x3, Supercube/picture 4x4 (?), banded-colour 3x3 (?) – Medium
- Pillowed 7x7 (?) – Medium
- Mirror cube, Fisher/Windmill (?), Axis cube, Mastermorphix, Mastermorphix variants
  (?) – Medium
- Ghost cube – Hard
- Megamorphix (?) – Hard

What this wave adds: no new engines. A variant is an existing engine plus:

- a mesh;
- the set of orientations that are visible;
- a solved rule: colours, shape or both; up to rotation or not; the Void cube has no
  centres.

Steps:

- **5.1 Identify and plan (no code).** Confirm every (?) puzzle. Per puzzle: base
  engine, mesh or sticker change, which orientations become visible, the solved rule,
  and anything that seems to need an engine change (report it; don't plan around it
  silently). Stop.
- **5.2 The variant mechanism,** with one example of each kind of change: Supercube
  3x3, Void cube, Mirror cube. Stop.
- **5.3 The remaining variants** in batches of about four, each batch its own step with
  a stop.
- **5.4 Starter sets:** propose the list first and stop; build after my approval.
- **5.5 Gate report.**

Tests per variant, on top of the puzzle suite:

- a position that looks solved on the base puzzle but isn't solved on the variant is
  judged unsolved (e.g. one Supercube centre turned 180°);
- where it applies, the reverse: the Void cube judges a 3x3 position solved when only
  the missing centres are out of place, such as the Six Spots pattern;
- solved-rule tests, and a rendering check in the sandbox.

Gate: each variant reuses an engine unchanged (the diff of the engine folders over the
whole wave is empty, or each change is listed and approved); puzzle suite passes;
earlier tests unchanged; size budget kept.

#### Wave 6 – special mechanics (recommendation first)

Wave 5's gate has passed. Every rule in docs/stage-3-plan.md applies. Do Step 6.1 and
stop. Write no code in Step 6.1.

Puzzles:

- Rubik's Clock – Easy – WCA
- Gear cube – Medium
- Bandaged 3x3 (?), twisted/bandaged tower (?) – Hard
- Square-1 – Hard – WCA
- Helicopter cube (?), Curvy Copter (?), curvy big cube (?) – Hard (jumbling)
- large multi-coloured sphere (?), fused/Siamese cube (?), odd small cube (?) – Hard

**Step 6.1 – Recommendation.** For each puzzle:

- identification (for (?) puzzles, ask me to confirm; I may send photos);
- its mechanism, and which model it needs: the core as it is; the core plus a
  state-dependent legality rule; the core plus linked moves; or a small model of its
  own (e.g. Clock: dials mod 12 and pins);
- what makes it hard to get right; for jumbling puzzles, whether a non-jumbling
  version is worth building, clearly labelled as partial;
- for Clock and Square-1: WCA notation and scramble type, quoting the Regulations;
- estimated size (in Wave 1 steps) and risk;
- a recommendation: build, defer or drop, with reasons.

Stop. Build nothing until I decide.

After my decisions, add the steps to the plan file. Build one approved puzzle per step,
or a small group sharing one mechanism. Each puzzle gets the puzzle suite (adapted
where its model differs; say how), and also:

- where legality depends on the state: illegal moves are rejected by the engine,
  parser, drag input, Mix and solver, and every generated sequence is legal at every
  step;
- for a model of its own (Clock): tests of that model's rules, and a solver verified
  on random states;
- for Clock and Square-1: scramble checks against an independent reference.

Then sandbox, Mix, and a starter set (propose the list first; build after my
approval).

Gate, per puzzle: suite passes; no change to the core model or earlier engines without
my approval; earlier tests unchanged; size budget kept.

## Architecture summary (outcome of Step 0.1)

Status: **proposed, not yet approved.** Full write-up with every measurement:
`docs/stage-3-architecture.md`. Letters refer to its sections.

**The model (A).** Every piece is a solid object, and its state is its *pose*: the
rotation that carries it from home to where it is now. A pose is position and
orientation in one number. A puzzle's state is one pose per piece; a move is a lookup
table; a puzzle is a description (solid, axes, turn angles, cut depths, notation,
looks) from which everything else is generated. A prototype generated the 2x2 to 7x7
this way, and for the 3x3 it reproduced today's 18 move tables exactly and agreed with
today's engine on 300 random sequences.

- The sticker array stays, as a *view* of the state, used for pictures, masks and
  goals. For the 3x3 it is today's 54 stickers in today's numbering.
- Centre orientation is tracked from the start (a sticker model cannot see it: it
  undercounts the 3x3 by a factor of exactly 2,048). Supercubes and shape mods are the
  same state with a different look.
- Look-alike pieces are separate in the state and interchangeable in the view.
- Solved rule: the picture equals the solved picture after some whole-puzzle rotation.
  Unchanged on the 3x3 track. Solvers hold a reference piece still instead.
- Metric for cubes: one block of neighbouring layers turned by any amount is one move
  (equal to today's half-turn metric on the 3x3 track). Same-block turns merge.
- Misfits (Clock, Square-1, bandaged, jumbling, Gear cube) get their own
  implementation of a small puzzle contract in Wave 6. Nothing is built for them now.

**Group toolkit (B).** Schreier–Sims plus invariants computed from the move tables.
It gave the exact state counts for 2x2 to 7x7 (7x7 in 1.5 s), confirmed three ways:
two independent computations that bracket the answer, an exhaustive search of the
2x2's 3,674,160 positions, and the full numbers on Wikipedia. Random states and
reachability need only the small invariant tables at runtime (0.04 ms per 7x7 state);
the heavy chain runs in tests only. Largest later puzzle, the Gigaminx: about 24 s.

**cubing.js (C).** Version 0.65.1, licence "MPL-2.0 OR GPL-3.0-or-later", actively
maintained, below 1.0. Its smallest module is 20.8 kB, more than the whole first-load
allowance. Recommendation: **dev-only test oracle** (needs approval under R12), not a
runtime dependency and not a generator.

**Migration (D).** The 3x3 keeps its whole interface; only the source of its 18 move
tables changes, and the generated tables are identical. No problem data and no kind
changes. The old table derivation moves to a test-only folder as an oracle. The 3x3
track and the new tracks run on two code paths until the Wave 1 gate.

**Rendering and input (E).** One renderer that draws each piece at its pose;
instanced meshes (a 7x7 goes from 512 draw calls to 2; 60 fps either way on this
machine); drag-to-turn worked out from the axes and cut depths, with no per-puzzle
input code; per-family lazy chunks; a dev-only sandbox.

**Solvers (F).** 2x2: complete distance table, "optimal" (farthest position 11 moves
in the half-turn metric, 14 in the quarter-turn metric; matches the published table).
3x3: cubejs, "near-optimal". 4x4 to 7x7: a generic three-pieces-at-a-time solver
built from searched macros, "reference" (about 155, 217, 436 and 569 turns for wings
and centres; verified on 20 random states per size in the prototype). Generic
shortest-solution search for short problems.

**Notation, colours, scrambles (G).** WCA Regulations (version April 1, 2026) Article
12 for cube notation, plus one documented extension for single inner slices (`2R`,
`2-3Rw`). Today's colour scheme for every cube. Regulation 4b3: random state for 2x2,
3x3, 4x4; random moves for 5x5, 6x6, 7x7 (and Megaminx).

**Fit (H).** Waves 1 to 5 fit the model, with three small generator extensions (turn
angle per axis in Wave 2, other solids in Wave 3, dodecahedron arithmetic in Wave 4).
Curved puzzles need hand-made meshes. Five puzzles cannot be assessed until
identified.

**Data and UI (I).** A small puzzle registry; "rating = track rating" as one validator
rule; match, possible and cycle on every puzzle; a puzzle filter on the list and
gallery; a puzzle picker in Mix; no separate tracks page.

**Decisions needed before Step 1.1 (K).** The ratings of the existing 60 problems
(three options); the metric; the inner-slice notation; cubing.js as a dev-only oracle;
the solved rule for masked goals; drag-to-turn on the 3x3 pages; the big-cube solver
and its label; and the identity of the (?) puzzles.

## Progress log

### 2026-10-10 – Step 0.1: Spike (approved)

- Created this plan from the owner's Stage 3 prompt (sections 1 to 5 kept as written).
- Wrote `docs/stage-3-architecture.md`, answering A to K, and the summary above.
- Experiments were run in a scratch folder outside the repository instead of a
  scratch branch, so there was nothing to revert: no file under `src`, `scripts` or
  `package.json` changed, and no dependency was added. cubing.js 0.65.1 was installed
  only in that scratch folder, to read its licence and measure it.
- Measured: a cube generator for any size (N = 3 identical to today's engine);
  Schreier–Sims and invariants on 2x2 to 7x7 with exact counts; an exhaustive search
  of the 2x2 in both metrics; uniform random states and reachability checked against
  the chain; a three-cycle solver on 4x4 to 7x7; an instancing benchmark on a 7x7;
  cubing.js bundle sizes and scramble types.
- Fetched and quoted: WCA Regulations (version April 1, 2026), Articles 4 and 12; the
  cubing.js licence files; Wikipedia's state counts and 2x2 distance table.
- Checks: `npm test` 588 passed (26 files), as before; `npm run validate` exit 0, all
  60 problems; `npm run build` passes, first load unchanged at 415.82 kB.
- Not committed; waiting for the owner's decisions (architecture section K) and
  approval. Step 1.1 has not been started.
- Later the same day the owner committed the two documents as 3b0e560 ("Stage 2 -
  first commit , wave 1"), and then replied "Save them and keep going" to a message
  that listed the recommended answers to section K. That is taken as approval of the
  spike and of the architecture as proposed. The step is recorded as
  "Stage 3 – Step 0.1: Spike".
- Decisions used from Step 1.1 on, as proposed: the pose model (A); the inner-slice
  notation `2R`, `2-3Rw` (K3); "solved up to whole-puzzle rotation" (K5).
- Still open, because no explicit answer was given and Step 1.1 does not need them:
  K1 (ratings of the existing 60), K2 (metric), K4 (cubing.js as a dev-only oracle:
  not installed, R12), K6, K7, K8, K10 and the (?) puzzles. Each is to be confirmed in
  the report of the step before the one that first needs it.

### 2026-10-10 – Wave 2 prompt received; no step done

- The owner pasted the Wave 2 (cuboids) prompt, which begins "Wave 1's gate has
  passed" and asks for Step 2.1.
- Checked the repository: Wave 1 has not been started. There is no core model, group
  toolkit, solver, renderer, sandbox or registry (no `src/core`, no `test:slow`
  script, no new tests), the progress log has no entry for Steps 1.1 to 1.9, and the
  architecture's section K is unanswered.
- So Step 2.1 was not done (R1: the plan does not fit the code). The Wave 2 prompt is
  recorded under "Later waves", marked as recorded early and not started.
- No code, test or dependency changed. Next step is still Step 1.1, after the
  architecture is approved.
- The owner then sent the prompts for Waves 3 to 6 and asked for them to be saved.
  They are recorded under "Later waves" in the same way.

### 2026-10-10 – Step 1.1: Core model and NxN descriptions (engine only) (approved)

- Go-ahead: the owner's "Save them and keep going", after the prompts for Waves 3 to 6
  were saved (previous entry and the Step 0.1 entry say what that approval covers).
- New folder `src/core`, pure TypeScript, importing nothing from the 3x3 engine, the
  UI or problem data:
  - `vectors.ts`, `rotations.ts`: whole-number rotations; the whole-puzzle rotations
    are found by combining a puzzle's turns until nothing new appears.
  - `geometry.ts`: what a shape hands to the model (pieces, axes with cuts and turn
    angle, sticker places). Data only.
  - `model.ts`: the pose model. Orbits, poses, moves on blocks of layers, inverses,
    the picture (sticker view), sticker tables, the solved rule, the orbit table.
  - `shapes/cube.ts`: the geometry of a cube of any size, in the sticker order of
    today's 3x3.
  - `notation/cube.ts`: WCA Article 12a (faces, outer blocks, rotations), quoted in
    the file, plus the inner-layer extension `2R`, `2-3Rw`, with one canonical
    spelling per move.
  - `puzzles/cubes.ts`: the 2x2 to 7x7, each described by its size.
  - `testing/puzzleSuite.ts`: the puzzle suite (the items that need no solver and no
    random states), reusable for every later puzzle.
- `scripts/orbit-table.ts` and `npm run orbits` print the orbit structure. The only
  existing file changed is `package.json` (that one script line).
- Orbit structure, computed (pieces x orientations per orbit): 2x2: 8x3. 3x3: 8x3,
  12x2, 6x4. 4x4: 8x3, 24x1, 24x1. 5x5: 8x3, 24x1, 12x2, 24x1, 24x1, 6x4. 6x6: 8x3,
  two of 24x1 (edges), four of 24x1 (centres). 7x7: 8x3, two of 24x1 and 12x2
  (edges), six of 24x1 and 6x4 (centres). 24 whole-cube rotations in every case.
- Tests: 168 new, in 4 files. The puzzle suite for each of the six sizes; notation
  (WCA examples, the extension, canonical spellings, refusals); the rotations; and
  the 3x3 against today's engine: same sticker numbering (54 of 54 places), all 18
  face turns identical as states and as tables, 300 seeded scrambles identical after
  every move, 300 free random sequences identical. Five deliberate breakages of the
  core were each caught by the tests and then undone.
- Not done on purpose: no move counting (the metric, K2, is still open and this step
  does not list it); no README change (Step 1.9); no cubing.js (K4 open), so for
  sizes other than 3 the independent check is internal: the picture of the pieces
  against a direct shuffle of the stickers.
- Checks: `npm test` 756 passed in 30 files (588 before, none of them edited);
  `npm run validate` exit 0, all 60 problems; `npm run build` passes, every output
  file unchanged (first load 415.82 kB), because the app does not import the core
  yet.
- Approved ("Okay, go for next step"). The owner committed the work as 9e7bddc
  ("Step 1.1"); it is recorded as
  "Stage 3 – Step 1.1: Core model and NxN descriptions (engine only)".

### 2026-10-10 – Step 1.2: Move the 3x3 track onto the core (approved)

- Go-ahead: "Okay, go for next step".
- `src/engine/layout.ts` and `src/engine/moves.ts` are now a facade. The sticker
  layout and the 18 move tables are no longer worked out there; they are those of
  the 3x3 the core builds. `src/engine/core3x3.ts` (new) holds that cube and turns a
  face turn into a core move. Everything else in `src/engine` and all of
  `src/cube3x3`, `src/problems`, the session engine, Mix and the UI are untouched:
  same API, same sticker numbering, same face-turns-only input, same metric, same
  masks, same cubejs bridge.
- The core was split in two so that the first page loads less: `src/core/frame.ts`
  (layers, sticker places, moves as sticker shuffles) and `src/core/model.ts` (the
  pieces and poses, built on a frame). The 3x3 engine uses only the frame. No
  function changed; the Step 1.1 tests pass as they were.
- The old engine is kept as a test oracle in `src/oracle/engine3x3`: the old
  `layout.ts`, `moves.ts` and `types.ts` exactly as at commit 1099209, plus a notice.
  A test checks that no file outside tests imports it and that it imports nothing
  but itself; the production bundle contains none of it.
- Tests: 12 new in `src/oracle/engine3x3/oracle.test.ts` (old against new: the 54
  stickers field for field, the 18 tables, the helpers, 300 random cubes, 300 seeded
  scrambles, and the import boundaries). The Step 1.1 comparison of the core with the
  engine now compares with the frozen copy (its import path changed), because
  comparing with `src/engine` would now compare the core with itself.
- None of the 588 Stage 2 tests was edited, not even an import path.
- Checks: `npm test` 768 passed in 31 files; `npm run validate` exit 0, all 60
  problems, output identical line for line; `git diff --stat` lists no file under
  `src/problems`; `npm run build` passes.
- Size: first load 419.82 kB, up from 415.82 kB (+4.00 kB; +1.50 kB gzipped). That is
  4.0 of the 15 kB allowed for the stage (R9). A first version that loaded the whole
  model cost 5.68 kB; the split brought it down. No new chunks; the other chunks are
  the same size.
- Played by script on the builds before and after, with the same key presses: a
  warm-up (undo-the-trigger), a pattern (checkerboard) and a multi problem
  (twin-cubes). The page text was identical at all 27 checkpoints and the 3D cube
  was identical pixel for pixel at all 27.
- One difference that cannot be seen: `rotateQuarter` used to return "minus zero"
  for some zero coordinates and now returns plain zero. The two are equal in every
  comparison the code makes.
- Approved ("go for next step"). The owner committed the work as 90088b0
  ("Step 1.2"); it is recorded as
  "Stage 3 – Step 1.2: Move the 3x3 track onto the core".

### 2026-10-10 – Step 1.3: Group toolkit (approved)

- Go-ahead: "go for next step".
- New in `src/core`:
  - `group/chain.ts`: Schreier-Sims (Knuth's incremental form): the exact number of
    rearrangements a set of moves can make, and whether one rearrangement is among
    them. Exact, no randomness. For tests and scripts only.
  - `group/toolkit.ts`: the toolkit. The puzzle is studied with its reference pieces
    held (six face centres on odd cubes, one corner on even ones). From the moves
    alone it works out the move-orbits, the invariants (a sign and a twist total per
    orbit), the classes the moves can reach, the pieces that look alike and the turns
    that cannot be seen, and from those: state counts, `isReachable` (exact states),
    `isPictureReachable` (pictures, with look-alikes), `verifyCompleteness`, and
    `randomState` (seedable, uniform).
  - `group/permutation.ts`, `random.ts` (the seeded generator, now one copy for the
    core), `testing/randomStateSuite.ts` (the random-state part of the puzzle suite),
    `testing/assemblies.ts`.
  - `geometry.ts`, `shapes/cube.ts`, `model.ts`: a puzzle now names its reference
    pieces; `poseTable` gives a move as a shuffle of all poses.
- `npm run test:slow` now exists: `vitest.slow.config.ts` runs files named
  `*.slow.ts` (one line added to `tsconfig.json` and one to `package.json`).
  `npm run counts` prints the table below with how each number was found.
- State counts, all computed. "Identical" counts every piece and every turn as
  different, with the reference held; "pictures" is what can be seen.

  | Size | Identical states | Reachable rearrangements that look solved | Pictures |
  |---|---|---|---|
  | 2x2 | 3,674,160 | 1 | 3,674,160 |
  | 3x3 | 88,580,102,706,155,225,088,000 | 2,048 | 43,252,003,274,489,856,000 |
  | 4x4 | about 7.072 x 10^53 | 95,551,488 | 7,401,196,841,564,901,869,874,093,974,498,574,336,000,000,000 |
  | 5x5 | about 5.289 x 10^93 | 18,698,417,887,260,966,912 | about 2.829 x 10^74 |
  | 6x6 | about 1.310 x 10^148 | about 8.336 x 10^31 | about 1.572 x 10^116 |
  | 7x7 | about 3.039 x 10^211 | about 1.559 x 10^51 | about 1.950 x 10^160 |

  How: identical states = arrangements per class (from the orbit sizes) times the
  number of reachable classes (from the moves). That can only be too large.
  Schreier-Sims on the same moves can only be too small. The two are equal for all
  six sizes, so both are exact. Pictures = identical states divided by the reachable
  rearrangements that still look solved. Whole-puzzle rotations are counted once by
  holding the reference; turning every layer gives exactly 24 times as many states.
- Independent checks that agree: every 2x2 state listed one by one (3,674,160); the
  sticker shuffles, a separate derivation, give the same identical-state counts for
  all six sizes; the formulas printed on Wikipedia give the same picture counts;
  Stage 2's "one in twelve" gives the same 3x3 count.
- Tests: 109 new in `npm test` (877 in all, 22 s): the chain on small groups; the
  random-state suite for each size (completeness, random states verified against
  the chain, seedable, checker against the chain on states made by turning and on
  300 random reassemblies); invariants, counts, look-alikes; and the comparison with
  the Stage 2 checker (1,000 random reassemblies with both answers occurring, 1,000
  random states, the four impossible changes). 15 in `npm run test:slow` (28 s).
  Eight deliberate breakages were tried; seven were caught, and the eighth turned out
  not to change behaviour (the lowest level of a chain is always trivial).
- One test of mine was wrong and was corrected, not the code: it compared "reachable,
  however the puzzle is held" with "in the group of the frame moves". Those differ
  when the held corner of an even cube is itself twisted. The test now asks the chain
  about all 24 ways of holding the state.
- Two things from the spike prototype were fixed on the way: its random draw from a
  chain multiplied the samples in the wrong order, and its listing of look-alike
  classes took 10 s on the 7x7 (now 0.1 s).
- Checks: `npm test` 877 passed in 34 files; `npm run test:slow` 15 passed;
  `npm run validate` exit 0, all 60; `npm run build` passes, first load 419.88 kB
  (+0.06 kB: the cube shape now names its reference). The toolkit is not in the app
  bundle. No existing test was edited.
- Approved ("Go for it"). The owner committed the work as 150f96f ("Step 1.3"); it
  is recorded as "Stage 3 – Step 1.3: Group toolkit".
- Decided with that reply, as the report had said it would be read: K2, the metric
  for cubes is the block turn metric (one block of neighbouring layers, turned by
  any amount, is one move; turning every layer is a whole-puzzle turn and counts
  0); K7, the solver for 4x4 to 7x7 is the three-pieces-at-a-time solver, labelled
  "reference".

### 2026-10-10 – Step 1.4: Solvers for 2x2–7x7 (approved)

- Go-ahead: "Go for it", with K2 (block turn metric) and K7 (reference solver for
  the big cubes) taken as recommended.
- New in `src/core`:
  - `metric.ts`: the block turn metric (`countMoves`, `simplifyMoves`). On the 3x3
    with face turns it gives the same counts as the 3x3 engine (tested).
  - `solvers/optimal.ts`: an exact solver for small puzzles (iterative deepening
    with a distance table per orbit coordinate). Of the cubes it accepts the 2x2
    and refuses the others, saying why.
  - `solvers/threeCycles.ts`: the generic solver that moves pieces three at a time.
    Its macros are found by search when it is first used; none is typed in or
    stored.
  - `solvers/cubes.ts`: one solver per cube with its label: 2x2 "optimal"; 3x3
    "near-optimal" (cubejs, unchanged, passed in from outside the core); 4x4 to 7x7
    "reference" (corners by the exact 2x2 solver on even sizes, corners and middle
    edges by the 3x3 solver on odd sizes, then wings and centres three at a time).
    Every solver checks its own answer before returning it.
  - `solvers/search.ts`: the generic shortest-solution search, with the measured
    depth limits recorded in `CUBE_SEARCH_DEPTH` (`puzzles/cubes.ts`).
  - `frame.ts`: `turnedMove` (a move carried along by a whole-puzzle turn), so that
    a puzzle handed over held any way gets moves for the way it is held.
    `model.ts`: `isSolved` is now quick enough to be a search goal (same answers).
- New `src/solvers` (outside the core, because it joins the core to cubejs):
  `service.ts` (solver by puzzle id), `node.ts` (tests and scripts),
  `solver.worker.ts` and `browser.ts` (the app: everything is solved off the main
  thread; the worker asks the page for a 3x3 solution when a solver needs one).
- `npm run solver-report` prints the measurements below.
- 2x2, every state listed with its distance (slow suite): 3,674,160 positions in
  both metrics, equal to the toolkit's count. Half-turn metric, distance 0 to 11:
  1, 9, 54, 321, 1847, 9992, 50136, 227536, 870072, 1887748, 623800, 2644.
  Quarter-turn metric, 0 to 14: 1, 6, 27, 120, 534, 2256, 8969, 33058, 114149,
  360508, 930588, 1350852, 782536, 90280, 276. Both are the lists published on
  Wikipedia ("Pocket Cube"). The solver's length equals the listed distance on
  1,000 of 1,000 random states, and on 300 more held another way round.
- Solvers, 20 random states per size, each verified by applying the solution
  (moves in the block turn metric; times in a script on an Apple M2):

  | Size | Label | Moves min / median / max | First solve | Then, median / max |
  |---|---|---|---|---|
  | 2x2 | optimal | 6 / 8 / 10 | 36 ms | 0.2 ms / 4 ms |
  | 3x3 | near-optimal | 20 / 22 / 22 | 989 ms | 46 ms / 464 ms |
  | 4x4 | reference | 148 / 163 / 175 | 182 ms | 11 ms / 32 ms |
  | 5x5 | reference | 227 / 244 / 265 | 512 ms | 45 ms / 110 ms |
  | 6x6 | reference | 400 / 449 / 475 | 929 ms | 15 ms / 18 ms |
  | 7x7 | reference | 544 / 579 / 610 | 1,649 ms | 41 ms / 107 ms |

  The first solve builds the solver's tables.
- Off the main thread, checked in a real browser through the dev server: 18 solves
  (three per size) through `solveInWorker`, the longest taking 1.9 s; a 5 ms timer
  on the page never fired more than 6 ms late. A state that cannot be reached is
  refused through the worker with a clear message. No page uses the worker yet, so
  the production build has no worker chunk yet.
- Generic search, depth that can be tried in full in under about ten seconds
  (every block move / up to how the cube is held): 2x2 7 / 10; 3x3 5 / 6; 4x4 4 / 4;
  5x5 3 / 4; 6x6 3 / 3; 7x7 3 / 3. On 40 short 3x3 scrambles it finds the same
  lengths as the 3x3 engine's search.
- Tests: 67 new in `npm test` (944 in all, 24 s), among them the solver part of the
  puzzle suite for all six sizes. 17 new in `npm run test:slow` (32 in all, 73 s).
  Of eight deliberate breakages, six were caught by failing tests, one made a
  solver loop for ever (caught as a hang), and one was a change that keeps the
  solver exact and only slows it.
- Corrections to my own work on the way: a slow test assumed a random 2x2 state is
  far from solved, which is false (no 2x2 state is further than 11 moves), so it
  now starts from a farthest state and the recorded 2x2 depth timing is a real
  measurement; the breakage that made a solver loop left its file broken until I
  stopped the run and restored it (verified, and the check was rerun with a hard
  time limit).
- Different from the spike's sketch: the 2x2 solver uses two small tables (7,227
  entries, built in 36 ms) instead of a table of all 3,674,160 states; the full
  list is used only to check it. The macros are computed at first use instead of
  being stored as data.
- Checks: `npm test` 944 passed in 39 files; `npm run test:slow` 32 passed;
  `npm run validate` exit 0, all 60; `npm run build` passes, every output file the
  same size as before (first load 419.88 kB). No existing test was edited.
- Approved ("go for next"). The owner committed the work as 20f05b7 ("Step 1.4"); it
  is recorded as "Stage 3 – Step 1.4: Solvers for 2x2–7x7".
- Decided with that reply, as the report had said it would be read: K6, the 3x3
  problem pages stay exactly as they are in Wave 1 (no drag-to-turn there); the new
  renderer is for the new puzzles and the sandbox.

### 2026-10-10 – Step 1.5: Rendering, drag-to-turn and sandbox (approved)

- Go-ahead: "go for next", with K6 taken as recommended (the 3x3 problem pages are
  left exactly as they are).
- New:
  - `src/render/PuzzleScene.ts`: the 3D view for any puzzle of the core. Two
    instanced meshes (bodies, stickers), so two draw calls whatever the size. A drag
    that starts on the puzzle turns the layer under the pointer, inner layers
    included; a drag that starts on the background moves the camera; touch uses the
    same pointer events. Nothing in it is specific to cubes except that picking
    assumes flat faces with a regular grid of sticker places.
  - `src/render/dragTurn.ts`: the arithmetic of a drag (which layer, how far, which
    whole turn it comes to rest on), kept apart from three.js and unit-tested.
  - `src/components/Puzzle3D.tsx`: the React wrapper.
  - `src/puzzles/kits.ts` and `cubeKit.ts`: loading a puzzle by id; the cube code is
    fetched only when a cube is asked for.
  - `src/dev/SandboxPage.tsx`, `sandbox.css`: the sandbox at `/sandbox?puzzle=4x4`,
    dev only: move buttons made from the puzzle's layers, a notation box,
    random-state scramble, reset, solve (in the worker, with the solver's label), a
    readout of the state, and frame times.
  - `src/core/puzzles/cubeFrames.ts`: the cube descriptions and frames, split from
    `cubes.ts` so that the first page never loads the piece model (see below).
- The 3x3 problem pages still use `CubeScene.ts`, untouched. Played by script on the
  production builds before and after (a warm-up, a pattern, a multi problem): page
  text and 3D cube identical at all 27 checkpoints, pixel for pixel. No visible
  difference in production. In development the header has one more link, "Sandbox".
- The sandbox is not in a production build: an ordinary `npm run build` contains none
  of its text, its link is absent and `/sandbox` shows "Page not found". It can be
  put into a build on purpose with `VITE_SANDBOX=1`, which is how it was measured at
  production speed.
- Checked in a real browser by script (40 checks, all passing): buttons and typed
  notation against the core's own pictures; 15 drags on three faces of a 4x4, each
  giving the expected move (inner layers included); a drag too short, a drag that
  comes back, a long drag (half turn), a drag on the background and one starting just
  beyond the cube's edge (no move); a drag after the camera has moved; a touch drag;
  scramble and solve on all six sizes; an unknown puzzle id.
- 7x7 frame times, production-speed build, headless Chrome on the GPU (Apple M2):

  | | Normal | 4x CPU throttle |
  |---|---|---|
  | 59 moves animated | 60 fps median, longest frame 16.8 ms | 60 fps, 16.8 ms |
  | 17 layers dragged | 60 fps, 16.8 ms | 60 fps, longest 50.1 ms (one 60 ms task) |
  | camera dragged 6 times | 60 fps, 16.8 ms | 60 fps, 16.8 ms |

  Two draw calls, 7,908 triangles. Target met: no frame over 50 ms unthrottled.
- Sizes. Ordinary build: first load 419.89 kB (+0.01 kB this step), other chunks
  unchanged, nothing new. Build with the sandbox: first load 420.86 kB (entry 417.39
  plus a 3.47 kB chunk it shares with the lazy pages); lazy chunks: sandbox page with
  the new renderer, the model and the toolkit 29.41 kB; cube kit 2.45 kB; solver
  worker 27.83 kB; solver client 1.32 kB; three.js 573.35 kB, shared with the
  problem pages as today.
- Found and fixed on the way: (1) the drag first followed the true circular path of
  the touched point, which near a face's edge points out of the face, so 9 of the
  drag checks picked the wrong layer; it now follows the direction along the face.
  (2) Picking accepted points up to a quarter of a piece beyond a face's edge, so a
  press near the cube's outline could land on the wrong face; it is now exact. (3) As
  first written, any build in which a lazy page used the core made the first page
  load the whole piece model as well; the split into `cubeFrames.ts` keeps it out.
- Tests: 17 new in `npm test` (961 in all): the drag arithmetic and the puzzle
  loader. The scene itself needs a browser and is covered by the scripted checks
  above, which are not part of `npm test`. Four deliberate breakages were each
  caught. No Stage 2 test was edited; three test helpers of this stage had import
  paths changed.
- Checks: `npm test` 961 passed in 41 files; `npm run test:slow` 32 passed;
  `npm run validate` exit 0, all 60; `npm run build` passes.
- Approved ("go for next"). The owner committed the work as fcf7ae6 ("Sandbox
  added"); it is recorded as
  "Stage 3 – Step 1.5: Rendering, drag-to-turn and sandbox".
- Decided with that reply, as the report had said it would be read: K1, option (b):
  each puzzle (track) has one rating, and every problem keeps its own Easy, Medium or
  Hard as a level inside its track, so no problem data is edited; K8, on puzzles
  other than the 3x3 a cycle problem's sequence "returns" when the puzzle is back in
  the identical state.

### 2026-10-11 – Step 1.6: Puzzle registry, ratings and validator (approved)

- Go-ahead: "go for next", with K1 (b) and K8 taken as recommended.
- `src/puzzles/registry.ts` (new): one entry per puzzle: name, family, the track's
  rating, WCA flag, metric, notation in a sentence, the kinds of problem the track
  allows, the solver's label, and a loader. Ratings are those of section 4: 2x2
  Easy; 3x3 to 7x7 Medium.
- Rating = track rating (`ratingOf` in `problems/types.ts`): a problem's rating is
  its puzzle's, taken from the registry, with nothing stored per problem. A
  problem's own Easy, Medium or Hard stays as its level inside its track, under the
  rules it always had. No problem data was edited; all 60 are rated Medium and keep
  their levels (21 Easy, 23 Medium, 16 Hard).
- The validator:
  - a problem's puzzle must be a track of the registry (this replaces "must be 3x3");
  - a kind must be one the track allows: match, possible and cycle everywhere;
    predict, multi and chain on the 3x3 only, with a message saying so;
  - problems on the 3x3 go through the rules they always had, unchanged;
  - problems on every other puzzle go through `src/problems/validatePuzzle.ts`
    (new), which asks the shared core: start and goal reachable (look-alike pieces
    allowed for), reference solution works, `bestKnownMoves` counted in the block
    turn metric, `provenOptimal` proven by the puzzle's exact solver (2x2) or by the
    generic search up to its measured depth, constraints, masks, what the
    description promises, and for possible and cycle problems an answer that is
    computed and never trusted from the data;
  - the summary table shows puzzle and rating, and calls the old difficulty column
    "level".
- New in the core for this: `goals.ts` (a goal picture with a mask, judged with the
  puzzle held any way or as shown; the order of a sequence) and `stateFromPicture`
  in the toolkit. `src/problems/resolvePuzzle.ts` (new) turns a problem's data into
  states and pictures of a core puzzle. The data format is the 3x3's own (scramble
  or sticker string, goal, mask), with one new optional field, `held`.
- `validate.ts` does not import the new rules: they need the core's model and
  solvers, and `validate.ts` can be imported by any page. They install themselves
  when `problems/validatePuzzle` is imported, which the validate script and the
  tests do. Without them a problem on another puzzle fails with "not checked"; it
  never passes by default.
- The 3x3 problems were also put to the core as a cross-check (in tests): all 47
  match references reach their goals in the same number of moves, the 3 possible
  problems get the same answers, and the 3 cycle problems' cubes look solved again
  exactly when the 3x3 track says.
- A consequence of K8 worth knowing before cycle problems are written for other
  puzzles: with "returns" meaning the identical state, the answer can be larger
  than what can be seen. "R U" on a 5x5 looks as it did after 105 repeats, but two
  face centres are then a quarter turn round, and every piece is back only after
  420. The summary shows both numbers when they differ.
- Tests: 73 new (1,034 in all), among them a deliberately broken fixture with its
  expected message for every new or changed rule, on 2x2, 4x4 and 5x5 fixtures.
  Eight deliberate breakages of the new rules were each caught.
- Existing tests edited, all in `src/problems/__tests__/problems.test.ts`, all for
  the registry and rating change: the "puzzle that does not exist" fixture is now
  "megaminx" (a 4x4 problem is no longer an error) and its message lists the six
  puzzles; two expected summary rows gained `puzzle: '3x3'` and `rating: 'Medium'`.
- `PUZZLES` in `problems/types.ts`, which feeds the problem list's filter, is left
  as it was, so no page changes in this step; Step 1.7 moves the filter onto the
  registry.
- Checks: `npm test` 1,034 passed in 45 files; `npm run test:slow` 32 passed;
  `npm run validate` exit 0, all 60, every row identical to before apart from the
  two new columns; `npm run build` passes. First load 421.39 kB (+1.50 kB this
  step, the registry; +5.57 kB in the stage). One new lazy chunk, the cube kit,
  8.31 kB, fetched only when a puzzle is loaded; nothing loads it yet.
- Approved ("go for it"). Recorded as
  "Stage 3 – Step 1.6: Puzzle registry, ratings and validator".
- Decided with that reply, as the report had said it would be read: tracks appear as
  a puzzle filter on the list and the gallery, with the puzzle on each card and no
  separate tracks page; Mix gets a puzzle picker, with a random state and scramble
  text on the 2x2, a random state without text on the 4x4, and random-move scrambles
  of 60, 80 and 100 moves on the 5x5, 6x6 and 7x7 (K10). K8 was left as it is.

### 2026-10-11 – Step 1.7: Puzzles in the UI and Mix (approved)

- Go-ahead: "go for it", with the decisions listed at the end of the Step 1.6 entry.
- Tracks in the UI, as decided (a filter, no tracks page):
  - the problem list's puzzle filter reads the registry (2x2 to 7x7), each row says
    its puzzle, and picking a puzzle shows that track's header: name, the puzzle's
    rating, how many problems, how moves are counted and written. A track with no
    problems yet says so and links to its Mix;
  - the gallery has puzzle chips with counts, the same header, and the puzzle on
    every card. Both keep the choice in the address (`?puzzle=4x4`);
  - every problem page says its puzzle beside its level, the 3x3's pages too.
- Pages and cards for the other puzzles (match, possible and cycle, the kinds they
  can have): `pages/PuzzleProblemPage.tsx`, `components/PuzzleCardBody.tsx`,
  `components/CubeNet.tsx` (the unfolded picture of a cube of any size, masks
  included) and `components/PuzzlePlay.tsx` (the 3D view with drag-to-turn, buttons
  for the faces and any other block a problem names, a box for typing notation, the
  3x3's keys, and the result panel). `session/puzzleSession.ts` is the attempt as a
  pure reducer, with the 3x3 session's rules: every turn recorded, undo recorded,
  counted in the block turn metric, whole-puzzle turns counted as none, allowed
  blocks and a move limit enforced. Solves, attempts and answers go to the stores
  the 3x3 uses, keyed by problem id, with the puzzle's name and notation.
- There are no real problems on these puzzles until Step 1.8, so nine dev-only
  samples (`src/dev/puzzleSamples.ts`, shown at `/samples`, never in a production
  build) exercise the pages and cards: five match (2x2, 4x4, 5x5 held as shown, 4x4
  with a mask, 7x7), two possible and two cycle. Each passes the validator, in a
  test and in `npm run validate`. Review mode has details for them too.
- Mix has a puzzle picker (`/mix?puzzle=5x5`; `/mix` alone is the 3x3). The 3x3's
  Mix is the code it was, with the picker placed above its difficulty choice. Every
  other puzzle is played by `mix/PuzzleMixView.tsx`, and its puzzles are made by
  `mix/puzzleMix.ts` in the solver worker, off the main thread:
  - Easy and Medium: a few random moves, kept only if trying every shorter sequence
    finds none that solves it, so "solvable in N moves, and not in fewer" is true.
    Easy is 2 or 3 moves on every puzzle. Medium is 4 or 5 on the 2x2 and 4x4 and
    4 on the 5x5, 6x6 and 7x7, set by how long the proof takes (measured: every
    sequence of 4 moves takes 0.4 s on the 4x4 and 4.8 s on the 5x5; of 3 moves,
    0.3 s on the 6x6 and 1.1 s on the 7x7);
  - Hard follows Regulation 4b3 (quoted in `mix/puzzleMixPlan.ts`): on the 2x2 a
    random state that needs at least 4 moves, with its scramble (the exact solver's
    shortest solution, backwards; at most 11 moves); on the 4x4 a random state that
    needs at least 2 moves, with no scramble shown and the page saying why; on the
    5x5, 6x6 and 7x7 random moves, 60, 80 and 100 of them (K10), shown as the
    scramble and written only with the WCA's own names (faces and wide turns);
  - "Show a solution" is honest about what it shows: the shortest way (proven), the
    scramble played backwards (5x5 to 7x7), or on the 4x4 the reference solver's
    answer, asked for only then (about 160 moves, labelled as correct and long).
    A solve is compared with a number only where the fewest moves are proven.
  - stats are kept per puzzle and difficulty. The 3x3's stay under the key and in
    the shape they had (`cubecode.mix.v1`, a test compares the bytes); the others
    are under `cubecode.mix.puzzles.v1`. Mix stays unranked.
- Acceptance tests (`mix/puzzleMixChecks.ts`, run on every puzzle made in
  `puzzleMix.test.ts` and, in larger numbers, `puzzleMix.slow.ts`): the start can
  be reached by turning the puzzle (the group toolkit's test); a scramble that is
  shown, read back from its text, makes exactly the start; a solution that is given
  solves it; a claimed optimum is checked again with every block move; the "at
  least N moves" rules are shown to throw states away, with states handed in on
  purpose (only 385 of the 2x2's 3,674,160 states are under 4 moves, so chance
  would never show it).
- `src/firstLoad.test.ts` (new) follows the entry file's ordinary imports and fails
  if the first page can reach the core's model, the solvers, the play pages or
  three.js. Five deliberate wrong imports were each caught.
- Small changes to shared code: the 3D view can be locked (a shown-only or solved
  puzzle is not turned by a drag); `allowedBlocks` moved from the validator to
  `resolvePuzzle.ts` so the play page reads a problem's allowed blocks the same
  way; `PUZZLES` in `problems/types.ts` is now the registry's ids; three parts of
  `AnswerProblemView.tsx` are exported for reuse; review mode loads the rules for
  the other puzzles.
- Tests: 123 new in `npm test` (1,157 in 51 files) and 16 new in `npm run
  test:slow` (48). No existing test was edited. 31 deliberate breakages (26 of the
  new logic, 5 of the first-load rule) were each caught by a test.
- In a browser (headless Chrome): 100 checks against the dev server (filters,
  picker, Mix on all six puzzles including solving by typing the scramble
  backwards, the 4x4's solution from the worker, stats and storage, the samples
  solved by dragging, typing, buttons and keys, possible and cycle answers) and 16
  against the production build (what each page fetches, the worker, dev-only parts
  absent). Before and after builds compared: three 3x3 problems play identically
  (page text at 27 checkpoints, the 3D picture pixel for pixel at 27 of 27), and
  each page differs only by what this step adds.
- Checks: `npm run validate` exit 0, the 60 problems' output identical to before,
  15 samples (6 + 9) ok, about 1 s; `npm run build` passes. First load 424.74 kB,
  now in three files (+3.35 kB this step; +8.92 kB in the stage, of 15). Mix makes
  a puzzle in about 0.1 s (Hard) to 0.9 s (7x7 Medium) in the production build.
- Not in this step: the README (Step 1.9); the Algorithm panel and saved
  algorithms on other puzzles (the result panel there lists and replays your
  moves, without Save); still 3D pictures on cards of other puzzles (they show the
  unfolded cube only).
- For Step 1.8: 6.08 kB of the first-load allowance is left, and problem text is
  in the first load today (the list page imports every problem). Starter sets for
  five puzzles will not fit unless their text is loaded per track.
- Approved ("GO for it"). The owner committed the work as 152b462 ("Pre-commit
  before adding new cubes , Step 1.7"). Recorded as
  "Stage 3 – Step 1.7: Puzzles in the UI and Mix".

### 2026-10-11 – Step 1.8, first part: starter sets proposed (approved with changes)

- Go-ahead: "GO for it". As the step says, the list comes first, without code; no
  project file but this log was changed.
- Proposed: 23 problems, numbered 61 to 83, ids starting with the puzzle's id.
  Every figure below was computed with throwaway scripts; in the build each one is
  proven again by the validator.

  | # | puzzle | title | kind | level | start | reference and claim |
  |---|---|---|---|---|---|---|
  | 61 | 2x2 | Three Turns Away | match | Easy | three turns chosen by hand | taken back; exact solver proves 3 |
  | 62 | 2x2 | Six Moves, Proven | match | Easy | seeded: first state that needs exactly 6 | exact solver, proven |
  | 63 | 2x2 | Repeat Two Turns | cycle | Medium | sequence R U | answer computed (15) |
  | 64 | 2x2 | Two Swapped Corners | possible | Medium | stickers: two neighbouring corners exchanged | computed: possible; exact solver's 10 moves |
  | 65 | 2x2 | A Random 2x2 | match | Hard (note) | seeded random state | exact solver, proven (9 or 10) |
  | 66 | 4x4 | Wide and Inner Layers | match | Easy | three moves chosen by hand | taken back; search proves 3 |
  | 67 | 4x4 | Five Moves, Proven | match | Easy | seeded: first state that needs exactly 5 | scramble backwards; search proves 5 |
  | 68 | 4x4 | A 2x2 Inside | cycle | Medium | sequence Rw Uw | answer computed (15, as on the 2x2) |
  | 69 | 4x4 | One Flipped Edge | possible | Hard (note) | stickers: one edge pair the wrong way round | computed: possible; 15-move sequence, verified |
  | 70 | 4x4 | A Random 4x4 | match | Hard | seeded random state | reference solver, about 160 moves, not proven |
  | 71 | 5x5 | Three Moves Away | match | Easy | three moves chosen by hand | taken back; search proves 3 |
  | 72 | 5x5 | Four Moves, Proven | match | Easy | seeded: first state that needs exactly 4 | scramble backwards; search proves 4 |
  | 73 | 5x5 | The Middle of an Edge, Flipped | possible | Medium | stickers | computed: impossible |
  | 74 | 5x5 | The Ends of an Edge, Swapped | possible | Medium | stickers | computed: possible; reference solver's solution |
  | 75 | 5x5 | A Scrambled 5x5 | match | Hard | 60 seeded random moves | the scramble backwards, not proven |
  | 76 | 6x6 | Three Moves Away | match | Easy | three moves chosen by hand | taken back; search proves 3 |
  | 77 | 6x6 | Four Moves, Proven | match | Easy | seeded | scramble backwards; search proves 4 |
  | 78 | 6x6 | Centres Exchanged | possible | Medium | stickers: top and bottom centres exchanged | computed: possible; reference solver's solution |
  | 79 | 6x6 | A Scrambled 6x6 | match | Hard | 80 seeded random moves | the scramble backwards, not proven |
  | 80 | 7x7 | Three Moves Away | match | Easy | three moves chosen by hand | taken back; search proves 3 |
  | 81 | 7x7 | Four Moves, Proven | match | Easy | seeded | scramble backwards; search proves 4 |
  | 82 | 7x7 | Centres Exchanged | possible | Medium | stickers: the same picture as 78 | computed: impossible |
  | 83 | 7x7 | A Scrambled 7x7 | match | Hard | 100 seeded random moves | the scramble backwards, not proven |

- Decisions asked with the list, each with a recommendation:
  - A. Problems of the new tracks are loaded per track, not with the first page
    (measured: 30 of the 60 problems are 65 kB of the first load, about 2 kB each,
    and 6.08 kB of the allowance is left).
  - B. A cycle problem may not look solved before every piece is back (a validator
    rule); the two proposed have 15 both ways.
  - C. A full solve on every puzzle, the 6x6 and 7x7 included.
  - D. The dev samples that the new problems make redundant are removed.
- One remembered sequence failed in the scratch check: the 4x4 "one flipped edge"
  sequence written with wide turns (Rw, Lw) does not fix the flipped pair. Written
  with single inner layers (2R, 2L) it does, and that is the candidate proposed.
- Approved with changes (the owner's reply is kept as written under Step 1.8 in
  section 5). The loading change becomes its own step, 1.8a, done first and stopped
  for review: a small generated index of every problem in the first load, full data
  loaded only when needed for every track including the 3x3, and loading that does
  not depend on the id format, so the proposed id rule is dropped. The 23 problems
  are Step 1.8b, with B and D approved, C kept with no move target where the
  reference is the scramble reversed, and three more requirements (what "proven"
  is judged against, impossible answers naming their invariant, titles).

### 2026-10-11 – Step 1.8a: Problem index and lazy problem data (approved)

- Go-ahead: the owner's reply to the proposed list, kept as written under Step 1.8.
- Measured first, with a new dev script, `npm run bundle-report`
  (`scripts/bundle-report.ts`): it makes a production build with source maps in a
  temporary folder and gives every byte of every script to the source file it came
  from. No dependency was added; the approved analyser was not needed. Today's
  first load, 424.74 kB: React 218.75, problem data 117.94, router 38.30,
  components and pages 14.86, 3x3 toolkit 7.61, storage, sessions and puzzles 5.91,
  3x3 engine 5.19, shared core 4.58, problem code 3.95, the rest 7.65. The 3D
  renderer (three.js, 593 kB) and the solver were already fetched later; of the
  renderer only the still pictures (1.51 kB) and of the solver bridge nothing was
  in the first load.
- The problem index: `src/problems/problemIndex.ts`, generated by
  `npm run problem-index` from the problem files, one short row per problem (number,
  id, title, a code for puzzle, kind and level, the tags in the problem's own
  order, and the reference length the list shows). 60 problems are 3.01 kB of the
  first load, about 50 bytes each. `npm run build` writes it first, and a test
  fails if the file is not exactly what the problem files give.
  `problems/catalog.ts` is what pages read: `PROBLEM_INDEX`, `summaryOf(id)`.
- Lazy data: a track's problems are one file (`problems/tracks/3x3.ts`), fetched by
  `problems/load.ts` when a problem of that track is first wanted, then kept.
  Which track a problem is in comes from the index; nothing reads it off the id.
  `problems/index.ts` still gives the whole set to the validator, scripts and
  tests, and no page imports it.
- Per track, not per problem, by measurement (a scratch build of each): per problem
  the first load is 5.5 kB larger (317.86 against 312.38 kB: a table of 60 file
  names, growing with every problem), and the gallery needs 60 requests and 59 kB
  gzipped instead of 1 request and 26 kB. What per track costs is 26 kB gzipped
  (118 kB raw) once, on the first problem page of a visit, where the 3D renderer
  is fetched anyway; after that Next and Previous fetch nothing.
- Pages: the list, its filters and its search use the index only and are complete
  on first render. A problem page shows the title (from the index) and "Loading
  the problem…" until its track is here; an address that is no problem says so at
  once, with nothing fetched. The gallery shows its headings, counts and filters
  at once and "Loading the pictures…" until the data is here. If a fetch fails the
  page says so and offers to reload (a browser does not fetch a failed script a
  second time for the same page, so "try again" inside the page cannot work).
- No problem file, validator rule or behaviour of the 3x3 pages changed; app files
  that imported the whole set now import the specific module they need.
- Tests: 50 new (1,207 in 54 files): the index is up to date and a stale one is
  noticed; rows survive writing and reading; every problem can be fetched by id
  and an unknown id fetches nothing; the first page, and each page fetched later,
  cannot reach problem data by an ordinary import; the source-map reading behind
  the bundle report. 21 deliberate breakages were each caught. One existing test
  file was edited, `src/firstLoad.test.ts` (from Step 1.7): it expected the whole
  set in the first load, which this step deliberately ends.
- In a browser: the builds before and after compared (four problems played the
  same at 30 of 30 checkpoints, text and pixels; 25 pages identical, the gallery's
  60 pictures included); 29 checks of what is fetched when, loading states, direct
  links, failure and reload; the 100 checks of Step 1.7 again on the dev server;
  review mode of the gallery (60 of 60 pass).
- Checks: `npm test` 1,207 passed; `npm run test:slow` 48 passed; `npm run
  validate` exit 0, output identical to before; `npm run build` passes.
- First load: 424.74 kB before, 312.54 kB after (124.45 and 100.70 kB gzipped), in
  five files. 312.54 kB is the new baseline for R9.
- Next savings seen, not implemented: React itself (218.74 kB, 70% of what is
  left; not measured, a replacement needs a new dependency); the router (38.29 kB,
  about 36 kB with a small one of our own; estimate); loading the gallery route on
  demand (34.55 kB, measured in a scratch build: 277.99 kB).
- Approved ("Go for it"). The owner committed the work as 5bd4dc9 ("Step 1.8a").
  Recorded as "Stage 3 – Step 1.8a: Problem index and lazy problem data". The
  first load of 312.54 kB is the baseline for R9 from here on.

### 2026-10-11 – Step 1.8b: Starter sets for 2x2, 4x4, 5x5, 6x6, 7x7 (approved)

- Go-ahead: "Go for it", after Step 1.8a, for the approved list with the owner's
  additions (kept as written under Step 1.8).
- 23 problems, numbers 61 to 83: 2x2 (61–65), 4x4 (66–70), 5x5 (71–75), 6x6
  (76–79), 7x7 (80–83). Files in `src/problems/data/<puzzle>/`, one track file per
  puzzle in `src/problems/tracks/`, each fetched when first wanted (Step 1.8a).
  The list is the proposed one; nine titles gained their puzzle (below).
- How they were made: `scripts/starter-recipes.ts`, run and compared with the
  files by `npm run starter-problems` and by a test. Warm-ups are three moves
  chosen by hand; short scrambles, random states and random-move scrambles come
  from seeds ("the first seed, counting from the problem's number, that gives
  what is wanted": 62, 65, 67, 70, 72, 75, 77, 79, 81 and 83 all took their own
  number); positions are the solved cube with named stickers recoloured; cycle
  answers are worked out. One sequence came from memory: the 15 moves of problem
  69, which validation proves against a position built from stickers.
- What the validator now also checks:
  - B: a cycle problem on these puzzles must be solved again exactly when every
    piece is home (`solvedAfter` equal to the order). "R U" on a 5x5 is refused
    (solved after 105, home after 420); the dev sample that showed it is gone,
    and the cycle page asks one plain question.
  - C: `target: 'none'` on a match problem: the reference is only proof that the
    start can be solved. No move target is shown (list, card, page, result), and
    it is never called best known. Refused where the reference could be
    compared with the shortest solution (within the search's reach, or on the
    2x2 at any length). Used by 75, 79 and 83 (the scramble reversed) and also
    by 70, whose reference is the 4x4 "reference" solver's 175 moves.
  - An impossible position must name the rule it breaks (`breaks`), in the
    checker's words. `brokenInvariants` in the core's toolkit works it out: the
    smallest set of invariant numbers that would have to differ, or "the pieces
    that are held still" when no way of holding the puzzle puts them in place.
    73 breaks the total twist of the 12 pieces with 2 stickers (the flip of the
    middle edges); 82 breaks the 6 pieces with 1 sticker that are held still
    (the fixed face centres). The page shows the checker's sentence under the
    explanation.
  - Titles: every title on the site is different (`validateTitles`, run by
    `npm run validate` over every track; the choice was unique titles, not the
    puzzle beside each title). It is a check of its own: adding it to
    `validateSet` changed what four Stage 2 tests see, so it was taken out again.
- "Proven" is proven by the judge's own rule: the validator's search and the page
  use the same goal test (`resolvePuzzleMatch(...).isGoal`), and Mix uses the same
  solved rule. Tested with a 4x4 that looks solved while centre pieces are away
  from home (R U done 105 times): the judge calls it solved, the proof finds
  three moves from three moves away, a search that wanted every piece home finds
  none. All eleven proven claims (61, 62, 65, 66, 67, 71, 72, 76, 77, 80, 81) are
  proven again in `npm run test:slow` with every block move.
- `PROBLEMS` keeps its Stage 2 meaning, the 3x3 track's 60 problems, which that
  stage's tests rely on; `ALL_PROBLEMS` is every track (83) and is what the
  validate script, the index and the loader use.
- D: the dev samples are down to two (a goal held as shown, a masked goal).
- Tests: 133 new in `npm test` (1,340 in 58 files) and 12 new in `npm run
  test:slow` (60). No Stage 2 test was edited. Five of this stage's own test
  files were updated for the deliberate changes (83 problems and six tracks; the
  named rule; the cycle rule; two samples). 27 deliberate breakages are each
  caught. Three of the first 26 slipped through: two showed gaps in the tests
  (now closed) and one a branch that could never matter (removed).
- In a browser: 60 checks of the new problems on the production build (every
  played problem solved by typing its reference; the four with no target show
  none and never say "best known"; every answered problem answered right and
  wrong; one fetch per track); the 29 loading checks of Step 1.8a; the Step 1.7
  checks brought up to date (96); review mode shows 83 of 83 passing. Before and
  after builds: four 3x3 problems play identically (30 of 30 checkpoints), 15
  pages are identical, and the only differences are the totals (60 to 83) and a
  Next link on problem 60.
- Checks: `npm run validate` exit 0, all 83, 4.7 s (0.6 s before); `npm run build`
  passes. First load 314.13 kB (+1.59 kB over the 312.54 kB baseline: the 23
  index rows and five loaders). New files fetched on demand: the five tracks, 8
  to 10 kB each.
- Not in this step: the README (Step 1.9).
- Approved ("go for it"). The owner committed the work as 2801ee2 ("New cubes
  in"). Recorded as "Stage 3 – Step 1.8b: Starter sets for 2x2, 4x4, 5x5, 6x6, 7x7".

### 2026-10-11 – Step 1.9: Wave 1 gate (approved)

- Go-ahead: "go for it", after Step 1.8b.
- Up to the review, no code changed in this step; the one file changed was
  `README.md`. The removal of the old engine came after approval (below).
- The gate, item by item:
  - Every existing 3x3 test passes on the new core. Stage 2 ended at commit
    05d230a with 26 test files; all 26 exist today and pass, 588 tests. Since
    then one of them was edited, `src/problems/__tests__/problems.test.ts` (5
    lines added, 1 removed, all in Step 1.6: the unknown-puzzle message, and
    `puzzle` and `rating` in two summary rows). No import path needed changing.
  - The 2x2 optimal solver is verified. `npm run test:slow` lists all 3,674,160
    positions with their distances (by distance from 0 to 11: 1, 9, 54, 321,
    1847, 9992, 50136, 227536, 870072, 1887748, 623800, 2644) and the solver's
    answer has the listed length on 1,000 random positions and on 300 held
    another way. Run again today with `npm run solver-report`: the same numbers.
  - 7x7 drag-to-turn is smooth, measured again. On a build at production speed
    (Apple M2, headless Chrome, ANGLE Metal): 60 moves played, 17 layers dragged
    (17 of 17 turned) and the view dragged round all ran at a median of 16.7 ms
    a frame (60 a second), longest frame 16.8 ms, no main-thread task over
    50 ms, two draw calls; the same with the processor slowed four times. On the
    real page of problem 83 in the production build, 100 moves played and the
    view dragged: the same figures. Not measured: a phone (touch was tested by
    emulation only), and frame rates above the screen's 60.
  - The puzzle suite passes for 2x2 to 7x7: 27 tests a puzzle in `npm test` (13
    on moves, notation and pictures, 10 on random positions, 4 on the solver),
    and `npm run test:slow` (60 tests: every 2x2 position, 20 random positions
    solved on each cube, the search depths, Mix at every level, the eleven
    proven problems). One clause of R10 is met only for the 3x3: an independent
    implementation to compare with. The other cubes have none installed
    (cubing.js, question K4, is still open); their checks are internal.
  - The size budget holds: first load 314.13 kB (101.19 kB gzipped), 1.59 kB
    over the 312.54 kB baseline, of the 15 kB allowed. It was 415.82 kB when the
    stage began.
  - The README covers the model, how to add a puzzle, notation per puzzle,
    metrics, and solvers with their labels, in a new section "The puzzles: one
    model"; and the rest of it was brought up to date (the other cubes on the
    page, Mix per puzzle, the layout and layers, tracks, a problem on another
    cube, the validator's rules for the other cubes, the problem index and the
    first load, review mode and the sandbox, storage). Every figure in it was
    read from the code or printed by a script today.
- The old 3x3 engine (`src/oracle/engine3x3` and the two test files that use
  it: 495 lines, 19 tests, nothing in the build): proposed for removal, not
  removed. Evidence gathered for the decision: ten deliberate breakages of the
  code the 3x3 gets its numbering and move tables from (six in the shared core,
  four in the 3x3's own layout file). The oracle's tests caught 10 of 10, and so
  did the Stage 2 tests without it, mostly through their comparison with cubejs
  (18 moves and 300 random sequences). One breakage was caught by only 2 of the
  588 Stage 2 tests; the puzzle suite catches that one widely (36 tests).
- A slip of mine: the first run of that experiment had no hard time limit, and
  one breakage made a Stage 2 test file run without end; it sat for an hour
  before I stopped it. The changed source file was put back and the working tree
  checked (only `README.md` differs from the last commit). The run was repeated
  with a limit.
- Checks, before the removal below: `npm test` 1,340 passed in 58 files (26 s);
  `npm run test:slow` 60 passed in 4 files (74 s); `npm run validate` exit 0, all
  83 problems and 8 samples, 4.9 s; `npm run build` passes; `npm run
  problem-index -- --check` and `npm run starter-problems` report nothing stale.
- Left for the owner at the gate: whether to remove the old engine; whether the
  3x3 keeps its own code path (D.4); cubing.js as a dev-only oracle (K4);
  `CLAUDE.md`, which still describes Stage 2 (text proposed in the report).
- Approved on 2026-11-09: "Giving you permission to finish everything, evaluate
  and get done. I will implement my "Own" changes later". Taken as approval of the
  gate report and of its proposals. Done after it:
  - The old 3x3 engine is removed: `src/oracle/engine3x3` (four files and its
    test file) and `src/core/puzzles/cube3x3.differential.test.ts`, 495 lines and
    19 tests. The 3x3's comparison with an independent implementation is now the
    Stage 2 cross-check with cubejs (`src/cube3x3/crossCheck.test.ts`); the
    README says so.
  - The 3x3 keeps its own code path (D.4): nothing to change.
  - Not decided, so not done: cubing.js as a dev-only oracle (K4) needs an
    explicit yes under R12. `CLAUDE.md` is left to the owner (R14), as the
    message says.
  - A stray `# CubicsCode` heading at the end of the README, there since the
    first commit, is removed.
  - Checks after the removal: `npm test` 1,321 passed in 56 files (19 fewer
    tests, all of them the removed ones); the 26 Stage 2 files 588 passed;
    `npm run test:slow` 60 passed; `npm run validate` exit 0, all 83; `npm run
    build` passes; first load 314.13 kB, unchanged.
  - Committed as "Stage 3 – Step 1.9: Wave 1 gate". Wave 1's gate has passed.
    Wave 2 is not started: it waits for the owner's go-ahead, and its Step 2.1
    asks the owner to confirm the 3x3x2 cuboid (R6).

### 2026-11-09 – Optimization: a smaller first page (approved)

- Asked for by the owner after the Wave 1 gate: "Now, optimize". Not a step of the
  plan; done as one, and nothing of Wave 2 is started. The three biggest
  first-load savings named in Step 1.8a were the starting point.
- First load: 314.13 kB (101.19 kB gzipped, five files) before, 245.07 kB (76.65
  kB gzipped, two files) after: 69 kB less, 22%. React (219 kB) is now nine
  tenths of it.
  - The router is the site's own (`src/router/`): about 3 kB where react-router
    was 38 kB. `react-router-dom` is removed from the dependencies (with
    `react-router`, `cookie` and `set-cookie-parser`, which only it used; the
    lock file loses those four entries and nothing else). It keeps react-router's
    behaviour: navigations are transitions, a link to the page already shown
    replaces the history entry, only plain left clicks are taken over, NavLink's
    active rule. Checked once against react-router itself while it was still
    installed: 629 cases of route choice, page parameters and active links; all
    that the app sees agreed (the 4 differences were in react-router's
    lower-level `matchPath`, which decodes nothing by itself). 15 tests keep it.
  - The gallery is no longer in the first load. It is fetched once the list is on
    screen and the browser is idle, so opening it stays as quick as before.
  - three.js is a file of its own (`vite.config.ts`), so a browser keeps it when
    only the site's code changes, and the pages of the other cubes no longer
    fetch the 3x3 page's code with it. Its size is unchanged (573 kB): the
    renderer needs most of the library.
- One addition for safety: a page whose code does not arrive used to blank the
  whole site (the problem and Mix pages already, the gallery now too). It now
  shows the existing "Reload the page" notice under the header, and the other
  pages keep working (`PageBoundary` in `src/App.tsx`).
- Browser checks, the build before against the build after: 86 of 86
  observations the same (17 addresses opened directly, including odd ones;
  moving around with the nav, links, Back and Forward; history entries; Cmd-click;
  the list's filters and search; Mix's picker; no console errors). On a slow
  connection (1.44 Mbit/s, 562 ms round trip, empty cache): the list appears
  about 0.17 s sooner (1.85 s to 1.68 s); the gallery opens in about 0.06 s as
  before; a 3x3 problem in about 1.55 s as before; no "Loading…" flash anywhere.
- Edited existing tests: `src/firstLoad.test.ts` (Stage 3's own), for the
  deliberate change: the gallery, its cards, the still pictures and the problem
  loader moved from "in the first load" to "fetched later", and the router was
  added to what the first load must contain. No Stage 2 test was edited.
- Checks: `npm test` 1,340 passed in 57 files; the 26 Stage 2 files 588 passed;
  `npm run test:slow` 60 passed; `npm run validate` exit 0, all 83; `npm run
  build` passes.
- Not done, needs the owner: React itself (219 kB) could be replaced by a much
  smaller library such as Preact, but that is a new dependency (R12). Fetching
  three.js while idle on the list would make the first problem page open about
  1 s sooner on a slow connection, at 150 kB gzipped for every visitor.
- Approved on 2026-12-01 ("Commit the stage-3 optimization first"). Recorded as
  "Stage 3 – Optimization: a smaller first page".

### 2026-12-13 – Stage 3 on GitHub Pages: the router under /CubicsCode/, and main merged in

- The site's own router (the optimization above) did not know the path the
  site is served from, which main gained on 2026-12-06 with the Pages
  workflow. `<BrowserRouter basename>` now takes it (`src/router`): the
  address bar and the links' `href` have it, pages and routes do not. At "/"
  nothing changes.
- main merged into stage-3. One conflict, `vite.config.ts`: both sides had only
  added settings (the base path and 404.html; three.js in its own file), and
  both are kept. The owner's commit "New cubes in" (2801ee2) was already in
  both branches, unchanged, so it needed nothing.
- The build for `/CubicsCode`, served as Pages serves it, walked in Chrome:
  links, Back and Forward, a refresh on a problem, addresses opened directly,
  10 problems, Mix; every link under the site path, no errors.
- Checks: `npm test` 1,346 passed; `npm run validate` exit 0, all 83; `npm run
  build` passes, no hand-mode file in it. New tests: 4 in
  `src/router/paths.test.ts`. No existing test edited.
