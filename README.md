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
npm run build      # type-check and build into dist/
```

Other scripts: `npm run test:watch`, `npm run typecheck`, `npm run preview`
(serve the built site) and `npm run find-references` (see
[Reference solutions](#reference-solutions-found-by-computer)).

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
  problems/    The problem format, the 10 problems, and the test that checks them.
  storage/     Saved progress, behind an interface.
  session/     One attempt at a problem: moves, undo, timer, solved check.
  render/      The three.js 3D cube.
  components/  React components.
  pages/       The problem list and the problem page.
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
     optimalMoves: 4,             // must equal the length of referenceSolution
     hints: {
       nudge: 'Hint 1: a nudge in words.',
       firstSteps: 'Hint 2: the first few moves.',
       explanation: 'Hint 3: shown next to the full reference solution.',
     },
   };

   export default problem;
   ```

2. Import it in `src/problems/index.ts` and add it to the `PROBLEMS` list.

3. Run `npm test`. The test in `src/problems/__tests__/problems.test.ts` loads
   every problem and fails if the reference solution does not take the start to
   the goal, or if `optimalMoves` is not the reference's length.

No other code needs to change. New tags appear in the tag filter on their own.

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

### Reference solutions found by computer

Three problems have reference solutions that came from a search, produced by
`npm run find-references`:

- **White Cross** and **First Layer**: the shortest possible solution for the
  masked goal.
- **The Full Solve**: the Kociemba two-phase solver from the `cubejs` package.
  It is short (22 moves) but not guaranteed to be the shortest.

Because of that last case, the UI labels the `optimalMoves` number "Reference",
not "Optimal".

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
