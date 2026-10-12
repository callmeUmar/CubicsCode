# CubeCode – Stage 2 plan: finish Phase 1, build Phase 2 (about 60 problems)

This file is the working agreement for Stage 2. It holds the rules, the
definitions, the data model and the step list as given by the project owner,
followed by a progress log that gets one dated entry per finished step.

"Step 0" (gallery, `npm run validate`, bestKnownMoves/provenOptimal, README) was
finished before this stage. Stage 2 has its own step numbers. Exactly ONE step is
done per go-ahead from the owner, followed by a stop.

## A. Rules for every step

**A1. One step at a time.** Do only the step the owner names. Don't start, scaffold
or "prepare" the next one, even if it looks small. If a step turns out much bigger
than described, or the plan looks wrong for this codebase, stop and tell the owner
instead of improvising.

**A2. No sequence from memory is trusted:** not the assistant's, not the owner's, not
any in this plan. The few sequences and numbers below are problem definitions or
claims to be checked, not facts. A remembered sequence is a candidate. It becomes
problem data only once `npm run validate` proves it does what the problem says.

- Named algorithms: start from the standard sequence; validation must prove it
  against a start built independently of it (see Step 8).
- Patterns: the goal is a sequence applied to solved; the reference solution comes
  from the solver.
- Masked goals: references come from the existing search (findShortestSolution) or
  from a construction that validation verifies by applying it.
- Cycle orders, invariant answers, predict answers: computed by the engine, never
  typed in.

**A3. Never make validation pass by changing intent.** If a candidate fails, do not
edit the goal picture, mask, effect description, expected answer, or a validator
check to fit it. You may try standard repairs (adding U, U' or U2 before or after;
the mirror; another known version; the solver's output) and use one that verifies.
List every such repair under "Corrections" in the stop report: original,
replacement, how verified. If nothing verifies, leave the problem out and report it.

**A4. Face turns only.** Stored sequences and user input use U D L R F B with ' and 2.
No slice moves (M E S), wide moves or rotations (x y z). If a known algorithm uses
them, use a face-turn-only version (validation checks it) or the solver's output. Do
NOT hand-translate slices or rotations into face turns; that is where subtle errors
come from. List every algorithm where this applied.

**A5. Fixed starts.** Every problem start is hard-coded, or generated once by a seeded
script whose output is hard-coded (record script and seed in provenance). Nothing is
random at runtime except MIX.

**A6. Layers.** The engine (src/engine) has no React and imports nothing from problem
data or UI. Problem data is data plus calls to engine builders. The UI imports both.
3x3-only code (cubie model, invariants, cubejs bridge) lives in a clearly
3x3-specific module. Don't add new hard-coded 54s or 3s outside it. Every problem
declares `puzzle`. (Decision 5: the new code goes in its own 3x3 folder; the existing
engine stays as it is apart from the additions the steps require.)

**A7. Tests.** All existing tests keep passing. Edit an existing test only if the step
deliberately changes the behaviour it covers, and list each one in the report. Every
new engine function gets unit tests. Every new validator check gets a test with a
deliberately broken fixture that makes it fail with the expected message. If
`npm run validate` takes more than about 2 minutes, report it and propose a fix.
Never skip checks to save time.

**A8. Scope.** No new runtime dependencies without asking first. Nothing from Phases
3–5: no backend, accounts, leaderboards, streaks, discussion, daily challenge, other
puzzles, NxN refactor. No unrelated refactors or restyling.

**A9. Git.** Work on a branch named `stage-2`. Don't commit until the owner approves
the step. Then commit it as one commit: "Stage 2 – Step N: <name>". Never push, never
rewrite history.

**A10. Writing for users.** The audience is STEM students who may never have held a
cube. Titles may use names like "T-Perm", but descriptions and hints explain any
cubing term (PLL, F2L, AUF, commutator, ...) in one plain clause, or avoid it. Hints:
tier 1 is a nudge, tier 2 a method, tier 3 close to the answer. Problems are hard
because of the thinking, never because of padding.

**A11. Stop report.** Every step ends with this report, written so that someone who
isn't a cuber can review it. Then stop and wait.

1. Done: what changed, one line per file or area.
2. Deviations: anything not done as written, and why.
3. Checks: `npm test` (passed now / before), `npm run validate` (exit code, summary
   table, runtime), `npm run build`.
4. Edited existing tests, with reasons.
5. Provenance (content steps): table of
   number | id | title | kind | item (start/goal/reference/...) | source |
   verified by | provenOptimal.
6. Corrections: every remembered sequence or value that failed, as
   original -> replacement (or "dropped"), plus the check that now proves it.
7. Needs your eye: specific problem ids or screens, and what to look at.
8. Review: what to open in /gallery?review=1 (or elsewhere) for this step.
9. Next: the name of the next step. Confirm you have not started it.

Also append a dated entry to the progress log at the end of this file.

## B. Definitions

**Move count:** half-turn metric. R, R' and R2 each count 1. A run of consecutive
turns of the same face made by the user counts 1 in total (R then R = one move, like
R2), even if the run cancels out. This is what the counter shows and what is compared
with bestKnownMoves and maxMoves. Stored references never contain consecutive
same-face turns, so their length is in the same metric.

**Provenance** is recorded per problem, per item (start, goal, reference, options,
...). Each item gets one of these values:

| value       | meaning                                                       |
| ----------- | ------------------------------------------------------------- |
| memory      | typed from memory; must also say how it was verified          |
| solver      | cubejs output                                                 |
| search      | findShortestSolution output (proven optimal)                  |
| constructed | produced by a script (name + seed)                            |
| computed    | derived by the engine at validate or run time                 |
| legacy      | existing problems whose origin is unknown                     |

**Layer convention:** the first layer is built on D. Last-layer algorithms act on U,
as in standard notation.

**Colour scheme (Decision 1, from Step 3 on):** U yellow, D white, F green, B blue,
R orange, L red. This is the standard scheme (white U, green F, red R) with the whole
cube turned by z2, so the first layer on D is white and the last layer on U is yellow.
The code has used this scheme since Step 3.

**Numbering:** existing problems keep their numbers. New problems get the next
numbers in the order they are added. Ids are stable kebab-case slugs.

## C. Data model v2 (introduced in Step 3, used by later steps)

**Common fields:** id, number, title, puzzle ("3x3" is the only valid value for now),
kind, difficulty, difficultyNote?, tags (one or more skill tags), description, hints
(3 tiers), provenance.

**Skill tags.** Closed set, exact strings: "Warm-up", "Visualize", "Patterns",
"Decompose", "Build a tool", "Impossible or not?", "Cycles", "Work backwards",
"Shortest path".

**Start:** either a scramble (face turns applied to solved) or an explicit 54-sticker
state. Exactly one of the two.

**Kinds:**

- **match:** start; goal + mask; reference; bestKnownMoves; provenOptimal?;
  constraints?
- **predict:** start (usually solved); sequence; 4 options in a fixed, stable order,
  each defined as a sequence. The correct option is the one whose picture equals the
  sequence's result, found by the engine. There is no typed answer index.
- **possible:** position (stickers; may be unreachable); answer
  (possible/impossible); explanation; a reference solution is required when the
  answer is "possible".
- **cycle:** sequence. The answer (how many repeats return the cube to solved) is
  computed by the engine and never stored.
- **multi:** cubes (each: start, goal + mask, optional viewFace = which face points
  at the viewer, default F); moveMode "shared" (one move list turns every cube) or
  "independent" (each cube gets its own moves); reference: one list if shared, one
  per cube if independent.
- **chain:** start; stages (each: title, goal + mask); one reference per stage. Stage
  N+1 continues from whatever state the user reached when stage N's goal was first
  met. Scored on total moves.

**Constraints** (any kind that has moves): allowedMoves is a list of faces, e.g.
["R","U"], meaning every turn of those faces is allowed; maxMoves.

**Difficulty rules:**

| kind            | measure                                                  | rule                               |
| --------------- | -------------------------------------------------------- | ---------------------------------- |
| match           | bestKnownMoves                                           | Easy <= 8, Medium 9-14, Hard >= 15 |
| multi           | reference length (shared) / sum over cubes (independent) | same                               |
| chain           | sum of stage references                                  | same                               |
| predict         | sequence length                                          | Easy <= 3, Medium 4-6, Hard >= 7   |
| possible, cycle | none                                                     | set by hand; difficultyNote required |

Any kind may break its rule with a difficultyNote, as today.

## Decisions after Step 1

Recorded 2026-10-08. Step 1's recon found six places where the plan and the code
disagree. The owner decided each one as follows; the affected steps below carry a
matching "Decision N" note.

**Decision 1 – Colours (do in Step 3, report it there).** Yellow on U and white on D,
as a whole-cube z2 turn of the standard scheme, not a U/D colour swap: F keeps green,
B keeps blue, and the R and L colours swap too. Result: U yellow, D white, F green,
B blue, R orange, L red. Swapping only U and D would make a mirror-image cube that
does not exist.

- Add a test that the new scheme is the standard scheme (white U, green F, red R)
  turned by z2.
- Existing problems that must move to the other side (White Cross and First Layer,
  onto D) are either rebuilt, or their moves are relabelled mechanically through z2:
  U<->D, R<->L, F and B unchanged, turn directions unchanged.
- Never hand-edit pictures.
- Afterwards validate must pass and review mode must show the white cross on D.

**Decision 2 – cubejs in the browser (Steps 6 and 13).** Approved as a runtime
dependency. Load it only through a dynamic import where it is needed, never in the
initial bundle, and show the build output to prove it. If solver initialisation
freezes the page noticeably, run it in a Web Worker. Report timings.

**Decision 3 – Proof limit 7 (do in Step 3).** A 7-move reference counts as proven
optimal when the exhaustive search of every sequence up to 6 moves finds nothing
shorter, so no depth-7 search is needed. If a depth-7 search is wanted anyway, report
its timing first. Add a test that the search's pruning of redundant sequences loses
no states: for depths up to 4, pruned and unpruned search reach the same set of
states.

**Decision 4 – Sune, A-perm and T-perm starts (Step 3 note, Step 8 rebuild).** Their
starts are built from the algorithm itself. In Step 3 set their provenance note to
"start built from the algorithm itself; independent check pending Step 8". In Step 8
rebuild their starts with the effect builder. If the rebuild changes a start or shows
that an algorithm is wrong, report it under Corrections.

**Decision 5 – A6 reading.** New cubie, invariant and cubejs code goes in its own 3x3
folder. The existing engine stays as it is, apart from the additions the steps
require. Keep exactly one sticker <-> cubejs facelet conversion: the new folder
reuses the existing one instead of writing a second.

**Decision 6 – "View solution" (do in Step 2).** Keep it next to the Algorithm
button, labelled so the two are clearly different (one shows the reference solution,
the other shows the user's own moves). Record in the attempt whether the solution
was viewed before the goal was reached, so a later phase can treat those attempts as
assisted. Nothing else about it changes.

## Notes after Step 6

Recorded 2026-10-09, when the owner approved Step 6. Each note is repeated in the
step it concerns.

- **Step 8, effects.** Write each effect in plain physical terms and state twists
  and flips explicitly: "all four corners keep their top colour on top" for
  permutation-only cases; which corners twist which way for Sune, Anti-Sune and
  Twist two corners. If an algorithm fails only on orientation, report it under
  Corrections; don't rewrite the effect to fit.
- **Steps 12 and 13, short cases.** Short cases (Optimal or bust, MIX Easy and
  Medium, and S for Twin cubes if it is short) come from our own search
  (`findShortestSolution`). Use cubejs only where long solutions are expected
  anyway: its answers for nearly solved cubes are much longer than necessary.
- **Solver tests.** If the 60 s timeouts start to flake, share one prepared solver
  per test file and keep solver-heavy tests from running in parallel, rather than
  raising the timeouts further.

The orientation convention these notes rely on was checked against cubejs's own
piece arrays (`src/cube3x3/convention.test.ts`) and matches with no conversion:
a corner's twist is 0 when its top/bottom-coloured sticker faces up or down, 1 when
turned one step clockwise from there, 2 when counterclockwise; an edge is unflipped
when its reference sticker (top/bottom colour, or front/back colour for the four
middle-layer edges) is on the reference place of its position. A piece moved by the
effect builder arrives unturned in this sense.

## D. Steps

### Step 1 – Recon and plan file (no app code)

- Create docs/stage-2-plan.md containing the rules, definitions, data model and step
  list, plus an empty progress log. Create CLAUDE.md (or extend it) with rules A1–A11
  and a pointer to the plan file, so they survive new sessions.
- Report the following from the code. Change nothing.
  - a) The colour scheme (which colour is on U and on F), and which face the existing
    White Cross, First Layer, Sune, A-perm and T-perm problems work on. Do they
    follow the layer convention?
  - b) How the move counter counts today, and whether the 3D cube can produce
    anything other than face turns (middle-slice drags, rotations that change the
    state).
  - c) Whether there is an undo control, and how it is counted.
  - d) Where problem data, progress storage and the cubejs bridge live; how long
    cubejs initialisation takes.
  - e) Whether any test checks our engine's moves against cubejs.
  - f) Anything in this plan that conflicts with the code.

Acceptance: the plan file and CLAUDE.md exist; no other files changed.

### Step 2 – Silent move recording and Algorithm panel (Phase 1 leftover)

- While solving, show only the move counter and timer. Remove the live move history.
- Record every move of an attempt (notation + milliseconds since the attempt began).
  Reset starts a new attempt. If undo exists, it records the inverse move, which
  counts.
- The counter follows the move-count definition in B.
- After the goal is reached, an "Algorithm" button opens a panel with: the recorded
  moves in notation; Simplify (switch between raw and simplified); Copy (copies what
  is shown); Replay on cube (animates from the problem's start, input locked
  meanwhile); Save (stores problem id, date, raw and simplified moves, move count,
  time).
- Engine: notation parse/format, move count, and simplify. Simplify merges
  consecutive same-face turns (R R -> R2, R R2 -> R', R R' -> nothing), also across
  turns of the opposite face (R L R' -> L), repeating until nothing changes.
- Put all localStorage access behind one storage module. Store attempts in a shape a
  later backend can accept as a submission (problem id, puzzle, moves with times,
  solved, move count, time). Leave room for a cube index or stage index per move.
- Decision 6: keep the existing "View solution" button next to the Algorithm button,
  with labels that make clear one shows the reference solution and the other the
  user's own moves. Record in the attempt whether the solution was viewed before the
  goal was reached.

Acceptance:

- Tests: the simplify examples above. For 500 seeded random sequences, simplify gives
  the same cube state, is never longer, and is idempotent. Move-count examples:
  R R -> 1, R U R -> 3, R2 R -> 1.
- By hand: solve One Twist Away. No history is visible while solving; the panel
  shows the moves; Replay ends on the goal; a saved algorithm survives a reload.

### Step 3 – Data model v2, skill tags, constraints, filters, review mode

- Implement section C: puzzle, kind, start formats, constraints, difficulty table,
  provenance. Declare all six kinds in the types, but implement only "match" now; for
  the others, validate fails with a clear "kind not implemented yet".
- Convert the existing 10 to kind "match" and re-tag them:
  - One Twist Away, Undo the Trigger -> Warm-up;
  - Checkerboard, Superflip -> Patterns;
  - White Cross, First Layer, The Full Solve -> Decompose;
  - Sune, Corner Cycle (A-perm), T-Perm -> Build a tool.

  Fill provenance honestly ("legacy" where unknown).
- Constraints: a pure engine judge that rejects moves outside allowedMoves and
  reports when the count passes maxMoves. On the problem page, faces that aren't
  allowed don't turn (with a short message). Passing maxMoves ends the attempt with
  "Move limit reached" and a reset button.
- Validator additions:
  - puzzle is valid
  - tags come from the closed set
  - kind is implemented
  - the reference has no consecutive same-face turns
  - the reference satisfies the constraints (allowed faces only, length <= maxMoves)
  - maxMoves >= bestKnownMoves
  - difficulty follows the table
  - no two problems share the same start + goal + mask (duplicate check)

  End with a summary table (number, id, kind, difficulty, tags, bestKnownMoves,
  provenOptimal, constraints). Still exit 1 with id + reason on any failure.
- Problem list: combinable filters for puzzle, difficulty, tag, solved/unsolved, plus
  title search. Gallery tag chips use the new tags.
- Review mode at /gallery?review=1, dev builds only. Each card additionally shows the
  start picture, the reference in notation, provenance, verification notes
  (provenOptimal, checks passed), and a "Replay reference" button reusing Step 2's
  replay. It must not exist in production builds.
- Decision 1: change the colour scheme to U yellow, D white, F green, B blue,
  R orange, L red (the standard scheme turned by z2), with a test that says so. Move
  White Cross and First Layer onto D, by rebuilding them or by relabelling their
  moves mechanically through z2 (U<->D, R<->L, F and B unchanged, directions
  unchanged). Never hand-edit pictures. Report the change.
- Decision 3: raise the proof limit to 7 moves (a 7-move reference is proven when the
  exhaustive search up to 6 moves finds nothing shorter). Add a test that the
  search's pruning loses no states: for depths up to 4, pruned and unpruned search
  reach the same set of states.
- Decision 4: set the provenance note of Sune, Corner Cycle (A-perm) and T-Perm to
  "start built from the algorithm itself; independent check pending Step 8".

Acceptance: judge and validator tests (one broken fixture per new check); all 10
problems pass validate; the build succeeds and the production bundle has no review
mode; the report includes the re-tag table and the provenance table for the
existing 10; the colour-scheme test passes and review mode shows the white cross
on D.

### Step 4 – Batch 1: Warm-up (6 new -> 16 total)

All are kind "match" with goal solved and tag Warm-up. Starts are short scrambles the
assistant chooses. Where the problem is about the scramble, the description shows it.
References come from findShortestSolution, and every one must be provenOptimal.
Difficulty is Easy by the rule.

1. A double turn: the start is a single double turn.
2. Two opposite faces: the start is R L' applied to solved. Lesson: opposite faces
   don't interfere, so the two undo moves can go in either order.
3. Three faces: the start is R U F applied to solved. Lesson: undo in reverse order.
4. Inverse of a 4-move sequence: the description shows a 4-move sequence with no
   cancellations; undo it.
5. Hidden cancellation: the description shows a 5–6 move sequence containing a
   cancellation (e.g. a turn and its inverse separated only by turns of the opposite
   face). The optimum is shorter than the shown length.
6. Undo it in fewer moves than it took: like 5, but maxMoves = the proven optimum and
   the shown sequence is at least 2 moves longer than that. Tags Warm-up and
   Shortest path.

Acceptance: validate passes; all 6 are provenOptimal; for 5 and 6, a check confirms
bestKnownMoves < length of the shown sequence.

### Step 5 – Batch 2: Patterns (9 new -> 25 total)

Pick 9 of: Six Spots, Four Spots, Cross on every face, Cube in a Cube, Cube in a Cube
in a Cube, Vertical Stripes, Tetris, Twister, Anaconda, Python. Prefer patterns that
can be expressed as a check (below), and say which one was left out and why.

- Kind "match", start solved, tag Patterns.
- Goal: the pattern's sequence (memory) applied to solved. The goal is whatever the
  engine produces from that sequence.
- Reference: the shorter of (a) the pattern sequence and (b) the inverse of cubejs's
  solution of the goal state, simplified. provenOptimal only via
  findShortestSolution.
- Pattern check: write a plain-language predicate for each pattern, and for the
  existing Checkerboard and Superflip. Examples: Six Spots = "on every face the 8
  outer stickers share one colour, different from the centre"; Superflip = "every
  edge is in place but flipped, everything else solved". Validate runs the predicate
  on the goal. A failure means the remembered sequence is wrong (rule A3). A pattern
  that can't reasonably be checked this way is marked "visual check only" and listed
  under "Needs your eye".

Acceptance: validate passes; every pattern has a check or a visual-only flag; the
report lists each pattern with its sequence, source and check result.

### Step 6 – Cubie layer and verification tools (infrastructure)

1. Cross-check first. Test that our engine and cubejs agree on all 18 single moves
   and on 300 seeded random sequences (identical facelet strings through the existing
   conversion). If anything disagrees, stop immediately and report it. Everything
   depends on this.
2. Sticker <-> cubie conversion. Identify each corner and edge piece and its
   orientation. Reject physically impossible sticker states (a colour combination
   that isn't a real piece, a piece appearing twice, a wrong centre).
3. Invariant checker. A state is reachable iff corner twist sum = 0 (mod 3), edge
   flip sum = 0 (mod 2), and corner permutation parity = edge permutation parity.
   Return which invariants fail.
4. State algebra: compose and invert states; solve a state with cubejs;
   solveBetween(a, b), returning moves that take state a to state b.
5. Seeded randomness. A small in-repo seedable PRNG; a uniformly random reachable
   state; and a random reachable state with chosen pieces held solved (parity, twist
   and flip fixed using free pieces). Use a cubejs random helper only if it can be
   seeded.
6. Effect builder. Build a state from a description of what moved (which pieces
   cycle, which twist or flip). It produces unreachable states only when explicitly
   asked (for "possible" problems).
7. cubejs initialisation: lazy and once, both in the app and in validate.
8. Validator: every start and every unmasked goal must be physically valid and
   reachable (except "possible" positions).

Decision 2: cubejs becomes a runtime dependency here. The app loads it only through
a dynamic import where it is needed, never in the initial bundle; show the build
output to prove it. If solver initialisation freezes the page noticeably, run it in a
Web Worker. Report timings.

Decision 5: all of this lives in its own 3x3 folder. There stays exactly one sticker
<-> cubejs facelet conversion: the new folder reuses the existing one
(`stateToString` / `stateFromString`) instead of writing a second.

Acceptance tests:

- the cross-check passes
- invariants hold for 1,000 random reachable states
- twisting one corner, flipping one edge, swapping two edges and swapping two corners
  are each reported unreachable, naming the right invariant
- s composed with its inverse = solved
- solveBetween(a, b) applied to a gives b, for 50 seeded pairs
- 10,000 generated states all pass the invariants
- the same seed gives the same state
- held pieces stay solved
- for 50 random states, the inverted cubejs solution reproduces the state
- the effect builder round-trips

Report timings: cubejs init, one solve, findShortestSolution at depth 6.

### Step 7 – Batch 3: Decompose (8 new -> 33 total)

Daisy (white edges around the yellow centre), Cross plus one corner, 2x2x2 block,
2x2x3 block, First Two Layers, Middle-layer edge insertion, Yellow Cross, Yellow Face.

- Kind "match", tag Decompose, masked goals. Masked stickers are grey in every
  picture.
- Follow the layer convention from B. If the colour scheme makes a title's colour
  wrong, say so; don't rename silently. (After Decision 1 the scheme is white on D
  and yellow on U, and White Cross and First Layer were already moved onto D in
  Step 3.)

Construction: build backwards.

1. Choose a state Y that satisfies the goal: either solved, or seeded random with the
   goal's pieces held solved (so the rest looks scrambled).
2. Choose an intended solution M whose length sets the intended difficulty.
3. Set start = Y with M undone (Y followed by the inverse of M).
4. Reference = M ("constructed"), unless the masked search finds something shorter,
   in which case use that ("search"). If M has 7 moves or fewer and a depth-6 search
   finds nothing, M is proven optimal.

Wherever a description promises something about the start, the validator checks it.
Examples: "the first layer is already solved" for Middle-layer edge insertion; "the
first two layers are solved" for Yellow Cross and Yellow Face.

Acceptance: validate passes; the report shows, per problem, Y (solved or seed), M,
its source, and whether optimality is proven.

### Step 8 – Batch 4: Build a tool (10 new -> 43 total)

Anti-Sune, Y-perm, J-perm, U-perm (two problems, one per direction), H-perm, Z-perm,
Flip two edges in place, Twist two corners in place, and a corner 3-cycle commutator
outside the last layer. Kind "match", goal solved, tag Build a tool.

- Build each start with the effect builder from a written effect (e.g. "these two
  corners and these two edges swap"), NEVER as the inverse of the algorithm. The
  reference is the remembered algorithm (face turns only). Validation then proves
  that start + algorithm = solved. A start built from the algorithm itself would
  prove nothing.
- Show the written effect in review mode.
- If an algorithm verifies against a sibling case of the same family (e.g. the other
  J-perm), the problem may be relabelled and reported under Corrections.
- The two U-perms must differ (the duplicate check enforces this). State which way
  each one cycles the edges. Anti-Sune must differ from the existing Sune.
- Commutator: store parts A and B (plus an optional setup S) and generate the
  reference as S A B A' B' S'. The validator checks that the effect is a 3-cycle of
  corners, with at least one corner outside the U layer and everything else solved.
- Flip two edges / Twist two corners: the effect is exactly that, everything else
  solved.

- Note after Step 6: write each effect in plain physical terms and state twists and
  flips explicitly ("all four corners keep their top colour on top" for
  permutation-only cases; which corners twist which way for Sune, Anti-Sune and
  Twist two corners). If an algorithm fails only on orientation, report it under
  Corrections; don't rewrite the effect to fit.
- Decision 4: also rebuild the starts of the three existing algorithm problems (Sune,
  Corner Cycle / A-perm, T-Perm) with the effect builder, replacing the starts built
  from the algorithm itself. If a rebuild changes a start or shows that an algorithm
  is wrong, report it under Corrections.

Acceptance: validate passes; the report lists each algorithm, its source, any
corrections, and the effect text.

### Step 9 – Answer formats: predict, possible, cycle (infrastructure)

Engine:

- Predict options. Candidates: the inverse sequence, the mirror, and one-move-off
  variants (last move dropped; one move's direction changed).
  Mirror across the L–R plane: swap R and L and invert every turn's direction
  (R -> L', L -> R', U -> U', D -> D', F -> F', B -> B'); double turns stay double.
  Test: the mirror of R U R' U' is L' U' L U.
  When candidates collide (R2 L2 is its own inverse and its own mirror), fall back
  deterministically to the next candidate. Option order is fixed and stable.
- Cycle order, computed two independent ways: by repeating until solved, and as the
  lcm over the cubie cycle structure including orientation. Tests require the two to
  agree. Also generate, from the engine, a cycle-structure description for
  explanations (e.g. "edges: one 7-cycle ...").
- Possible: the Step 6 checker and its list of failing invariants.

Validator:

- predict: exactly 4 options; all 4 pictures pairwise different; exactly one equals
  the sequence's result; difficulty by sequence length.
- possible: the stored answer equals the checker's. Positions marked "possible" have
  a verified cubejs reference. The solver is never called on positions the checker
  calls unreachable (it may not terminate).
- cycle: the answer is computed, never stored.

UI:

- predict: the start as a static picture plus the sequence; the 4 options shown so
  every sticker is visible (nets); no turnable cube before answering. Afterwards,
  reveal the answer and offer Replay on cube.
- possible: the cube can be viewed from all sides but not turned; Possible /
  Impossible buttons; the explanation is revealed after answering, right or wrong.
- cycle: the sequence, the solved start, and the picture after one application; a
  numeric answer field; no turnable cube and no "apply k times". After a correct
  answer, show the engine's cycle-structure explanation.
- Progress: solved = answered correctly; wrong attempts counted; answers go through
  the storage module.
- Gallery cards and review mode for all three kinds.

Acceptance: the tests above; a broken-fixture test for each new check; one dev-only
sample of each kind that the owner can try in the browser (never shown in
production, not counted as a problem).

### Step 10 – Batch 5: New formats (10 new -> 53 total)

- Predict (4), tag Visualize: R U R' U' on solved; R2 L2 on solved; a 5-move sequence
  of the assistant's choice; one more of the assistant's choice.
- Possible (3), tag "Impossible or not?": one twisted corner (owner expects
  impossible); two flipped edges (owner expects possible); only two edges swapped
  (owner expects impossible). These are the owner's claims. The checker decides;
  report any disagreement. Explanations teach the invariant in plain language.
- Cycles (3), tag Cycles: R U (often quoted as 105); R U R' U' (often quoted as 6);
  R U2 D' B D' (often quoted as 1260). Report quoted vs computed values. If any
  differ, keep that problem out until the owner decides.

### Step 11 – Multi-cube (shared moves) and chain (infrastructure)

- multi, shared: one move list turns every cube; each cube has its own goal and mask;
  solved when all goals are met at once. The page shows the cubes side by side; a
  turn on any cube turns all of them; one counter, one timer; the Algorithm panel and
  replay work. Validator: the reference reaches every cube's goal.
- multi, independent: types and validator now (each cube's reference reaches its
  goal; viewFace respected). Its UI comes only in Step 14.
- chain: the page shows the current stage's goal and a stage indicator. A stage
  completes the first time its goal is met; the next stage's goal then applies to the
  current state. Score is total moves. The Algorithm panel shows moves split by
  stage. Validator: stage references applied in order reach each stage's goal; each
  stage's mask includes the previous stage's mask with the same colours (goals nest);
  difficulty by total length.
- Gallery and review mode for both (replay shows every cube or stage).

Acceptance: unit tests; broken-fixture tests; one dev-only sample of each kind
playable in the browser.

### Step 12 – Batch 6: Hard (6 new -> 59 total)

1. Full solve (Medium). A fixed seeded state with the cross and one first-layer
   corner–edge pair already solved; goal solved; reference from cubejs. The
   difficultyNote explains why it is Medium. Tag Decompose.
2. Full solve (Hard). A fixed seeded, uniformly random state; reference from cubejs.
   Tag Decompose.
3. R and U only. The start is a seeded random sequence of 15–20 R/U turns (no
   consecutive same-face turns); allowedMoves ["R","U"]. Reference = that sequence
   inverted and simplified. A shorter R/U-only solution from a bounded search is
   welcome but optional. provenOptimal is false unless proven. Tag Build a tool.
4. Optimal or bust. A scramble whose optimum, proven by search, is 5 or 6 moves.
   maxMoves = the proven optimum, not the scramble length. The difficultyNote
   explains it is Hard because there is no slack. Tag Shortest path.
5. Twin cubes (multi, shared). Pick a sequence S of 8–14 moves (ideally, S applied to
   solved makes a recognisable picture). Cube A starts at the inverse of S applied to
   solved, with goal solved. Cube B starts at a fixed state B0, with goal = B0 with S
   applied. Reference = S. Tag Work backwards.
6. Chain: the beginner method in 5 stages: cross on D; first layer; first two layers;
   last-layer face all one colour; solved. The start is a fixed seeded random state.
   Stage references come from a method that guarantees validity (e.g. solveBetween to
   seeded intermediate states that satisfy each stage) and are verified by applying
   them. Say which method was used. Tag Decompose.

Note after Step 6: the short cases here (Optimal or bust, and S for Twin cubes if it
is short) come from our own search, `findShortestSolution`. Use cubejs only where
long solutions are expected anyway.

### Step 13 – MIX (unranked practice)

Note after Step 6: MIX Easy and Medium come from our own search,
`findShortestSolution`; cubejs is for the Hard full scramble only.

- A MIX button with a difficulty picker:
  - Easy: optimum 2–3 moves.
  - Medium: optimum 4–5 moves. Use 6 only if the depth-6 search is fast enough in the
    browser or runs off the main thread; report timings.
  - Hard: a full random-state scramble.
- Full scramble: a uniformly random reachable state (Step 6 generator; unseeded is
  fine here), solved by cubejs, with the solution inverted to give the scramble. Also
  show the scramble as text.
- Easy/Medium: a random face-turn sequence of the target length (no consecutive
  same-face turns); findShortestSolution then confirms the optimum equals the target,
  otherwise regenerate. Tell the user "solvable in N moves".
- cubejs loads lazily with a loading state. App start never waits for it.
  (Decision 2: dynamic import only, never in the initial bundle; a Web Worker if
  initialisation freezes the page noticeably; report timings.)
- Unranked: MIX never changes problem progress. Personal stats only, per difficulty
  (solves, best time, best moves, recent attempts), through the storage module. The
  Algorithm panel works.

Acceptance tests: scramble applied to solved = generated state (100 runs);
Easy/Medium optimum = target (50 runs each); a MIX solve leaves problem progress
unchanged.

### Step 14 – Mosaic (boss): go/no-go first (1 new -> 60 total)

First, without writing code, report:

- how an independent 4-cube board would work (2x2 grid; the user selects which cube
  to turn; inactive cubes may render as static pictures if four live 3D cubes are too
  heavy)
- how much the cube component must change
- the risk estimate.

If it is more than a contained change, recommend deferring it to Phase 5. Then stop
and wait for "go" or "defer".

If the owner says go: build the independent-mode UI and the Mosaic problem.

- 4 cubes in a 2x2 grid, starts solved.
- Only each cube's forward-facing face counts; other faces are masked.
- The four front faces together form a 6x6 picture (smiley or heart).
- Centre stickers never move. Either design the picture around the fixed centres, or
  give each cube a viewFace chosen so the centre colours fit. Validate checks each
  goal on its viewFace.
- For each cube, build a reachable state with the designed 8 outer stickers on that
  face (Step 6 tools); reference = inverse of cubejs's solution of that state.
- Tags Work backwards, Patterns.

### Step 15 – Wrap-up and Phase 2 gate

- README: data model and kinds; difficulty table; every validation rule; provenance
  values; construction methods (backward construction, effect builder, seeded
  generation); move-count definition; MIX; review mode; how to add a problem.
- Final report:
  - problem counts by kind, tag and difficulty
  - test and validate output
  - anything deferred
  - a play-test list for the owner, one line per problem saying what to try.

## Phase 5: large mosaic (Mona Lisa)

Recorded 2026-10-09, when the owner approved the four-cube Mosaic of Step 14. The
owner's long-term goal is a mosaic of the Mona Lisa. It cannot work with four cubes,
and nothing has been built for it. This section lists what it will need, so that
Stage 2 leaves the way open.

**How many cubes.** These are estimates, not measurements, and the first job of the
image tool below is to replace them with pictures the owner can judge.

- One cube shows 3 by 3 stickers, and there are only six colours, none of them a skin
  tone. Shades have to be made by mixing neighbouring stickers (dithering), which only
  works when there are enough stickers.
- The painting is a portrait, roughly two wide to three tall.
- Recognisable: about 45 by 63 stickers, which is 15 by 21 cubes, about 300 cubes.
- Comfortable: about 75 by 105 stickers, which is 25 by 35 cubes, about 900 cubes.
- Below about 30 stickers across (10 cubes wide, about 150 cubes) a face is unlikely
  to read as that painting.

**viewFace on all six faces.** With every cube showing its front face, one sticker in
nine is a green centre that cannot change. Each cube must be able to show any of its
six faces, top and bottom included, so that its centre can be any of the six colours.

- Already there: `viewFace` on each cube in the data model; the validator checks it
  (a real face, with a counted sticker on it); the play page and the gallery read
  the shown face from the goal's mask and do not assume the front; `FaceMosaic` draws
  any face flat; `cubeShowingFace` builds a cube for any face.
- Missing: a fixed rule for which way up a face is drawn when seen head on, above all
  for the top and bottom faces, shared by the picture, the image tool and the camera.

**The camera option.** The 3D cube has one fixed starting angle. It needs a starting
direction per shown face, and Reset view must return to it. For the four side faces
that is a turn of the present angle about the upright axis: a small change. For the
top and bottom faces the camera and the dragging also need a different "up": more
work, and the part most likely to feel wrong when dragging.

**A tool that turns an image into a cube-colour target.** A dev script, like the
others, whose settings are recorded with its output.

- Scale the image to the sticker grid; map it to the six colours with dithering.
- For each cube choose the face to show: the one whose centre colour fits the image
  best there. The other eight stickers are free, and any eight can be built.
- Write out, per cube, the face and its three rows, and a preview picture at several
  sizes for the owner to choose from before anything else is made.
- Find each cube's reference as in problem 60: our own search up to the proof limit,
  then the solver over several seeded whole cubes. Many cubes will need the same face,
  so results should be kept per distinct face (and a face can be turned into another
  by relabelling the moves, which `relabelMoves` already does for one case).

**Does the independent-move session engine scale?** The core does; what surrounds it
does not yet.

- Fine as it is: the state is one small array per cube; a move copies one cube; the
  check after a move looks at every cube, which is a few tens of thousands of
  comparisons for 900 cubes; Undo is one stack; one live 3D cube serves any number.
- Must change in the engine: the move count is worked out from the whole move record
  each time it is shown, and should be kept as a running count per cube.
- Must change around it:
  - An attempt lives in memory until it is solved or left. Hundreds of cubes are hours
    of work, so an attempt in progress has to be saved and resumed.
  - Stored attempts hold every move with its cube, and 200 attempts are kept. That
    outgrows the browser's storage and needs a limit or a compact form.
  - The timer assumes one sitting.
  - The picture is drawn as one small drawing and one button per cube. For hundreds
    of cubes it should be one drawing with zoom, and a way to find unfinished cubes.
  - The result and Algorithm panels list every cube's moves, and the replay plays
    them all: both need a per-cube view.
  - Validation proves each cube's reference shortest by search. Four cubes add 0.1 s;
    hundreds would break the two-minute rule unless proofs are kept per distinct face.
  - The problem's data (a whole cube per goal) should be stored as face and rows and
    built when loaded.

**Suggested order.** The image tool and its previews first, since they are cheap and
settle the cube count; then drawing other faces and the camera; then saving and
resuming; then the large board.

## Progress log

One dated entry per finished step: what was done, the check results, and anything
left open for the owner.

### 2026-10-08 – Step 1: Recon and plan file (approved)

- Created this file and `CLAUDE.md` on a new `stage-2` branch. No app code changed.
- Baseline checks: `npm test` 78 passed; `npm run validate` exit 0, 10 of 10 pass,
  0.25 s; `npm run build` succeeds.
- Recon found six conflicts between the plan and the code. The owner decided all
  six; see "Decisions after Step 1" above. Nothing is left open from this step.
- Commits: the owner committed the two files as cedfd9b ("New commit"); the
  decisions and the matching step notes were then committed as
  "Stage 2 – Step 1: Recon and plan file".

### 2026-10-08 – Step 2: Silent move recording and Algorithm panel (approved)

- Engine: `countMoves` now follows the definition in B (a run of same-face turns
  counts 1); new `simplifyMoves` / `simplify`; `OPPOSITE_FACE` and `seededRandom`
  are exported.
- Session: every turn is recorded with its time since the first move. Undo makes
  and records the inverse turn. Reset starts a new attempt. Replay plays either
  the reference solution or the user's own moves.
- Storage: one file touches localStorage. It keeps progress, attempts (submission
  shape, with room for a cube and stage index per move), saved algorithms, and
  which reference solutions have been shown.
- UI: the live move history is gone. After a solve, "Algorithm (your moves)" opens
  the panel (Simplify, Copy, Replay on cube, Save) and "View solution (reference)"
  stays next to it (Decision 6). Saved algorithms are listed on the problem page.
- Decision 6 detail: the button only exists after a solve, so `solutionViewed` on an
  attempt is true when the reference solution was shown before that attempt ended
  by the last hint (which prints it) or by View solution on an earlier attempt or
  visit. Hints 1 and 2 are not recorded.
- Checks: `npm test` 116 passed (78 before); `npm run validate` exit 0, 10 of 10;
  `npm run build` succeeds.
- Commits: the owner committed the work as e3198a1 ("Adding new layers"); the
  approval was then recorded as "Stage 2 – Step 2: Silent move recording and
  Algorithm panel".

### 2026-10-08 – Step 3: Data model v2, skill tags, constraints, filters, review mode (approved)

- Data model v2 (section C): `puzzle`, `kind`, start as scramble or sticker state,
  constraints, provenance, and the difficulty table for all six kinds. All six kinds
  are declared; only "match" is implemented, and validate fails the others with
  `kind "..." is not implemented yet`.
- The 10 problems were converted to kind "match" and re-tagged with the skill tags.
  None needed the "legacy" provenance value: every origin is known.
- Decision 1 (colours): the scheme is now U yellow, D white, F green, B blue,
  R orange, L red, with a test that derives it from the standard scheme by a z2
  turn using the engine's geometry. White Cross and First Layer moved to D by
  relabelling through z2 (`relabelMoves`, applied by `scripts/find-references.ts`).
  For White Cross the engine's search on the D version gives the same reference as
  the relabelled one.
- Decision 3 (proof limit 7): `PROVABLE_MOVES` is 7. The Sune (7 moves) is now
  proven optimal by the depth-6 search. A test shows the search's pruning loses no
  states up to depth 4, and another checks the search returns the true distance for
  every state within 3 moves and a sample at 4.
- Decision 4: Sune, Corner Cycle and T-Perm carry the provenance note "start built
  from the algorithm itself; independent check pending Step 8".
- Constraints: `judgeMove` and `constraintViolations` in the engine; the session
  refuses turns of faces that are not allowed and ends the attempt with "Move limit
  reached" when the count passes `maxMoves`. No stored problem has constraints yet.
- Validator: the eight new checks, plus provenance completeness and well-formed
  constraints; a summary table at the end.
- Problem list: title search plus combinable puzzle, difficulty, tag and status
  filters. Gallery chips use the skill tags.
- Review mode at `/gallery?review=1`, development builds only: start picture,
  scramble, reference, optimality, validator result, provenance and "Replay
  reference". The production bundle contains none of it; the one trace is an unused
  `replayAnytime` option on the session reducer.
- Correction: a count typed from memory in a new test (43,254 positions at distance
  4) was wrong; the engine computes 43,239, which is the published figure.
- Checks: `npm test` 170 passed (116 before); `npm run validate` exit 0, 10 of 10;
  `npm run build` succeeds.
- Commits: the owner committed the work as b110f92 ("Reference update"); the
  approval was then recorded as "Stage 2 – Step 3: Data model v2, skill tags,
  constraints, filters, review mode".

### 2026-10-08 – Step 4: Batch 1: Warm-up (approved)

- Six new problems, numbers 11 to 16 (16 in total): A Half Turn, Opposite Faces,
  Three Faces, Play It Backwards, Hidden Cancellation, Fewer Than It Took. All are
  kind "match", goal solved, tag Warm-up, Easy.
- Scrambles: F2; R L'; R U F; F R' U2 L; R U D U' F; B U D U D' L. The first three
  definitions come from the plan (12 and 13 literally); the other three were chosen
  by hand.
- Every reference is the output of `findShortestSolution` (run by
  `scripts/find-references.ts`) and is proven optimal: F2; R' L; F' U' R';
  L' U2 R F'; F' D' R'; L' U2 B'. A test re-runs the search and compares.
- Problem 16 has `maxMoves: 3`, its proven optimum, and is also tagged Shortest
  path. It is the first stored problem with a constraint.
- New optional field `scrambleShown` ("plain" or "shortcut") with a validator check:
  the description must contain the stored scramble, and for "shortcut" the reference
  must be shorter than the scramble. Used by problems 12 to 16.
- Every claim the hints make about sequences is checked by a test against the
  engine.
- Checks: `npm test` 191 passed (170 before); `npm run validate` exit 0, 16 of 16;
  `npm run build` succeeds.
- Committed as "Stage 2 – Step 4: Batch 1: Warm-up".

### 2026-10-08 – Step 5: Batch 2: Patterns (approved)

- Nine new problems, numbers 17 to 25 (25 in total): Six Spots, Four Spots, Cross on
  Every Face, Cube in a Cube, Cube in a Cube in a Cube, Vertical Stripes, Tetris,
  Anaconda, Python. Left out: Twister (no check can be written for it, and its
  picture has no simple description to compare against).
- New 3x3-specific folder `src/cube3x3/` with the pattern checks: plain-language
  predicates for checkerboard, superflip, six spots, four spots, cross on every
  face, cube in a cube, cube in a cube in a cube and vertical stripes. They were
  written and tested on hand-painted states before any sequence was run.
- New field `pattern` on match problems (`{ check }` or `{ visualOnly }`), required
  for anything tagged Patterns; the validator runs the check on the goal. The two
  existing patterns (Checkerboard, Superflip) now have checks.
- All ten remembered sequences passed their checks at the first run; nothing was
  repaired. They also match published pattern lists.
- Tetris, Anaconda and Python are "visual check only". Tests confirm what their
  descriptions say, but those descriptions were written after seeing the result, so
  they are not an independent check.
- References: every pattern sequence is shorter than the cubejs solver's way to the
  same state (16 to 22 moves), so the sequences are the references
  (`scripts/pattern-references.ts`). None is marked proven optimal.
- Timing reported for a possible decision: a depth-7 search on the three 8-move
  patterns takes 15 to 50 ms each and finds nothing shorter, so they could be proven
  optimal if the proof limit were raised to 8 for goals where every sticker counts.
- Checks: `npm test` 229 passed (191 before); `npm run validate` exit 0, 25 of 25;
  `npm run build` succeeds.
- Commits: the owner committed the work as 2db8f7e ("New Problems"); the approval
  was then recorded as "Stage 2 – Step 5: Batch 2: Patterns".

### 2026-10-09 – Step 6: Cubie layer and verification tools (approved)

- Cross-check first, as required: our engine and cubejs give identical facelet
  strings on the solved cube, all 18 single moves and 300 seeded random sequences.
- New code in `src/cube3x3/`: `cubies.ts` (stickers to pieces and back, rejecting
  impossible pictures), `invariants.ts` (corner twist, edge flip, permutation
  parity; reports which fail), `algebra.ts` (compose, invert), `random.ts` (uniform
  random reachable states and states with chosen pieces held solved, seeded with the
  engine's existing generator), `effects.ts` (build a state from cycles, twists and
  flips; read one back; unreachable only when explicitly allowed), and the solver
  bridge `solver.ts` with `solverNode.ts` and `solverBrowser.ts`.
- Decision 2: cubejs is now a runtime dependency. In the browser it runs in a Web
  Worker, loaded only through a dynamic import of `solverBrowser.ts`. The worker
  loads cubejs's own two browser files, which the build copies unbundled; bundling
  cubejs as a module failed in the worker (its code relies on a global `this`).
  Nothing in the app uses the solver yet, so the production build contains no
  cubejs. A temporary experiment with a consumer showed it lands in two separate
  files (22 kB and 29 kB) fetched only on use, with the initial bundle unchanged.
- Decision 5: one sticker <-> cubejs conversion, the existing `stateToString`. The
  two dev scripts and the pattern test now go through the bridge as well.
- Validator: every start, and every goal whose stickers all count, must be a
  physical cube that can be reached by turning faces.
- The solver answers the solved cube with no moves (cubejs itself returns a
  14-move sequence that does nothing) and returns simplified sequences.
- Timings (this machine): preparing cubejs 1.0 to 1.1 s in Node and in a browser
  worker; one solve of a random state 34 ms median, 371 ms worst of 100; longest
  page freeze while the worker prepared it 12 ms. `findShortestSolution` with a
  depth cap of 6: 4 to 6 ms when every sticker counts, 250 to 390 ms for a cross or
  first-layer mask on a random state. `npm run validate` 0.3 s.
- Checks: `npm test` 301 passed (229 before); `npm run validate` exit 0, 25 of 25;
  `npm run build` succeeds.
- Added on approval (tests only, no behaviour change): `convention.test.ts`
  compares our piece description with cubejs's own piece arrays for the 18 single
  moves, 300 random sequences and 300 random states, in both directions; it matches
  with no conversion. `random.test.ts` now checks uniformity over 10,000 states for
  the free generator and four held-piece set-ups (each piece in each slot, each
  twist and flip, and parity, within six standard deviations of fair).
- Worst-case `findShortestSolution` with nothing within 6 moves and every sticker
  counting: 24 ms (two corners twisted in place); 8 ms worst over 294 seeded 7-move
  scrambles; 4 ms worst over 300 random states.
- Checks after the additions: `npm test` 313 passed.
- Commits: the owner committed the work as 983c9e2 ("New step commit"); the
  additions, the notes for later steps and the approval were committed as
  "Stage 2 – Step 6: Cubie layer and verification tools".

### 2026-10-09 – Step 7: Batch 3: Decompose (approved)

- Eight new problems, numbers 26 to 33 (33 in total): Daisy, Cross Plus One Corner,
  2x2x2 Block, 2x2x3 Block, First Two Layers, Middle-Layer Edge Insertion, Yellow
  Cross, Yellow Face. All are kind "match", tag Decompose, masked goals, first layer
  on D and last layer on U. No title's colour is wrong under the colour scheme.
- Built backwards from recipes in `scripts/decompose-recipes.ts`: Y is a seeded
  random cube with the goal's pieces held solved, M the intended solution, and the
  start is Y with M undone, stored as a sticker state. A test rebuilds every start.
- References: five are M itself (cross plus one corner, first two layers,
  middle-layer edge insertion, yellow cross, yellow face); three come from the
  search, which found something shorter than the seeded M (daisy, 2x2x2, 2x2x3).
  All eight are 4 to 7 moves and proven optimal by validation.
- New validator check `alreadySolved`: what a description promises about the start
  is checked against the start, and the description must mention it. Used by six of
  the eight problems.
- New in `src/cube3x3/masks.ts`: masks by piece and by face. `randomScramble` can
  now be limited to some faces (existing scrambles are unchanged; a test pins them).
- Yellow Cross and Yellow Face are Medium with a difficultyNote (6 and 7 moves would
  be Easy by the rule), for the same reason as the Sune in problem 6.
- Correction: a test showed my first Yellow Face explanation was wrong (the Sune does
  not leave the front-left corner in place: it carries it to the back right, still
  yellow side up). The hint was rewritten to say what happens.
- Exploration showed that for a goal that asks about few pieces, the search often
  beats the textbook sequence, so two goals were made stricter than first planned:
  Middle-Layer Edge Insertion counts the whole bottom two layers, not just the first
  layer and one edge.
- Checks: `npm test` 345 passed (313 before); `npm run validate` exit 0, 33 of 33,
  0.6 s; `npm run build` succeeds.
- Commits: the owner committed the work as b4326a5 ("Fixing out problems"); the
  approval was then recorded as "Stage 2 – Step 7: Batch 3: Decompose".

### 2026-10-09 – Step 8: Batch 4: Build a tool (approved)

- Ten new problems, numbers 34 to 43 (43 in total): The Anti-Sune, The Y-Perm, The
  J-Perm, U-Perm: Counterclockwise, U-Perm: Clockwise, The H-Perm, The Z-Perm, Flip
  Two Edges, Twist Two Corners, Corner Commutator. All are kind "match", goal solved,
  tag Build a tool.
- Every start in the batch is built by the effect builder from a written effect and
  stored as a sticker state; no start comes from its own algorithm. Decision 4 is
  done: the starts of problems 6, 7 and 8 were rebuilt the same way. The rebuild
  changed no start (a test compares each with the old scramble) and showed no
  algorithm to be wrong.
- New: `commutator(a, b, setup)` in the engine; `EFFECT_SHAPES` in `src/cube3x3`
  (five named kinds of effect, each a check in plain words); the problem fields
  `effect` (words, builder form, kind) and `commutator` (parts); validator checks
  that a start is exactly what its written effect builds, that it is of the kind it
  names, and that a commutator reference is exactly what its parts give. Review mode
  shows the written effect, the kind and the parts.
- `scripts/tool-candidates.ts` records every remembered sequence that was tried and
  what happened; `npm run tool-problems` re-runs it all and prints the starts.
- Corrections. J-perm: as first remembered (13 moves) it left the top a quarter turn
  off; with a final U' (14 moves, as published lists give it) it solves the start.
  Z-perm: neither remembered version solved the start; one works with a final U2
  (16 moves, used), the other with U before and after (17 moves, not used). The two
  U-perms were assigned to their directions by validation, not by memory. No
  algorithm failed on orientation alone, and no effect was rewritten to fit one.
- Flip Two Edges and Twist Two Corners have no remembered sequence. Each is built
  from a part found by `findShortestSolution` (one edge flipped, or one corner
  twisted, with the rest of the top layer kept) used twice as a commutator. For the
  twist the cubejs solver's solution is one move shorter (13 against 14), so that is
  the reference and the commutator is what the hints teach.
- Corner Commutator stores its parts (A = R U R', B = D); the reference is generated
  from them. A test shows no solution of 7 moves or fewer exists; it does not claim
  provenOptimal because validation proves references of up to 7 moves only.
- Face turns only (A4): the H-perm and Z-perm are usually written with middle-layer
  turns; the versions used were remembered as face-turn sequences and proven by
  validation, not translated. The usual edge flipper also needs middle-layer turns
  and was not used. The A-perm of problem 7, typed by hand from its rotated form in
  the first build, is now proven against an effect-built start.
- Open points for the owner: four effects were worked out by hand from the algorithm
  (Sune and Anti-Sune piece moves, the A-perm's corners, the corner commutator), so
  they are less independent than the others; references are the standard algorithms,
  so "best known" is their length even where shorter published sequences exist; the
  search for the flip part takes too long for the test suite (25 s there, 6 s in the
  script) and is re-run by `npm run tool-problems` only.
- Checks: `npm test` 393 passed (345 before), 10 to 17 s (8 s before); `npm run validate` exit 0,
  43 of 43, 0.3 s; `npm run build` succeeds, with no solver or review code in the
  bundle.
- Commits: the owner committed the work as 4ff4dad ("13 new cards"); the approval
  was then recorded as "Stage 2 – Step 8: Batch 4: Build a tool". Step 9 has not
  been started.

### 2026-10-09 – Step 9: Answer formats: predict, possible, cycle (infrastructure) (approved)

- The three kinds that are answered instead of played now validate and play:
  predict (pick the picture a sequence makes, out of four), possible (can turning
  reach this position?), cycle (how many repeats bring the cube back?). No problems
  of these kinds were added; that is Step 10. `multi` and `chain` are still rejected.
- Engine: `mirror` (moved from the Step 8 script into the engine, with the plan's
  test: the mirror of R U R' U' is L' U' L U); `predictCandidates` and
  `predictOptions` (the sequence plus three wrong answers whose pictures all differ,
  in an order fixed by a seed); `matchingOptions` (finds the right option by
  comparing pictures); `orderByRepeating`.
- 3x3 toolkit: `src/cube3x3/cycles.ts` reads the loops the pieces move in, with
  whether they come back twisted or flipped, takes the least common multiple, and
  describes it in plain sentences. It shares no code with `orderByRepeating`; tests
  require the two to agree on 500 seeded sequences and 40 random cubes.
- Wrong options, in the order tried: the sequence backwards, mirrored, without its
  last move, one quarter turn the other way. That list (the plan's) cannot give
  three different pictures for R2 L2 or for a single half turn, so two more kinds of
  mistake follow it: an earlier move left out, and a turn made the wrong size.
- Validator: the checks for each kind, each with a broken fixture. Predict: exactly
  four options, four different pictures, exactly one the result, difficulty by
  sequence length, no stored answer. Possible: the stored answer must be the
  checker's; a reachable position needs a reference that solves it and an
  unreachable one may not have one; the position must be made of real pieces. Cycle:
  no stored answer; the sequence must change the cube. Duplicates are caught per
  kind. The solver is never run on a position the checker calls unreachable.
- `npm run validate` has a new "answer" column (computed, never read from the
  problem) and lists the dev-only samples under their own heading.
- UI: `AnswerProblemView` with the three pages; no cube can be turned on any of
  them. Predict shows four unfolded pictures and, after answering, the right one and
  Replay on cube. Possible shows a 3D cube that can be looked at but not turned, then
  the explanation. Cycle takes a number, can be corrected, and after the right one
  shows the engine's explanation. Gallery cards for every kind (a card never shows
  an answer) and review details for the three kinds.
- Storage: `AnswerStore` (each answer given; per problem, solved and how many wrong
  answers came first), behind the same store as everything else. The problem list
  counts answered problems as solved and shows the wrong-answer count.
- Dev-only samples in `src/dev/samples.ts`, shown at `/samples` with `npm run dev`:
  one predict, two possible (one for each answer) and one cycle. They are not in
  `PROBLEMS`, are not counted, and a production build contains neither them nor the
  page (checked in the built files and in a preview of the build).
- Seen while testing, for Step 10: the engine gives 105 for R U, 6 for R U R' U' and
  1260 for R U2 D' B D', both ways. These match the values usually quoted.
- Checks: `npm test` 471 passed (393 before), about 11 s; `npm run validate` exit 0,
  43 of 43 and 4 samples, 0.3 s; `npm run build` succeeds, with no sample, solver or
  review code in the bundle.
- Commits: the owner committed the work as c84ccb0 ("Samples added"); the approval
  was then recorded as "Stage 2 – Step 9: Answer formats: predict, possible, cycle".
  (That commit's own log line said the step went in as one commit; this line
  corrects it.)

### 2026-10-09 – Step 10: Batch 5: New formats (approved)

- Ten new problems, numbers 44 to 53 (53 in total), the first of the kinds that are
  answered instead of played.
- Predict, tag Visualize: After Two Half Turns (R2 L2, Easy), After the Trigger
  (R U R' U', Medium), After Five Turns (F R U R' U', Medium), After the Sune
  (R U R' U R U2 R', Hard). Difficulty follows the rule for sequence length in all
  four. The right picture is at D, A, C and B.
- Possible, tag "Impossible or not?": One Twisted Corner, Two Flipped Edges, Two
  Swapped Edges. The checker agrees with the owner on all three: impossible (the
  corner twists do not add up), possible, impossible (edges and corners swapped an
  unequal number of times). The possible one carries the cubejs solver's 17-move
  solution; the solver was not run on the other two.
- Cycle, tag Cycles: Repeat the Trigger (R U R' U'), Repeat Two Turns (R U), Repeat
  Five Turns (R U2 D' B D'). Quoted against computed: 6 and 6, 105 and 105, 1260 and
  1260, by repeating and from the cycle structure alike. None was held back. No
  problem carries its answer, in a field or in its words (a test checks).
- Choices that were mine: the five-move sequence is F followed by the four turns of
  problem 45, so that it can be taken in two steps; the fourth predict problem is the
  Sune, so that seven turns can be reasoned about (only the top layer changes, one
  corner stays yellow) instead of followed one by one. For R2 L2 the usual wrong
  options (backwards, mirrored) give the right picture, so two others stand in.
- `scripts/answer-recipes.ts` lists the sequences, seeds, positions, the owner's
  expectations and the quoted numbers; `npm run answer-problems` prints and checks
  them. The problem files hold the options and positions written out, and a test
  compares each with its recipe.
- Every statement in the descriptions, hints and difficulty notes about what moves
  where is checked by a test against the engine.
- Hints for these kinds stop short of the answer: the third gives what is needed to
  work it out.
- The tags Visualize, "Impossible or not?" and Cycles are now in use, so the list
  and the gallery offer them.
- Checks: `npm test` 487 passed (471 before), about 11 s; `npm run validate` exit 0,
  53 of 53 and 4 samples, 0.3 s; `npm run build` succeeds, with no sample, solver or
  review code in the bundle.
- Commits: the owner committed the work as 18c9176 ("Step 10"); the approval was
  then recorded as "Stage 2 – Step 10: Batch 5: New formats".

### 2026-10-09 – Step 11: Multi-cube (shared moves) and chain (infrastructure) (approved)

- The last two kinds now validate, and two of their three forms can be played: multi
  with shared moves (several cubes, every turn made on all of them) and chain (one
  cube taken through several goals in order). Multi with independent moves is
  validated only; its page is Step 14's. No problems of these kinds were added.
- The session engine was generalised instead of copied: an attempt is one or more
  cubes turned by the same moves, taken through one or more stages. A match problem
  is one cube and one stage, so the existing pages run on the same code. A stage is
  done the first time every cube meets it and then stays done; one turn can finish
  several stages; the move limit applies to the whole attempt. All 48 earlier
  session tests pass unchanged.
- The problem page was reworked around that: cubes side by side with one counter and
  one timer for multi; a stage list, the current stage's goal, a notice when a stage
  is done and a Stage figure for chain. Undo, Reset, the keyboard, the result panel,
  View solution, the Algorithm panel, saved algorithms and progress work for both.
  The Algorithm panel lists the turns stage by stage for a chain.
- Validator. Multi: at least two cubes, no two the same; the reference (one list, or
  one per cube) takes every cube to its goal; something is left to solve; a viewFace
  is a real face with a counted sticker on it. Chain: at least two titled stages; the
  references, played in order, each end with their stage met; no stage is met before
  it begins; goals nest (a later stage keeps every sticker an earlier one counted,
  with the same colours); no face is turned twice in a row, even across two stages.
  Both: constraints (the move limit is on all the moves together), difficulty by the
  total, duplicates across the set. Every check has a broken fixture.
- Attempts record the stage of each move. The summary table shows the total moves for
  both kinds.
- Gallery cards for both, and review details with a replay that shows every cube, or
  every stage with a tick as it is reached.
- Dev-only samples at `/samples`: Twin Cubes (two cubes, one three-move sequence that
  solves the first and makes the second's pattern) and Three Stages (white cross,
  bottom layer, whole cube; 11 moves).
- Not done here, on purpose: showing a cube with its viewFace towards the viewer. The
  field is typed, validated and carried through, but every cube is still drawn from
  the usual angle; changing the cameras is part of what Step 14 has to report on
  before any code is written. A replay for independent moves is left to Step 14 too.
- Checks: `npm test` 530 passed (487 before), about 11 s; `npm run validate` exit 0,
  53 of 53 and 6 samples, 0.3 s; `npm run build` succeeds, with no sample, solver or
  review code in the bundle.
- Commits: the owner committed the work as a718608 ("Step 11 approved"); the approval
  was then recorded as "Stage 2 – Step 11: Multi-cube (shared moves) and chain".

### 2026-10-09 – Step 12: Batch 6: Hard (approved)

- Six new problems, numbers 54 to 59 (59 in total). Nothing in this batch was typed
  from memory: every start comes from a seed and every reference from the solver, the
  search, or an earlier problem. Recipes are in `scripts/hard-recipes.ts`;
  `npm run hard-problems` rebuilds and checks them.
- 54 Full Solve with a Head Start (Medium, Decompose): a random cube (seed 54) with
  the white cross and the front-right corner-and-edge pair held solved; cubejs
  reference, 22 moves. Medium by a written note, since the rule would say Hard.
- 55 Full Solve: A Random Cube (Hard, Decompose): a uniformly random cube (seed 55);
  cubejs reference, 21 moves.
- 56 Right and Top Only (Hard, Build a tool): 16 seeded turns of R and U (seed 56);
  only R and U may be turned; the reference is the scramble played backwards. A
  search of every R and U sequence up to 15 moves finds no solution, so 16 is the
  fewest with these faces. That search takes 5 s and is in the script; the test goes
  to 13.
- 57 Six Moves, No More (Hard, Shortest path): the first seeded six-move scramble
  (seed 1) that cannot be undone in fewer; the move limit is 6, the proven optimum.
  A test shows there is exactly one six-move solution.
- 58 Twin Cubes (Medium, Work backwards; multi, shared): S is the reference of problem
  19, Cross on Every Face (11 moves). The first cube starts as the pattern and must
  be solved; the second starts solved and must make the pattern. S undoes itself, so
  the first cube starts as the very picture the second must reach.
- 59 The Whole Method in Five Stages (Hard, Decompose; chain): a uniformly random cube
  (seed 59) taken through the white cross, the bottom layer, the bottom two layers,
  the yellow face and the whole cube. Method for the references: stage 1 is from
  `findShortestSolution` (7 moves, the shortest); stages 2 to 5 are from cubejs
  `solveBetween`, each from where the stage before ends to a seeded random cube that
  has the next stage done (for the yellow face: the two-layer target with every top
  piece turned yellow side up). 7 + 21 + 22 + 21 + 18 = 89 moves. Validation plays
  them in order and checks every stage.
- One hint of mine was false and was caught before it shipped: for problem 57 I had
  written that the first move leaves the right-hand layer solved below its top row.
  It does not. The hint now says what a test confirms: six green stickers on the
  front face after the first turn, eight after the second.
- The Step 8 batch test picked problems by the tag "Build a tool"; problem 56 has
  that tag too, so the test now also limits itself to numbers up to 43.
- Checks: `npm test` 543 passed (530 before), about 17 s (11 s before; the two new
  searches account for it); `npm run validate` exit 0, 59 of 59 and 6 samples, 0.3 s;
  `npm run build` succeeds.
- Commits: the owner committed the work as 3af061a ("Card 54 , 55 , 59"); the approval
  was then recorded as "Stage 2 – Step 12: Batch 6: Hard".

### 2026-10-09 – Step 13: MIX (unranked practice) (approved)

- `/mix`, with a Mix link in the header: a difficulty picker (Easy, Medium, Hard) and
  a Mix button that makes a puzzle on the spot. This is the only place where anything
  is random at run time.
- Easy aims for an optimum of 2 or 3 moves, Medium for 4 or 5. A random sequence of
  that many turns is made, and `findShortestSolution` confirms that nothing shorter
  solves it; otherwise it is thrown away and another is made. The page says "Solvable
  in N moves, and not in fewer". The scramble is not shown, since it would be the
  answer.
- Hard is a uniformly random reachable cube (the Step 6 generator with a random seed),
  solved by cubejs; the solution played backwards is the scramble, which is shown as
  text.
- cubejs loads lazily: a dynamic import of the browser bridge on the first Hard
  puzzle, running in a Web Worker, with a loading message meanwhile. The app's start
  and the Mix page itself fetch no solver file (checked by watching the network in
  the dev server and in a preview of the build).
- Unranked: Mix never changes problem progress. `MixStore` keeps, per difficulty,
  solves, fewest moves, best time and the last ten puzzles, under its own storage key.
  A puzzle counts once; a solve made after "Give up and show a solution" is listed as
  not solved; a puzzle left unfinished after at least one turn is listed as not
  solved.
- The Algorithm panel and both replays work on a Mix puzzle (without Save, as there
  is no problem to save to). The keyboard handling was moved into a small shared hook.
- Acceptance tests: over 100 Hard puzzles the scramble applied to a solved cube gives
  the generated cube; over 50 Easy and 50 Medium puzzles the optimum is the number
  aimed for, checked again apart from the generator; a Mix solve leaves problem
  progress, attempts and answers unchanged, byte for byte.
- Timings in the browser (this machine, headless Chrome): making an Easy or Medium
  puzzle takes under 2 ms at worst; a depth-6 search with every sticker counting takes
  1.3 ms typically and 4 ms at worst, so Medium could include 6 on the main thread if
  wanted (it was left at 4 to 5, as the plan says); the first Hard puzzle appears after
  about 1.4 s (fetching and starting the solver, then one solve), later ones after 0.3
  to 0.4 s.
- Build: the first-load file has no solver code; cubejs is two separate files (22 kB
  and 29 kB) and the bridge 1.6 kB, fetched only for a Hard puzzle; the Mix page is its
  own 8.7 kB file and shares the 3D code with the problem page.
- Checks: `npm test` 556 passed (543 before), about 16 s (17 s before; the 100 solver
  runs take 5 s of it, in a file of their own); `npm run validate` exit 0, 59 of 59
  and 6 samples, 0.3 s; `npm run build` succeeds.
- Commits: the owner committed the work as 5f9d4a6 ("Mixer added"); the approval was
  then recorded as "Stage 2 – Step 13: MIX (unranked practice)".

### 2026-10-09 – Step 14: Mosaic, go/no-go report (answered: go, in the reduced form)

No code was written. The report given to the owner, in short:

- Board: the four front faces drawn flat as one 6x6 picture (plain SVG, updated
  live), with the goal picture beside it. Clicking a quarter of the picture selects
  that cube; one live 3D cube shows the selected cube and is the only one that
  turns. One move counter (the moves on all four cubes added up) and one timer.
  Inactive cubes are therefore static pictures, and there is a single WebGL view.
- The 3D cube component does not have to change. A smiley can be designed around the
  four fixed centres with every cube showing its F face (green centres as the two
  eyes and the two ends of the mouth), so no viewFace and no camera work are needed.
  Showing other faces towards the viewer would mean a camera direction option (small
  for the four side faces, more for top and bottom); it can be left out.
- What does have to change: the session engine needs a mode where a move goes to one
  cube (moves recorded with their cube, counted per cube, undo and replay per cube);
  a new board view; a small 3x3 tool that builds a reachable cube showing nine given
  stickers on one face; review and gallery for independent moves; the problem itself.
  About two thirds of the size of Step 11.
- Risks: medium for the session engine (central, but well tested, and Step 11 showed
  how to extend it without disturbing existing tests); medium for the page on a phone
  (picture, cube and eighteen buttons); low for the 3D component and for rendering
  load; the cubejs references (about 20 moves a cube) will be far from the fewest for
  a goal that counts only nine stickers, so "best known" will be easy to beat unless
  the search is used instead.
- Recommendation: go, in the reduced form above (all four cubes show F; no camera
  changes). It is a contained change to the cube component (none) and an additive one
  to the session engine. If the owner would rather not touch the session engine again
  before the wrap-up, defer: the set then stays at 59 problems and independent moves
  stay validated but unplayable.

### 2026-10-09 – Step 14: Mosaic (boss) (approved)

- The owner said go, in the reduced form: all four cubes show their front face, no
  viewFace, no camera changes, one live 3D cube. One new problem, number 60 (60 in
  total): Mosaic: A Smiley, kind multi with independent moves, tags Work backwards and
  Patterns, Hard.
- The picture is a green smiley on yellow, six stickers by six, drawn around the four
  front centres (the eyes and the ends of the mouth), which cannot move. All four
  cubes start solved; only the front face of each counts.
- References, as the owner asked: our own search first, counting only the front face,
  up to the proof limit of 7 moves; the solver over 20 seeded whole cubes only if the
  search finds nothing. Per cube:

  | cube | face it must show | method | moves | proven shortest | whole cubes solved |
  | ---- | ----------------- | ------ | ----- | --------------- | ------------------ |
  | 1    | UUU / UFU / UUU   | search | 6     | yes             | 0                  |
  | 2    | UUU / UFU / UUU   | search | 6     | yes             | 0                  |
  | 3    | FUU / UFF / UUU   | search | 6     | yes             | 0                  |
  | 4    | UUF / FFU / UUU   | search | 6     | yes             | 0                  |

  24 moves in all. The fallback was not needed; it is built and tested, and would
  have given 20 or 21 moves a cube.
- Session engine, additive: with independent moves a turn goes to the selected cube;
  moves are recorded with their cube and counted cube by cube; Undo takes a turn back
  on the cube it was made on; a replay plays each move on its own cube. All 66 earlier
  session tests pass unchanged.
- The page: the four front faces as one flat picture, in which a cube is selected by
  clicking it; one live 3D cube for the selected one; one counter and one timer. The
  goal, gallery card and review replay use the same flat picture. The Algorithm panel
  lists the turns cube by cube.
- New in `src/cube3x3`: `cubeShowingFace`, which builds a reachable whole cube that
  shows nine given stickers on one face. The goals are written with it, and the
  fallback uses it.
- Validator: a cube may claim its reference is the shortest (independent moves, up to
  7 moves), and the claim is checked by search. Two cubes that are the same are now
  refused only when they are turned together: in a mosaic the same face is needed
  more than once, and each cube has to be done. This relaxes a check added in Step 11.
- `viewFace` stays in the types, unused by this problem, for the larger mosaic. A
  "Phase 5: large mosaic (Mona Lisa)" section was added to this file.
- A bug caught by the tests on the way: the code that decides whether a goal is about
  a single face counted the six centres, which the mask helper always includes, and
  so never found one. Centres are now left out of that question.
- Checks: `npm test` 585 passed (556 before), about 22 s (16 s before); `npm run
  validate` exit 0, 60 of 60 and 6 samples, 0.4 s; `npm run build` succeeds.
- Commits: the owner committed the work as 71cc499 ("Step 14 done"); the approval was
  then recorded as "Stage 2 – Step 14: Mosaic (boss)".

### 2026-10-09 – Step 15: Wrap-up and Phase 2 gate (approved)

- README brought up to the finished state and checked against the code: a new
  "The problems: data model and kinds" section (common fields, the six kinds with
  their fields, and the set by kind, tag and difficulty); the move-count definition
  as one section, including cubes turned one by one and stages; every validation
  rule, grouped by kind and written from the validator's own messages; provenance
  values and which items each kind records; the three construction methods (backward
  construction, effect builder, seeded generation) side by side; Mix; review mode for
  every kind; how to add a problem. Stale statements were corrected (which layers
  import which, what the samples are for, that every kind is playable).
- Two validator rules from the first build were not pinned by a broken fixture: the
  id format had none, and "start, goal or reference cannot be read" had one that
  matched only part of the message. Both are now pinned exactly, so the README's
  statement that every rule has such a test is true.
- A test pins the counts the README states: 60 problems; match 47, predict 4,
  possible 3, cycle 3, multi 2, chain 1; Easy 21, Medium 23, Hard 16; Warm-up 8,
  Visualize 4, Patterns 12, Decompose 14, Build a tool 14, Impossible or not? 3,
  Cycles 3, Work backwards 2, Shortest path 2 (problems 16 and 60 carry two tags).
- No problem and no behaviour of the app changed in this step.
- Deferred, for the owner to decide at the gate: showing a cube with a face other
  than its front towards the viewer, and everything else under "Phase 5: large
  mosaic"; Mix Medium with 6-move puzzles (fast enough, left at 4 to 5); shorter
  published algorithms where the reference is the standard one; the unverified
  second hint of problem 7; saving an algorithm for a problem with several move
  lists; the rule for flipped edges, which problem 49 states without spelling out;
  gallery cards of predict problems, which all show a solved cube; CLAUDE.md still
  says Stage 2 is in progress.
- Checks: `npm test` 588 passed (585 before), about 21 s; `npm run validate` exit 0,
  60 of 60 and 6 samples, 0.3 s; `npm run build` succeeds.
- Commits: the owner committed the work as 9b85ca5 ("Last commit of Stage 1") and
  went on to Stage 3, which this log takes as approval; it was then recorded as
  "Stage 2 – Step 15: Wrap-up and Phase 2 gate". This was the last step of Stage 2.
