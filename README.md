# CubeCode

A LeetCode-style practice site for the Rubik's cube. Pick a problem, look at the
goal picture, and turn a virtual 3x3 cube until it matches.

This first version has 10 problems, no login and no backend. Progress is saved
in the browser.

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
(serve the built site) and `npm run find-references` (see
[Reference solutions](#reference-solutions-found-by-computer)).

Pages: `/` is the problem list, `/problems/<id>` is one problem, and `/gallery`
shows every goal picture at once.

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
- **How moves are counted.** R, R' and R2 each count 1. Turning the same face
  several times in a row counts 1 in total, however many turns it is and even if
  they cancel out, because it is one visit to that face (R then R is one move,
  like R2). R U R counts 3.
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
- The cube is held white on top, green in front. The centre of each face carries
  its letter, and centres never move.

## Project layout

```
src/
  engine/      The cube itself. Pure TypeScript, no React or three.js.
  problems/    The problem format, the problems, and the checks that validate them.
  storage/     Progress, attempts and saved algorithms, behind interfaces.
  session/     One attempt at a problem: recorded moves, undo, timer, solved check.
  render/      The three.js 3D cube, and the still 3D pictures used in the gallery.
  components/  React components.
  pages/       The problem list, the problem page and the gallery.
scripts/       Dev-only helpers. Nothing here ships to the browser.
```

The three layers are kept apart: `engine` knows nothing about problems or the
UI, `problems` uses only `engine`, and the UI uses both.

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
| `countMoves(moves)`               | Move count as defined under "How to play"                |
| `simplify(moves)`                 | Merge and cancel turns: `"R L R'"` becomes `"L"`         |
| `findShortestSolution(start, goal, mask, maxDepth)` | Shortest solution up to a depth cap, or `null` |

A **mask** is 54 booleans: `true` for stickers that count, `false` for "don't
care". Helpers: `crossMask(face)`, `layerMask(face)` and `maskFromString(text)`.

## Add a new problem

1. Create a file in `src/problems/data/`, for example `11-my-problem.ts`:

   ```ts
   import type { Problem } from '../types';

   const problem: Problem = {
     id: 'my-problem',            // unique, lowercase, used in the URL
     number: 11,                  // position in the list
     title: 'My Problem',
     cubeSize: '3x3',
     difficulty: 'Medium',        // 'Easy' | 'Medium' | 'Hard'
     tags: ['Patterns'],
     description: 'One or two plain sentences.',
     start: "R U R' U'",          // moves applied to a solved cube ('' = solved)
     goal: { kind: 'solved' },    // see below
     referenceSolution: "U R U' R'",
     bestKnownMoves: 4,           // must equal the length of referenceSolution
     provenOptimal: true,         // only for 6 moves or fewer; validation checks it
     hints: {
       nudge: 'Hint 1: a nudge in words.',
       firstSteps: 'Hint 2: the first few moves.',
       explanation: 'Hint 3: shown next to the full reference solution.',
     },
   };

   export default problem;
   ```

2. Import it in `src/problems/index.ts` and add it to the `PROBLEMS` list.

3. Run `npm run validate` and fix anything it reports.

4. Open `/gallery` and look at the goal picture. It should be something a person
   wants to make, and for a partial goal the grey stickers should make it obvious
   what is not required.

No other code needs to change. New tags appear in the filters on their own.

Starts and scrambles must be fixed: write the moves out, or use
`randomScramble(length, seed)` with a hard-coded seed. Nothing is random at
runtime, so every user sees the same problem.

**The goal** can be written three ways:

- `{ kind: 'solved' }`: the solved cube.
- `{ kind: 'moves', moves: 'R2 L2 U2 D2 F2 B2' }`: the state those moves produce
  from a solved cube.
- `{ kind: 'state', stickers: '...' }`: 54 face letters in sticker order
  (spaces allowed), as in `09-superflip.ts`.

**For a partial goal**, add a `mask`. Stickers it excludes are drawn grey in
the goal picture and ignored when checking:

```ts
import { crossMask } from '../../engine';
// ...
goal: { kind: 'solved' },
mask: crossMask('U'),   // or layerMask('U'), or maskFromString('...')
```

## Difficulty rule

Difficulty follows the length of the reference solution (`bestKnownMoves`):

| Difficulty | Moves       |
| ---------- | ----------- |
| Easy       | up to 8     |
| Medium     | 9 to 14     |
| Hard       | 15 or more  |

A problem may depart from the rule, for example a short sequence that has to be
known in advance, or a goal that is mostly masked. In that case give the reason
in a `difficultyNote` in the problem file. Validation fails a problem whose
difficulty breaks the rule with no note.

## How solutions are verified

No move sequence is trusted because someone remembered it. `npm run validate`
(and `npm test`, which runs the same checks) goes through every problem and
fails, naming the problem id and the reason, unless:

- the reference solution takes the start to the goal under its mask;
- `bestKnownMoves` equals the length of the reference solution;
- the start does not already match the goal;
- ids and numbers are unique, and the title, difficulty, at least one tag, the
  description and all three hint tiers are present;
- the difficulty follows the rule above, or a `difficultyNote` explains why not.

**Best known and proven optimal.** `bestKnownMoves` is the shortest solution we
know, not a promise that nothing shorter exists. For reference solutions of 6
moves or fewer, validation runs an exhaustive search
(`findShortestSolution` in `src/engine/search.ts`) for anything shorter. If it
finds one, the problem fails and the shorter sequence is printed. If it finds
none, the problem must be marked `provenOptimal: true`, and the site then labels
the number "Optimal" instead of "Best known". Longer solutions cannot be checked
this way in reasonable time, so they may not claim it.

**Where reference solutions come from:**

| Kind of problem                         | Source                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------- |
| Named algorithm (Sune, T-perm, ...)     | The standard sequence; validation proves it does what is claimed       |
| Pattern (checkerboard, ...)             | Goal = a known sequence applied to solved; reference from the solver   |
| Full-state goal                         | The Kociemba two-phase solver in the `cubejs` package                  |
| Partial (masked) goal                   | `findShortestSolution`, with a depth cap; scrambles are chosen to fit  |

Algorithms usually written with whole-cube rotations (x, y, z) are rewritten as
face turns only, because the cube here never rotates.

### Reference solutions found by computer

`npm run find-references` prints the scrambles and solutions for the problems
whose references came from a search. In the first 10 problems those are
**White Cross** and **First Layer** (shortest possible for the masked goal) and
**The Full Solve** (`cubejs`, 22 moves, short but not guaranteed shortest).

## Adding problems in batches

The problem set grows one category at a time, with a review between batches:

1. Add the batch's problem files and list them in `src/problems/index.ts`.
2. Run `npm run validate`. Every problem must pass.
3. Note, for each sequence, whether it was written from memory (and then proven
   by validation) or produced by the solver or search, and flag any that are
   uncertain.
4. Review the batch at `/gallery`, filtered by its tag. If a goal picture looks
   wrong, fix that problem and validate again before going on.
5. Only then start the next batch.

Batch order: Warm-up, Patterns, Partial goals, Last layer, Single pieces, Full
solves.

## What is stored, and replacing localStorage with a backend

Everything the app keeps goes through three interfaces in `src/storage/`, all
async. `localStorageStore.ts` implements them and is the only file that touches
localStorage (a test enforces this).

| Interface        | Holds                                                                  |
| ---------------- | ---------------------------------------------------------------------- |
| `ProgressStore`  | Per problem: solved, fewest moves, fastest time                        |
| `AttemptStore`   | One record per attempt (below), and which reference solutions were shown |
| `AlgorithmStore` | The algorithms saved from the Algorithm panel                          |

An **attempt** begins with its first move and ends when the goal is reached
(`solved: true`) or when it is reset or the page is left (`solved: false`). It is
stored in the shape a backend could accept as a submission: problem id, puzzle,
start time, every move in notation with its time in milliseconds since the first
move, solved, move count and total time. Each move has room for a cube index and
a stage index, for later problem kinds. `solutionViewed` is true if the
reference solution had been shown (by the last hint or by View solution, in
this visit or an earlier one) before the attempt ended, so such attempts can be
treated as assisted. The most recent 200 attempts are kept.

To move to a backend, write a class that implements the three interfaces against
your API and change the one line in `src/storage/index.ts` that picks the store.

## Adding other cube sizes

The list filter reads its sizes from `CUBE_SIZES` in `src/problems/types.ts`.
Adding `'2x2'` there makes it appear in the filter, but the engine and the 3D
view are 3x3 only, so problems for other sizes need engine and rendering work
first.
# CubicsCode
