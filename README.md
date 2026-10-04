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
  | `Backspace`                 | undo                         |

- The timer starts on your first move. Moves are counted in the half-turn
  metric: every face turn counts as one, including half turns. Undo takes a move
  back off the count.
- The cube is held white on top, green in front. The centre of each face carries
  its letter, and centres never move.

## Project layout

```
src/
  engine/      The cube itself. Pure TypeScript, no React or three.js.
  problems/    The problem format, the problems, and the checks that validate them.
  storage/     Saved progress, behind an interface.
  session/     One attempt at a problem: moves, undo, timer, solved check.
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

## Replacing localStorage with a backend

All progress goes through the `ProgressStore` interface in
`src/storage/ProgressStore.ts` (`getAll` and `recordSolve`, both async). Write a
class that implements it against your API and change the one line in
`src/storage/index.ts` that picks the store.

## Adding other cube sizes

The list filter reads its sizes from `CUBE_SIZES` in `src/problems/types.ts`.
Adding `'2x2'` there makes it appear in the filter, but the engine and the 3D
view are 3x3 only, so problems for other sizes need engine and rendering work
first.
# CubicsCode
