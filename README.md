# CubeCode

A LeetCode-style practice site for the Rubik's cube. Pick a problem, look at the
goal picture, and turn a virtual 3x3 cube until it matches. Some problems ask
for an answer instead of a solve, and Mix makes fresh practice puzzles.

There are 60 problems (see "The problems: data model and kinds"). There is no
login and no backend; progress is saved in the browser.

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev        # start the site at http://localhost:5173
npm test           # run all tests once
npm run validate   # check every problem (see "How solutions are verified")
npm run build      # type-check and build into dist/
```

Other scripts: `npm run test:watch`, `npm run typecheck`, `npm run preview`
(serve the built site), and `npm run find-references`,
`npm run pattern-references`, `npm run decompose-problems`,
`npm run tool-problems`, `npm run answer-problems`,
`npm run hard-problems` and `npm run mosaic-problem` (see
[Reference solutions](#reference-solutions-found-by-computer)).

Pages: `/` is the problem list, `/problems/<id>` is one problem, `/gallery`
shows every problem's picture at once, and `/mix` makes practice puzzles on the
spot. With `npm run dev` only, `/gallery?review=1` adds everything needed to
check a problem (see "Review mode"), and `/samples` has a small example of each
kind of problem other than the usual one.

## How to play

- Drag the cube (or swipe on a touch screen) to look around it. This only moves
  the camera; it never counts as a move. **Reset view** returns to the default
  angle showing the top, front and right faces.
- Turn faces with the 18 buttons or the keyboard:

  | Key                         | Turn                         |
  | --------------------------- | ---------------------------- |
  | `U` `D` `L` `R` `F` `B`     | that face, clockwise         |
  | `Shift` + letter            | that face, counterclockwise  |
  | letter, then `2`            | half turn (counts as 1 move) |
  | `Backspace`                 | undo (see below)             |

- The timer starts on your first move. While you solve, only the move counter
  and the timer are shown; your moves are recorded silently.
- **How moves are counted** is defined under "How moves are counted" below. In
  short: R, R' and R2 each count 1, and so does a run of turns of one face.
- **Undo** takes back your last turn by making the opposite turn. That turn is
  recorded like any other, so the counter never goes back down. Undoing straight
  after a turn is free, because both turns are on the same face.
- **Reset** ends the attempt and starts a new one.
- **After a solve** two buttons show sequences on the cube, and they are
  different things:
  - **Algorithm (your moves)** opens a panel with the moves you made. Simplify
    switches between every turn as you made it and the same sequence with
    cancelling turns removed (R R becomes R2, R L R' becomes L). Copy copies what
    is shown, Replay on cube plays it from the problem's start, and Save keeps it
    in a "Saved algorithms" list on the problem page.
  - **View solution (reference)** plays the problem's reference solution.
- The cube is held yellow on top and green in front, with white underneath,
  orange on the right, red on the left and blue behind. That is the standard
  colour scheme turned upside down, so the first layer is built on the white
  bottom face and last-layer sequences act on the yellow top face. The centre of
  each face carries its letter, and centres never move.
- Some problems add **rules**, listed under the description: only certain faces
  may be turned (the other buttons are dimmed and nothing turns), or there is a
  move limit (going one move over ends the attempt, and Reset starts again).

### How moves are counted

This is the one definition used everywhere: by the counter on the page, by the
move limit, by "best known" and by the difficulty rule.

- R, R' and R2 each count 1 (the half-turn metric).
- Turning the same face several times in a row counts 1 in total, however many
  turns it is and even if they cancel out, because it is one visit to that
  face. R then R is one move, like R2; R then R' is one move, though nothing has
  changed. R U R counts 3.
- A turn made by Undo is a turn like any other. Straight after the turn it
  takes back it is on the same face, so it adds nothing; the count never goes
  down.
- Reference solutions never turn the same face twice in a row, so their move
  count is simply their number of turns.
- With several cubes turned together, one turn of all the cubes is one move.
- With cubes turned one by one, moves are counted on each cube by itself and
  added up. A run of turns of one face is one move only while it stays on one
  cube: R on one cube and R on another are two moves.
- In a problem with stages, the count runs on across the stages.

`countMoves` in the engine is the definition in code.

### Problems that are answered

Three kinds of problem have no cube to turn. You look, think and answer:

- **Predict.** A start picture and a sequence are given, and four pictures of
  the whole cube unfolded. Pick the one the sequence makes and press Check
  answer. The right picture is then shown either way, and **Replay on cube**
  plays the sequence on a 3D cube.
- **Possible.** A cube is shown that you can look at from every side but not
  turn. Say whether a solved cube could get there by turning its faces. The
  explanation is shown after you answer, right or wrong.
- **Cycle.** A sequence is given, with a picture of a solved cube after doing it
  once. Type how many times it must be done before the cube is solved again
  for the first time. A wrong number can be corrected; after the right one, the
  page explains the answer from how the pieces move.

Such a problem counts as solved once it has been answered correctly. Wrong
answers given before that are counted and shown in the problem list.

### Several cubes, and stages

Two more kinds are played by turning, on the same page as the usual problems:
problems 58 and 60 have several cubes, and problem 59 has five stages.

- **Several cubes turned together.** The cubes are shown side by side, each
  with its own goal. Every turn you make, with the buttons or the keyboard, is
  made on all of them, and Undo and Reset act on all of them too. There is one
  move counter and one timer. The problem is solved when every cube matches
  its goal at the same moment; one cube at its goal is not enough.
- **Several cubes turned one by one.** Each cube has its own moves. In problem
  60, the Mosaic, four cubes sit in a square and their front faces make one
  picture, drawn flat; only those faces count. Click a cube in the picture to
  select it: it is the one shown in 3D, and the one your turns go to. Moves are
  counted cube by cube and added up, Undo takes back the last turn on the cube
  it was made on, and the Algorithm panel lists your turns cube by cube.
- **Stages.** One cube has several goals in a row, listed under the
  description. The goal picture shown is the one for the stage you are on. A
  stage is done the first time its goal is met; the next stage then starts
  from wherever the cube is, and a stage that is done stays done even if you
  break it again. The score is the number of moves over all the stages, and
  after the last stage the Algorithm panel also lists your turns stage by stage.

### Mix

`/mix` makes a practice puzzle each time you press **Mix**, at one of three
difficulties:

- **Easy**: a cube 2 or 3 moves from solved. **Medium**: 4 or 5 moves. The page
  tells you the number ("Solvable in 4 moves, and not in fewer"), and it is
  true: the puzzle is kept only if a search finds that no shorter way exists.
- **Hard**: a cube in a completely random position, every reachable position
  being equally likely. Its scramble is shown as text, so the same cube can be
  set up on a real one. The first Hard puzzle takes a second or so, because the
  solver is fetched and started only then.

Mix is not ranked. It never changes your progress on the problems, and its
puzzles are not saved. The page keeps a few personal figures per difficulty:
how many you have solved, your fewest moves, your best time, and your last ten
puzzles. **Give up and show a solution** plays a solution on the cube; a solve
made after that is listed as not solved. The Algorithm panel works as on a
problem, without Save.

## Project layout

```
src/
  engine/      The cube itself. Pure TypeScript, no React or three.js.
  cube3x3/     Code that only makes sense for the 3x3 cube: the cube as pieces, the rules
               a real cube obeys, random states, the pattern checks, the solver bridge.
  problems/    The problem format, the problems, and the checks that validate them.
  mix/         Practice puzzles made at run time: the one place where anything is random.
  storage/     Progress, attempts and saved algorithms, behind interfaces.
  session/     One attempt at a problem: recorded moves, undo, timer, solved check.
  render/      The three.js 3D cube, and the still 3D pictures used in the gallery.
  components/  React components.
  pages/       The problem list, the problem page, the gallery and Mix.
  review/      Review mode for the gallery. Development builds only.
  dev/         A small example of each kind of problem other than the usual one, used by the
               tests and shown at /samples. Development builds only.
scripts/       Dev-only helpers. Nothing here ships to the browser.
```

The layers are kept apart. `engine` knows nothing about anything else. `cube3x3`
uses only `engine`. `problems` and `mix` use those two. The UI (`session`,
`storage`, `render`, `components`, `pages`) uses all of them, and nothing below
it imports React.

### The engine

A cube state is an array of 54 stickers, 9 per face, in the face order
U R F D L B. `src/engine/layout.ts` has a diagram of which index is where.
The main functions, all exported from `src/engine`:

| Function                          | What it does                                             |
| --------------------------------- | -------------------------------------------------------- |
| `applyMoves(state, moves)`        | Apply notation such as `"R U R' U'"`                     |
| `invert(moves)`                   | The sequence that undoes `moves`                         |
| `isSolved(state)`                 | Is every face one colour?                                |
| `matchesGoal(state, goal, mask?)` | Compare with a goal, ignoring stickers the mask excludes |
| `randomScramble(length, seed)`    | A repeatable scramble                                    |
| `judgeMove(made, next, constraints)` | Whether a turn is allowed, and whether the move limit is passed |
| `relabelMoves(moves, faceMap)`    | The same sequence for a cube held in another orientation |
| `countMoves(moves)`               | Move count as defined under "How to play"                |
| `simplify(moves)`                 | Merge and cancel turns: `"R L R'"` becomes `"L"`         |
| `commutator(a, b, setup?)`        | The sequence `S A B A' B' S'`, written out               |
| `mirror(moves)`                   | The left-right mirror image: `"R U R' U'"` becomes `"L' U' L U"` |
| `predictOptions(sequence, seed, start?)` | The four options of a predict problem: the sequence and three believable mistakes, in an order fixed by the seed |
| `matchingOptions(start, sequence, options)` | Which options show the picture the sequence makes  |
| `orderByRepeating(sequence)`      | How many repeats return a solved cube to solved, by doing them |
| `findShortestSolution(start, goal, mask, maxDepth)` | Shortest solution up to a depth cap, or `null` |

A **mask** is 54 booleans: `true` for stickers that count, `false` for "don't
care". Helpers: `crossMask(face)`, `layerMask(face)` and `maskFromString(text)`.

### The 3x3 toolkit

`src/cube3x3/` holds what is specific to the 3x3 cube. Like the engine it is
pure TypeScript with no React. Its main functions:

| Function                               | What it does                                                        |
| -------------------------------------- | ------------------------------------------------------------------- |
| `readCubies(state)` / `fromCubies`     | Stickers to pieces and back; rejects pictures no physical cube could show |
| `checkReachable(state)`                | Can a real cube be turned into this? If not, which rule is broken   |
| `composeStates(a, b)`, `invertState(a)` | Do one state after another; undo a state                            |
| `randomState(seed)`                    | A uniformly random reachable cube, the same for the same seed       |
| `randomStateHolding(seed, pieces)`     | The same with the named pieces left solved                          |
| `buildEffect(effect)`                  | A state from a description: which pieces cycle, twist or flip       |
| `describeEffect(state)`                | The reverse: the description of a state                             |
| `EFFECT_SHAPES`                        | Plain-language checks for kinds of effect ("exactly two edges are flipped where they sit") |
| `cubeShowingFace(face, rows, seed)`    | A reachable whole cube that shows nine given stickers on one face   |
| `cycleStructure(state)`                | Which pieces trade places in loops, and whether they come back turned |
| `orderFromCycles(cycles)`              | How many repeats bring the cube back, from the loops alone          |
| `describeCycles(cycles)`               | The same in plain sentences, ending with the answer                 |
| `PATTERN_CHECKS`                       | Plain-language checks for named patterns                            |
| `piecesMask(pieces)`, `faceMask(face, parts)`, `combineMasks(...)` | Masks for partial goals, by piece ("DF", "DFR") or by what one face shows |

**Which positions are reachable.** A cube taken apart and reassembled at random
can be solved only one time in twelve. A position is reachable exactly when
three things hold: the twists of the eight corners add up to a multiple of
three, the number of flipped edges is even, and corners and edges have been
shuffled with the same parity (so two pieces cannot be swapped by themselves).
`checkReachable` reports which of these fail.

**The solver.** Full solutions come from the `cubejs` package (Kociemba's
two-phase algorithm), reached only through the bridge in `src/cube3x3/solver.ts`.
It gives `solve(state)` and `solveBetween(a, b)`, refuses states no real cube
can reach (the search might never end), and is prepared once and reused. Tests
and scripts load it with `getSolver()` from `solverNode.ts`. The app must load
`solverBrowser.ts` with a dynamic import at the moment it is first needed; there
cubejs runs in a Web Worker, because preparing it takes about a second and would
otherwise freeze the page. cubejs is therefore never part of what the page loads
at start. The one place in the app that uses the solver is Mix, for its Hard
puzzles; a build shows cubejs as two separate files (22 kB and 29 kB) that only
the worker fetches.

## The problems: data model and kinds

A problem is plain data: one file in `src/problems/data/`, listed in
`src/problems/index.ts`. The types are in `src/problems/types.ts`.

**Every problem has** an `id` (lowercase, used in the URL, never changed), a
`number` (its place in the list, never reused), a `title`, a `puzzle` (only
`'3x3'` exists), a `kind`, a `difficulty` (Easy, Medium or Hard) with an
optional `difficultyNote`, one or more `tags` from a closed set, a
`description`, three `hints`, and `provenance`.

**The six kinds:**

| Kind       | What you do                                          | Its own fields                                                       |
| ---------- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| `match`    | Turn the cube until it matches the goal picture      | `start`, `goal`, `mask?`, `referenceSolution`, `bestKnownMoves`, `provenOptimal?`, `constraints?`, and the optional checks `scrambleShown`, `pattern`, `alreadySolved`, `effect`, `commutator` |
| `predict`  | Pick the picture a sequence makes, out of four       | `start`, `sequence`, `options` (four sequences). No answer is stored |
| `possible` | Say whether turning could reach a position           | `position`, `answer`, `explanation`, `referenceSolution?`            |
| `cycle`    | Say how many repeats of a sequence bring the cube back | `sequence`. No answer is stored                                    |
| `multi`    | Solve several cubes, turned together or one by one   | `cubes` (each: `start`, `goal`, `mask?`, `viewFace?`, `provenOptimal?`), `moveMode`, `referenceSolutions`, `constraints?` |
| `chain`    | Take one cube through several goals in order         | `start`, `stages` (each: `title`, `goal`, `mask?`), `referenceSolutions`, `constraints?` |

A **start** is face turns applied to a solved cube, or 54 stickers written out.
A **goal** is the solved cube, what some moves make, or 54 stickers written
out. A **mask** says which goal stickers count. **Constraints** limit the faces
that may be turned and the number of moves. All of these are described under
"Add a new problem".

**The set as it stands**, 60 problems:

| By kind    |    | By tag             |    | By difficulty |    |
| ---------- | -- | ------------------ | -- | ------------- | -- |
| match      | 47 | Warm-up            |  8 | Easy          | 21 |
| predict    |  4 | Visualize          |  4 | Medium        | 23 |
| possible   |  3 | Patterns           | 12 | Hard          | 16 |
| cycle      |  3 | Decompose          | 14 |               |    |
| multi      |  2 | Build a tool       | 14 |               |    |
| chain      |  1 | Impossible or not? |  3 |               |    |
|            |    | Cycles             |  3 |               |    |
|            |    | Work backwards     |  2 |               |    |
|            |    | Shortest path      |  2 |               |    |

Two problems carry two tags (16 and 60), so the tags add up to 62. A test pins
these counts.

## Add a new problem

Every problem has a `kind` (see the table above). **match** is described first.
**predict**, **possible** and **cycle** are answered instead of played; see
"Problems of the answered kinds" below. **multi** (several cubes) and
**chain** (stages) are played like match problems; see "Several cubes, and
stages" below.

1. Create a file in `src/problems/data/`, for example `11-my-problem.ts`:

   ```ts
   import type { MatchProblem } from '../types';

   const problem: MatchProblem = {
     id: 'my-problem',            // unique, lowercase, used in the URL
     number: 11,                  // position in the list; never reused
     title: 'My Problem',
     puzzle: '3x3',               // the only puzzle for now
     kind: 'match',
     difficulty: 'Easy',          // must follow the difficulty rule, or give a difficultyNote
     tags: ['Warm-up'],           // one or more skill tags, from the closed set below
     description: 'One or two plain sentences.',
     start: { kind: 'scramble', moves: "R U R' U'" },   // see below
     goal: { kind: 'solved' },                          // see below
     referenceSolution: "U R U' R'",
     bestKnownMoves: 4,           // must equal the length of referenceSolution
     provenOptimal: true,         // only for 7 moves or fewer; validation checks it
     provenance: {                // where each item came from; see "Provenance"
       start: { source: 'memory', verifiedBy: 'validate: the reference takes it to the goal' },
       goal: { source: 'computed', note: 'The solved cube.' },
       reference: { source: 'search', note: 'findShortestSolution, depth cap 6' },
     },
     hints: {
       nudge: 'Hint 1: a nudge in words.',
       firstSteps: 'Hint 2: a method, or the first few moves.',
       explanation: 'Hint 3: shown next to the full reference solution.',
     },
   };

   export default problem;
   ```

2. Import it in `src/problems/index.ts` and add it to the `PROBLEMS` list.

3. Run `npm run validate` and fix anything it reports.

4. Open `/gallery?review=1` (see "Review mode") and look at the goal picture, the
   start picture and the checks. The goal should be something a person wants to
   make, and for a partial goal the grey stickers should make it obvious what is
   not required.

No other code needs to change.

**Skill tags** are a closed set; validation rejects any other string: Warm-up,
Visualize, Patterns, Decompose, Build a tool, Impossible or not?, Cycles, Work
backwards, Shortest path.

**The start** is one of two things, and it must be fixed, never random at
runtime, so every user sees the same problem:

- `{ kind: 'scramble', moves: "R U R' U'" }`: face turns applied to a solved cube
  (`''` for the solved cube itself). Write the moves out, or generate them once
  with a seeded script and paste the output, recording the script and seed in
  the provenance.
- `{ kind: 'state', stickers: '...' }`: 54 face letters in sticker order.

**The goal** can be written three ways:

- `{ kind: 'solved' }`: the solved cube.
- `{ kind: 'moves', moves: 'R2 L2 U2 D2 F2 B2' }`: the state those moves produce
  from a solved cube.
- `{ kind: 'state', stickers: '...' }`: 54 face letters in sticker order
  (spaces allowed), as in `09-superflip.ts`.

**For a partial goal**, add a `mask`. Stickers it excludes are drawn grey in
the goal picture and ignored when checking:

```ts
import { FIRST_TWO_LAYERS, combineMasks, faceMask, piecesMask } from '../../cube3x3';
// ...
goal: { kind: 'solved' },
mask: piecesMask(['DF', 'DR', 'DB', 'DL', 'DFR']),            // the white cross and one corner
// or: the bottom two layers, plus only the top stickers of the four top edges
mask: combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges'])),
```

Pieces are named by the faces they touch. The engine also has `crossMask(face)`,
`layerMask(face)` and `maskFromString(text)`.

**A promise about the start.** When the description says something is already
solved at the start ("the first layer is solved"), say so in the data too:

```ts
alreadySolved: [{ what: 'the first layer', mask: piecesMask(FIRST_LAYER) }],
```

Validation checks that the start really has those stickers solved, and that the
description contains the words in `what`.

**Building a partial-goal problem backwards.** The Decompose problems are made
by `scripts/decompose-recipes.ts` and `npm run decompose-problems`:

1. Y is a state that satisfies the goal: a seeded random cube with the goal's
   pieces held solved, so that everything else looks scrambled.
2. M is the intended solution, either written out or a seeded scramble.
3. The start is Y with M undone, stored as a 54-letter state.
4. The reference is M, unless the search finds something shorter, in which case
   it is the search's solution. Every reference of 7 moves or fewer is then
   proven optimal by validation.

A test rebuilds every start from its recipe, so the stored state cannot drift
from the recipe that produced it.

**A start built from a written effect.** A problem about a named algorithm must
not get its start from that algorithm: playing a sequence backwards and then
forwards always ends on the solved cube, whatever the sequence is, so it would
prove nothing. Instead the start is written as what has happened to the pieces,
in words and in the form the effect builder takes:

```ts
start: { kind: 'state', stickers: 'UUUUUUUUU BLFRRRRRR FFRFFFFFF DDDDDDDDD LRLLLLLLL RBBBBBBBB' },
effect: {
  says: 'Two top corners have swapped: front-right and back-right. Two top edges have swapped: left and right. All four still have yellow on top, and nothing else has moved.',
  effect: { cornerCycles: [['URF', 'UBR']], edgeCycles: [['UL', 'UR']] },
  shape: 'top-layer-permutation',
},
```

In a cycle the piece at each place goes to the next and the last goes to the
first; twists and flips are named by the place where the piece ends up (see
`src/cube3x3/effects.ts`). Validation builds the state from `effect` and fails
unless it is exactly the stored start, and unless the start is of the kind
`shape` names. The remembered algorithm then has to solve a start it had no
part in making. `npm run tool-problems` prints each built start to paste in.

**A commutator.** When the reference is "do A, do B, undo A, undo B", store the
parts and generate the reference from them:

```ts
commutator: { a: "R U R'", b: 'D' },                 // plus an optional setup
referenceSolution: commutator("R U R'", 'D'),        // R U R' D R U' R' D'
```

Validation checks that the reference is exactly what the parts give, and that
the problem has a written effect with a `shape`.

**Problems of the answered kinds.** They have the common fields (id, number,
title, puzzle, kind, difficulty, tags, description, hints, provenance) and
these of their own:

```ts
// predict: which picture does the sequence make?
kind: 'predict',
start: { kind: 'scramble', moves: '' },          // usually the solved cube
sequence: 'R F',
options: predictOptions('R F', 5),               // four sequences in a fixed order; 5 is the seed

// possible: can turning reach this position?
kind: 'possible',
position: stateToString(buildEffect({ cornerCycles: [['URF', 'UFL']] }, { allowUnreachable: true })),
answer: 'impossible',                            // your claim; the checker has the last word
explanation: 'Shown after answering: which rule decides it, in plain words.',
referenceSolution: undefined,                    // required for "possible", forbidden for "impossible"
difficultyNote: 'Why this one is Medium.',       // these two kinds have no difficulty rule

// cycle: how many repeats bring the cube back?
kind: 'cycle',
sequence: 'R2 U2',
difficultyNote: 'Why this one is Easy.',
```

No answer is stored for predict or cycle. The right option is the one whose
picture equals the sequence's result, and the number of repeats is counted by
the engine, each time it is needed; validation fails a problem that carries an
`answer` field of its own. A possible problem does store an answer, because it
is the author's claim: validation fails unless the reachability checker says the
same. The solver is never run on a position the checker calls unreachable.

Problems 44 to 53 are of these kinds. Their sequences, seeds and positions are
listed in `scripts/answer-recipes.ts`; the problem files hold the options and
positions written out, and a test checks each file against its recipe, so a
change to the option builder cannot change a problem unnoticed. Hints for these
kinds stop short of the answer: the third one gives everything needed to work it
out, not the answer itself.

`src/dev/samples.ts` has a further example of each. Those samples are not
problems (they are not in `PROBLEMS`), but `npm run validate` checks them and
lists them under their own heading.

**Several cubes, and stages.** Both kinds have the common fields and these:

```ts
// multi: several cubes
kind: 'multi',
cubes: [
  { start: { kind: 'scramble', moves: "F U' R'" }, goal: { kind: 'solved' } },
  { start: { kind: 'scramble', moves: '' }, goal: { kind: 'moves', moves: "R U F'" } },   // each may have a mask
],
moveMode: 'shared',                    // one move list turns every cube
referenceSolutions: ["R U F'"],        // one list when shared; one per cube when 'independent'

// chain: one cube, several stages
kind: 'chain',
start: { kind: 'scramble', moves: "L' U2 L U L' U L R U' R' L" },
stages: [
  { title: 'The white cross', goal: { kind: 'solved' }, mask: crossMask('D') },
  { title: 'The bottom layer', goal: { kind: 'solved' }, mask: layerMask('D') },
  { title: 'The whole cube', goal: { kind: 'solved' } },
],
referenceSolutions: ["L'", "R U R'", "L' U' L U' L' U2 L"],   // one per stage, each carrying on from the last
```

There is no `bestKnownMoves`: the "best known" number shown is the length of
the reference solutions, all together. Difficulty follows that total.

With `moveMode: 'independent'` each cube has its own moves and its own
reference, and a cube may set `provenOptimal: true` when a search has shown its
reference is the shortest (validation checks it, up to 7 moves). When every
cube's goal counts one face only, as in the Mosaic, the page shows the cubes as
one flat picture of those faces. `cubeShowingFace` in `src/cube3x3/faces.ts`
builds the whole cube such a goal needs from the nine stickers one face must show.

A cube may also name a `viewFace`, the face meant to point at the viewer.
Validation checks that some sticker that counts is on that face, but no problem
uses another face than the front yet, and the 3D cube is always drawn from the
usual angle. The field is kept for larger mosaics (see "Phase 5" in
`docs/stage-2-plan.md`). Moves always name the cube's own faces, the letters on
its centres.

**Constraints** are optional rules on the moves:

```ts
constraints: { allowedMoves: ['R', 'U'], maxMoves: 6 },
```

`allowedMoves` lists the faces that may be turned (every turn of a listed face is
allowed). `maxMoves` is a move limit: an attempt that goes over it ends. The
reference solution must obey both, and `maxMoves` cannot be below
`bestKnownMoves`.

**A scramble shown in the description.** When a problem is about undoing a given
sequence, the description quotes the scramble. Say so in the data:

```ts
start: { kind: 'scramble', moves: "R U D U' F" },
scrambleShown: 'shortcut',   // or 'plain'
```

With `'plain'`, validation checks that the description contains the scramble
exactly as stored. With `'shortcut'`, the description also promises that the
scramble can be undone in fewer moves than it has, and validation checks that
the reference solution is shorter than the scramble.

**A goal that is a named pattern.** A pattern's goal is whatever a remembered
sequence produces, and a remembered sequence can be wrong. So every problem
tagged Patterns must say how its picture is verified:

```ts
goal: { kind: 'moves', moves: "U D' R L' F B' U D'" },
pattern: { check: 'six-spots' },
// or, when no check can be written:
pattern: { visualOnly: 'Why there is no check, and what to look for.' },
```

A check lives in `src/cube3x3/patterns.ts`. It states in plain words what the
pattern looks like ("on every face the eight outer stickers share one colour,
different from the centre") and tests a cube state against that. Validation runs
it on the goal, so a wrong sequence fails instead of quietly becoming a different
picture. Write the check from what the pattern is, before running the sequence,
and never loosen it to make a sequence pass. A pattern with `visualOnly` has to
be judged by eye in review mode.

**Seeded generation.** Nothing in a problem is random when the site runs: every
user sees the same start. Where chance is wanted, it comes from a seed, and the
same seed always gives the same result. The generators are `randomScramble`
(a sequence of turns, optionally of some faces only), `randomState` (a cube
drawn evenly from every position that turning can reach), `randomStateHolding`
(the same with named pieces left solved), `predictOptions` (the order of the
four options) and `cubeShowingFace` (a whole cube around one given face). Their
output is written into the problem file, and the script and seed are recorded
in the provenance and in a recipe under `scripts/`, which a test re-runs. Where
a seed had to be chosen, the rule is written down and tested, usually "the
first seed, counting from 1, that gives what is wanted". Mix is the one place
that draws fresh random numbers at run time.

**Three ways of building a problem**, then, besides typing it in:

| Method                | What is fixed first                         | What follows from it                               | Used for                      |
| --------------------- | ------------------------------------------- | -------------------------------------------------- | ----------------------------- |
| Backward construction | A cube that satisfies the goal, and the intended solution | The start: that cube with the solution undone | Decompose problems 26 to 33   |
| Effect builder        | What has happened to the pieces, in words and as cycles, twists and flips | The start, which the remembered algorithm must then solve | Build a tool problems 6 to 8 and 34 to 43; the positions of 48 to 50 |
| Seeded generation     | A seed and a generator                      | A scramble or a whole cube; the reference comes from the search or the solver | 4, 5, 10, 54 to 57, 59; the option order of 44 to 47; the goals of 60 |

**Provenance** records, for each item of the problem, where it came from. The
items are `start`, `goal` and `reference` for a match problem; `start`,
`sequence` and `options` for predict; `position` (and `reference`, if there is
one) for possible; `sequence` for cycle; `cubes` and `reference` for multi;
`start`, `stages` and `reference` for chain. Each item has a source:

| source      | meaning                                                              |
| ----------- | -------------------------------------------------------------------- |
| memory      | typed from memory; `verifiedBy` must say how it was checked          |
| solver      | output of the cubejs solver                                          |
| search      | output of `findShortestSolution`, so proven shortest                 |
| constructed | produced by a script; `note` must name the script and its seed       |
| computed    | derived by the engine when the problem is loaded or validated        |
| legacy      | an older problem whose origin is not known                           |

A `verifiedBy` line says which check stands behind the item; it is required for
`memory`. No problem uses `legacy` any more.

## Difficulty rule

Difficulty follows a measure that depends on the problem's kind
(`expectedDifficulty` in `src/problems/types.ts`):

| Kind            | Measured by                                              | Rule                                  |
| --------------- | -------------------------------------------------------- | ------------------------------------- |
| match           | `bestKnownMoves`                                         | Easy up to 8, Medium 9 to 14, Hard 15+ |
| multi           | reference length (shared) or the sum over cubes (independent) | same                             |
| chain           | the sum of the stage references                          | same                                  |
| predict         | the length of the sequence                               | Easy up to 3, Medium 4 to 6, Hard 7+  |
| possible, cycle | nothing                                                  | set by hand, with a `difficultyNote`  |

A problem may depart from its rule, for example a short sequence that has to be
known in advance, or a goal that is mostly masked. In that case give the reason
in a `difficultyNote` in the problem file. Validation fails a problem whose
difficulty breaks the rule with no note.

## How solutions are verified

No move sequence is trusted because someone remembered it. `npm run validate`
(and `npm test`, which runs the same checks) goes through every problem and
fails, naming the problem id and the reason, unless all of the following hold.
Every rule has a test with a deliberately broken problem that must fail with
the expected message.

**Every problem**

- the id is lowercase letters, digits and hyphens; there is a title, a
  description and all three hints;
- the puzzle is a known one, the kind exists, the difficulty is Easy, Medium or
  Hard, and there is at least one tag, each from the closed set of skill tags;
- every item of the problem has a provenance entry with a known source; an item
  from memory says how it was verified, and a constructed one names its script
  and seed;
- constraints, if any, make sense: `allowedMoves` lists at least one face and
  only faces, and `maxMoves` is a whole number of at least 1;
- the difficulty follows the rule for its kind, or a `difficultyNote` says why
  not (kinds without a rule always need the note).

**match**

- the start, goal and reference can be read, and the mask has 54 entries;
- the start is a physical cube that turning can reach, and so is the goal when
  every sticker of it counts;
- the reference solution takes the start to the goal under its mask;
- the start does not already match the goal;
- the reference never turns the same face twice in a row;
- `bestKnownMoves` equals the length of the reference;
- the reference obeys the constraints (allowed faces only, no longer than
  `maxMoves`), and `maxMoves` is not below `bestKnownMoves`;
- a reference of 7 moves or fewer is the shortest there is, and the problem
  says so with `provenOptimal: true`; a longer one does not claim it (see "Best
  known and proven optimal");
- `scrambleShown` is `'plain'` or `'shortcut'`, and is set only on a start
  written as a scramble; the description then contains that scramble exactly,
  and if it promises a shortcut, the reference is shorter than the scramble;
- a problem tagged Patterns says how its goal picture is verified, by exactly
  one of a pattern check that exists, which the goal then passes, or a written
  reason why it can only be judged by eye;
- whatever `alreadySolved` promises is solved at the start, and the description
  uses the same words;
- a written `effect` has its words, can be built, builds exactly the stored
  start, and names a kind of effect that exists and that the start is;
- a `commutator` has readable parts, the reference is exactly what they give,
  and the problem has a written effect with a kind.

**predict**

- there are exactly four options, and the start, sequence and options can be read;
- the start is a physical cube that turning can reach;
- the sequence has at least one move and never turns the same face twice in a row;
- the four options show four different pictures, and one of them is the picture
  the sequence makes;
- no answer is stored.

**possible**

- the position can be read, is a cube put together from real pieces, and is not
  the solved cube;
- the answer is "possible" or "impossible", and it is what the reachability
  checker says;
- there is an explanation;
- a possible position has a reference solution that can be read, solves it, and
  never turns the same face twice in a row; an impossible one has none.

**cycle**

- the sequence can be read, has at least one move, never turns the same face
  twice in a row, and does change the cube;
- no answer is stored.

**multi**

- the move mode is shared or independent; there are at least two cubes; there
  is one reference for shared moves and one per cube for independent ones;
- every cube can be read and its mask has 54 entries; every start can be
  reached by turning, and so can every goal whose stickers all count;
- a `viewFace` is a real face, and some sticker that counts is on the face shown;
- shared: the one reference takes every cube to its own goal, not every cube is
  at its goal already, and no two cubes are the same;
- independent: each reference takes its own cube to its goal, and no cube
  starts at its goal;
- no reference turns the same face twice in a row;
- a cube that claims its reference is the shortest has independent moves and at
  most 7 of them, and a search finds nothing shorter;
- the references keep to the constraints, the move limit applying to all the
  moves together.

**chain**

- there are at least two stages, each with a title, and one reference per stage;
- the start, stages and references can be read, and every mask has 54 entries;
- the start can be reached by turning, and so can a stage goal whose stickers
  all count;
- every stage counts all the stickers the stage before counted, with the same
  colours;
- played in order, each reference has at least one move and ends with its
  stage's goal met, and no stage is already met when it begins;
- the references never turn the same face twice in a row, even from the end of
  one stage to the start of the next, so that the total is what the move
  counter would show;
- the references keep to the constraints, the move limit applying to the total.

**The set as a whole**

- ids are unique, and so are numbers;
- no two problems are the same puzzle: two match problems with the same start,
  goal and mask; two predict problems asking for the same picture from the same
  start; two possible problems showing the same position; two cycle problems
  whose sequences do the same to the cube; two multi problems with the same
  cubes and move mode; two chain problems with the same start and stages.

It ends with a summary table of every problem: number, id, kind, difficulty,
tags, moves, whether optimality is proven, constraints, and for the answered
kinds the answer the engine computes (which option, possible or impossible, or
how many repeats). Below the table it lists every pattern goal with the check it
passed, or "visual check only", and then the dev-only samples.

**How many repeats, computed two ways.** `orderByRepeating` in the engine does
the sequence over and over and counts. `cycleStructure` and `orderFromCycles`
in `src/cube3x3/cycles.ts` never repeat anything: they read off which pieces
trade places in loops, note for each loop whether its pieces come back twisted
or flipped (then it takes three or two trips round), and take the least common
multiple. The two share no code, and tests require them to agree on 500 seeded
sequences and 40 random cubes. The answer shown to the user comes from the
first; the explanation shown after a right answer comes from the second.

**Best known and proven optimal.** `bestKnownMoves` is the shortest solution we
know, not a promise that nothing shorter exists. For reference solutions of 7
moves or fewer, validation runs an exhaustive search
(`findShortestSolution` in `src/engine/search.ts`) of every shorter sequence, so
up to 6 moves. If it finds a solution, the problem fails and the shorter
sequence is printed. If it finds none, the problem must be marked
`provenOptimal: true`, and the site then labels the number "Optimal" instead of
"Best known". Longer solutions cannot be checked this way in reasonable time, so
they may not claim it. When a problem restricts the allowed faces, the search is
restricted the same way.

The search skips sequences that only repeat others ("R R'", or "D U" when "U D"
is tried). A test checks that this loses nothing: with and without the skipping,
exactly the same cube states are reached for every depth up to 4.

**Where reference solutions come from:**

| Kind of problem                         | Source                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------- |
| Named algorithm (Sune, T-perm, ...)     | The standard sequence, checked against a start built from a written effect and never from the sequence itself |
| Flip two edges, twist two corners       | No remembered sequence: a commutator built from a part found by `findShortestSolution`, or the solver's solution if that is shorter |
| Possible position (kind "possible")     | The solver, and only when the checker says the position can be reached |
| Predict and cycle problems              | Nothing to find: the right picture and the number of repeats are computed from the sequence whenever they are needed |
| Pattern (checkerboard, ...)             | Goal = a remembered sequence applied to solved, verified by a pattern check; reference = that sequence or the solver's way to the same state, whichever is shorter |
| Full-state goal                         | The Kociemba two-phase solver in the `cubejs` package                  |
| Partial (masked) goal                   | `findShortestSolution`, with a depth cap; scrambles are chosen to fit  |

Algorithms usually written with whole-cube rotations (x, y, z) are rewritten as
face turns only, because the cube here never rotates.

### Reference solutions found by computer

`npm run find-references` prints the scrambles and solutions for the problems
whose references came from a search. In the first 10 problems those are
**White Cross** and **First Layer** (shortest possible for the masked goal) and
**The Full Solve** (`cubejs`, 22 moves, short but not guaranteed shortest).

White Cross and First Layer were first made on the top layer. When the colour
scheme was turned over they moved to the bottom, where white now is, by
relabelling their moves through the same whole-cube turn (U and D swap, R and L
swap, F and B stay, directions unchanged). `relabelMoves` in the engine does
this, and the script applies it, so no sequence was edited by hand.

`npm run decompose-problems` builds the Decompose problems from their recipes
(see "Building a partial-goal problem backwards") and prints, for each one, the
start, the reference and what every move of the reference gets done.

`npm run pattern-references` does the same for the patterns. It applies each
remembered sequence to a solved cube, runs the pattern's check, prints the
picture, and compares the sequence with the cubejs solver's way to the same
state.

`npm run tool-problems` covers the Build a tool problems. For each one it
builds the start from the written effect, prints it, and runs every remembered
sequence recorded in `scripts/tool-candidates.ts` against it. A sequence that
fails is not edited: the script lists the standard repairs that work (a turn of
the top before or after, or the mirror image) and what the sequence would solve
as it stands. For the problems with no remembered sequence it re-runs the
search for their parts (about 10 seconds, too slow for the test suite), builds
the commutators and compares with the cubejs solver. It exits with an error if
anything is not as recorded. A test re-checks everything in the record except
that one long search.

`npm run answer-problems` covers the problems that are answered (44 to 53). For
each predict problem it prints the four options with what each wrong one is and
the right picture. For each possible problem it prints the position, what the
owner expected next to what the checker says, the rule that is broken, and the
solver's solution if the position can be reached (the solver is not run on one
that cannot). For each cycle problem it prints the number of repeats computed
both ways next to the number usually quoted for that sequence. It exits with an
error if any of these disagree or if a problem file differs from its recipe.

`npm run hard-problems` covers the Hard batch (54 to 59), built from the
recipes in `scripts/hard-recipes.ts`: a seeded random cube with the cross and
one corner-and-edge pair held solved; a seeded uniformly random cube; a seeded
scramble of R and U turns only; the first seeded six-move scramble that cannot
be undone in fewer; the two cubes made from the sequence of problem 19; and the
five stage references of problem 59. For that last one the cross comes from
`findShortestSolution` and each later stage from the solver, which is asked for
the way from where the stage before ends to a seeded random cube that has the
next stage done (`solveBetween`); validation then plays the five in order and
checks each goal. The script also runs the one search here that is too slow for
the tests: every sequence of R and U turns up to 15 moves, which finds no
solution of problem 56 shorter than its 16-move reference.

`npm run mosaic-problem` covers problem 60. The picture is drawn in
`scripts/mosaic-recipe.ts` as six rows of six, around the four front centres,
which cannot move. For each cube the script prints the face it must show and
how its reference was found: first our own search, counting only the front
face, up to the proof limit of 7 moves; and only if that finds nothing, the
solver over 20 seeded whole cubes that show the face, keeping the shortest. For
this picture the search finds a 6-move way for every cube, so every reference
is proven shortest and the solver is not used. The script also prints what the
solver would have given (20 or 21 moves a cube), for comparison.

## Review mode

`/gallery?review=1` exists in development only (`npm run dev`); it is not part of
a production build. Each card additionally shows the start picture, the
scramble, the written effect the start was built from (if it has one) and the
parts of a commutator, the reference solution, whether optimality is proven, the
result of the validator for that problem, its provenance, and a **Replay reference**
button that plays the reference on a 3D cube from the start. At the top of the
page a **Solver check** loads the solver in this browser, solves a cube, and
reports how long that took and whether the page froze meanwhile.

For a problem with several cubes or stages, the card shows each start, each
reference by cube or by stage, and a replay that shows every cube, or ticks off
each stage, or (for cubes turned one by one) follows the picture and the cube
being turned.

For a problem that is answered, the review card shows the answer and where it
comes from: the four options with what each wrong one is (the sequence played
backwards, its mirror image, and so on); the checker's verdict with the rule
that is broken; or the number of repeats computed both ways, with the
explanation. The ordinary gallery never shows an answer.

`/samples`, also development only, shows the dev-only samples the same way and
lets each be tried. Answers given there are stored like any others, under the
samples' own ids.

## How the set was built, and adding more

The 60 problems were added in Stage 2, one step at a time with a review between
steps. The steps, the rules they followed and a progress log, with every
correction that was made on the way, are in `docs/stage-2-plan.md`; so are the
notes for a later large mosaic ("Phase 5"). To add a batch of problems:

1. Add the batch's problem files and list them in `src/problems/index.ts`.
2. Run `npm run validate`. Every problem must pass.
3. Record in each problem's provenance whether a sequence was written from
   memory (and how it was then verified) or produced by the solver, the search
   or a seeded script, and flag any that are uncertain.
4. Review the batch at `/gallery?review=1`, filtered by its tag. If a goal
   picture looks wrong, fix that problem and validate again before going on.
5. Only then start the next batch.

Update the counts under "The problems: data model and kinds" and the test that
pins them.

## What is stored, and replacing localStorage with a backend

Everything the app keeps goes through five interfaces in `src/storage/`, all
async. `localStorageStore.ts` implements them and is the only file that touches
localStorage (a test enforces this).

| Interface        | Holds                                                                  |
| ---------------- | ---------------------------------------------------------------------- |
| `ProgressStore`  | Per problem: solved, fewest moves, fastest time                        |
| `AttemptStore`   | One record per attempt (below), and which reference solutions were shown |
| `AlgorithmStore` | The algorithms saved from the Algorithm panel                          |
| `AnswerStore`    | For problems that are answered: each answer given, and per problem whether it is solved and how many wrong answers came first |
| `MixStore`       | For Mix, per difficulty: solves, fewest moves, best time and the last ten puzzles. Kept apart from problem progress, which Mix never touches (a test checks) |

An **attempt** begins with its first move and ends when the goal is reached
(`solved: true`) or when it is reset or the page is left (`solved: false`). It is
stored in the shape a backend could accept as a submission: problem id, puzzle,
start time, every move in notation with its time in milliseconds since the first
move, solved, move count and total time. In a problem with stages each move also
carries the stage it was made in, and where each cube has its own moves, the
cube it was made on. `solutionViewed` is true if the
reference solution had been shown (by the last hint or by View solution, in
this visit or an earlier one) before the attempt ended, so such attempts can be
treated as assisted. The most recent 200 attempts are kept.

An **answer** is stored as given: problem id, puzzle, kind, what was answered
(an option number, "possible" or "impossible", or a count), whether it was
right, and when. A problem's progress stops changing once it has been answered
correctly. The most recent 500 answers are kept; progress is kept separately.

To move to a backend, write a class that implements the five interfaces against
your API and change the one line in `src/storage/index.ts` that picks the store.

## Adding other puzzles

Every problem declares its `puzzle`, and the list filter reads the choices from
`PUZZLES` in `src/problems/types.ts`. Adding `'2x2'` there makes it appear in
the filter, but the engine and the 3D view are 3x3 only, so problems for other
puzzles need engine and rendering work first.
# CubicsCode
