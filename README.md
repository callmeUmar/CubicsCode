# CubeCode

A LeetCode-style practice site for the Rubik's cube and its smaller and bigger
relatives. Pick a problem, look at the goal picture, and turn a virtual cube
until it matches. Some problems ask for an answer instead of a solve, and Mix
makes fresh practice puzzles.

There are six puzzles, the cubes from 2x2 to 7x7, and 83 problems: 60 on the
3x3 and a starter set of four or five on each of the others (see "The problems:
data model and kinds"). There is no login and no backend; progress is saved in
the browser.

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev        # start the site at http://localhost:5173
npm test           # run all tests once (about half a minute)
npm run test:slow  # the exhaustive checks kept out of npm test (a little over a minute)
npm run validate   # check every problem (see "How solutions are verified")
npm run build      # rebuild the problem index, type-check, and build into dist/
```

Other scripts:

- `npm run test:watch`, `npm run typecheck`, `npm run preview` (serve the built
  site).
- About the puzzles: `npm run orbits` (the pieces of each cube),
  `npm run counts` (how many positions each cube has, counted two ways) and
  `npm run solver-report` (every solver measured). See "The puzzles: one model".
- About the build: `npm run problem-index` (see "The problem index, and what the
  first page loads") and `npm run bundle-report` (what is in the build, file by
  file).
- About the problems: `npm run find-references`, `npm run pattern-references`,
  `npm run decompose-problems`, `npm run tool-problems`,
  `npm run answer-problems`, `npm run hard-problems`, `npm run mosaic-problem`
  and `npm run starter-problems` (see
  [Reference solutions](#reference-solutions-found-by-computer)).
- Hand mode (a prototype, development builds only): `npm run hands:eval`
  replays hand data saved on `/lab/hands` through the layer-turn detector (see
  [Hand mode: replaying recorded hands](#hand-mode-replaying-recorded-hands)).

Pages: `/` is the problem list, `/problems/<id>` is one problem, `/gallery`
shows every problem's picture at once, and `/mix` makes practice puzzles on the
spot (`/mix?puzzle=4x4` for a puzzle other than the 3x3). With `npm run dev`
only, `/gallery?review=1` adds everything needed to check a problem (see "Review
mode"), `/samples` has a small example of each kind of problem other than the
usual one, and `/sandbox` lets any puzzle be turned, scrambled and solved by
hand.

## How to play

This section describes the 3x3, where most of the problems are. "The other
cubes" below says what is different on the rest.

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

### The other cubes

The 2x2 and the 4x4 to 7x7 are played on the same kind of page, with these
differences:

- **Drag a piece to turn the layer it is in.** Which layer turns follows the
  direction of the drag, and the layer comes to rest on the nearest quarter
  turn. Any single layer can be turned this way, inner ones included. Dragging
  the background still only looks around.
- **Buttons** turn the six faces, as on the 3x3. A problem whose rules name
  other blocks of layers gets buttons for those too.
- **A box for typing turns** takes any turn of the puzzle in notation, several
  at a time: `Rw U' 2F2`. The notation is described under "Notation, puzzle by
  puzzle".
- **The keyboard** works as on the 3x3, for the six faces.
- **Turning the whole cube** can be typed (`x`, `y`, `z`) and never counts as a
  move.
- **Solved means every face is one colour, however the cube is held.** A goal
  picture other than the solved cube is also met by the same picture turned
  over as a whole, unless the problem says the cube must end up held as shown.
- **After a solve**, **Your moves** lists the turns you made, the same with
  cancelling turns removed, and can replay them on the puzzle. There is no Copy
  or Save: the Saved algorithms list exists on the 3x3 only.
- **No move target** is shown for a problem whose reference solution is only
  proof that the start can be solved, such as a full solve of a big cube.
  Nobody knows the fewest moves for such a position, the page says so, and the
  button reads **View a solution**.

### How moves are counted

This is the one definition used everywhere on the 3x3: by the counter on the
page, by the move limit, by "best known" and by the difficulty rule. The other
cubes count the same way, with a wider meaning of "one turn"; see the end of
this section.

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

`countMoves` in the engine (`src/engine`) is the definition in code.

**On the other cubes** one move is one block of neighbouring layers turned
together, by any amount (the block turn metric). A face (`R`), a wide turn
(`Rw`, `3Rw`), a single inner layer (`2R`) and a block of inner layers
(`2-3Rw`) each count 1. A run of turns of the same block counts 1 in total, as
above. Turning the whole cube counts 0, and it ends a run, because after it the
same layers hold different pieces. On a 2x2, and on a 3x3 turned by its faces
only, this gives the same number as the half-turn metric. `countMoves` in
`src/core/metric.ts` is this definition in code.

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

Possible and Cycle problems exist on the other cubes too; Predict problems are
on the 3x3 only so far. On another cube, the explanation of an impossible
position is followed by the rule of the puzzle that the position breaks, as the
checker worked it out.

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

`/mix` makes a practice puzzle each time you press **Mix**. Pick the puzzle at
the top of the page (the 3x3 to begin with) and one of three difficulties:

- **Easy**: a cube 2 or 3 moves from solved. **Medium**: 4 or 5 moves. The page
  tells you the number ("Solvable in 4 moves, and not in fewer"), and it is
  true: the puzzle is kept only if a search finds that no shorter way exists.
- **Hard**: a cube in a completely random position, every reachable position
  being equally likely. Its scramble is shown as text, so the same cube can be
  set up on a real one. The first Hard puzzle takes a second or so, because the
  solver is fetched and started only then.

That is the 3x3. What the three difficulties mean on the other cubes
(`src/mix/puzzleMixPlan.ts`):

| Puzzle        | Easy   | Medium | Hard                                                                 |
| ------------- | ------ | ------ | -------------------------------------------------------------------- |
| 2x2           | 2 or 3 | 4 or 5 | A random position that needs at least 4 moves; its scramble is shown |
| 4x4           | 2 or 3 | 4 or 5 | A random position; no scramble is shown                              |
| 5x5, 6x6, 7x7 | 2 or 3 | 4      | 60, 80 and 100 random moves; the scramble is shown                   |

- Easy and Medium are proven every time, on the 2x2 by its exact solver and on
  the others by trying every shorter sequence. How long that proof takes is
  what limits Medium to 4 moves on the three biggest cubes.
- Hard follows what the WCA does for each event (Regulations, Article 4b3,
  quoted in `puzzleMixPlan.ts`): a random position for the 2x2 and the 4x4,
  random moves for the 5x5 to 7x7. The Regulations do not say how many random
  moves; 60, 80 and 100 are the lengths the cubing.js scrambler was measured to
  give.
- The 4x4's random position has no scramble to show, because the shortest
  sequence we can produce for it is about 160 moves long.
- These puzzles are made in a Web Worker, so the page never freezes while one
  is being made.

Mix is not ranked. It never changes your progress on the problems, and its
puzzles are not saved. The page keeps a few personal figures per puzzle and
difficulty: how many you have solved, your fewest moves, your best time, and
your last ten puzzles. **Give up and show a solution** plays a solution on the
cube; a solve made after that is listed as not solved. On the 3x3 the Algorithm
panel works as on a problem, without Save.

What "a solution" is depends on what is known, and the page says which it is:
the shortest way (Easy, Medium, and Hard on the 2x2), the scramble played
backwards (Hard on the 5x5 to 7x7), or a solution found by the puzzle's solver
(Hard on the 3x3 and the 4x4). The 4x4's is long; the page says that it is
nowhere near the shortest and how it was found (see "Solvers and their
labels").

## Hand mode (experimental)

Turn the cube with your hands, in front of a webcam. It is a prototype, off by
default: the published site does not have it. The plan, the decisions and what
was measured are in `docs/hand-mode-plan.md`.

<!-- Demo GIF: save it as docs/media/hand-mode-demo.gif, then replace the line below with
     ![Turning the cube with two hands in front of a webcam](docs/media/hand-mode-demo.gif) -->
*Demo GIF: to come.*

**What works now**, on a 3x3 on its own page (`/lab/hands`):

- Your left hand holds the cube: while it grips, the whole cube follows your
  wrist; open it and the cube stays where it is.
- Your right hand turns the right layer: curl three fingers as if on the cube
  and roll your wrist for R, R' or R2. The layer turns with your wrist, and
  lights up when the move lands. A roll too slow to count says "Twist a little
  quicker".
- Swap hands for left-handers, adjustable sensitivity, a 15-second calibration,
  undo, and the buttons and keyboard as always.
- So far it has been tuned and tested on one person's hands only.

**What's next**: U and U' from a flick of the index finger, then a whole
algorithm (the Sune) on a real problem page, then tests with more people. The
other layers have no gesture yet.

**How it works**: [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker)'s
hand tracker, with its model, runs in your browser, in a Web Worker so that the
cube keeps moving smoothly. It gives 21 points for each hand, and plain rules
in `src/handmode/` turn those into grips, the cube's rotation and layer turns.
Every move goes through the same code as a button or a key.

**Privacy**: no video leaves your browser. No camera image is stored or sent
anywhere, and the tracker and its model are files of this app, not fetched from
another site. The camera starts only when you press "Turn on camera".

**Run it locally**: development builds always have it.

```bash
npm install
npm run dev        # then open http://localhost:5173/lab/hands
```

Any other build has it only when made with the flag `VITE_HANDMODE=1`:

```bash
VITE_HANDMODE=1 npm run build
npm run preview    # then open http://localhost:4173/lab/hands
```

Browsers allow the camera only on `localhost` or over HTTPS.

### Hand mode: replaying recorded hands

The lab page can save hand data as a file: only the 21 tracked points of each
hand as numbers, never an image, and only when you press Save. There are two
kinds of file:

- a guided session ("Record your hands"): `hands-session-N-….json`, with every
  clip labelled with what was asked (R, R', R2, or a minute of grip
  adjusting, moving the hand, resting or flicks);
- the last 30 seconds ("Save the last … s of hand data"): `hands-….json`.

These files are personal and large (a session is about 25 MB), so git ignores
them. To see what the detector makes of them:

```bash
npm run hands:eval -- hands-session-1-….json hands-session-2-….json
npm run hands:eval -- --recorded hands-session-1-….json   # with the settings it was recorded with
npm run hands:eval -- --clips hands-session-1-….json      # every clip's moves too
```

Each file is replayed through the same steps as the lab page (smoothing, each
hand's grip, the roll of the layer hand), with the detector's defaults as they
are now, or with `--recorded`, the settings it had while it was recorded. For a
session it prints, for each label:

- **hits**: clips in which the asked move was made;
- **missed**: clips with no move at all;
- **wrong way**: clips with only other moves (an R' for an R, say);
- **false moves**: every move nobody asked for, in a layer-turn clip beyond the
  asked one, or in a minute of "not a twist";
- **"quicker"**: rolls too slow to count, where the page says "Twist a little
  quicker".

A clip runs from its "Get ready" to its end. A gap of more than half a second
in the frames (a pause, a clip done again) starts the detector afresh, as
turning the camera off and on would. A 30-second file prints its moves, and
whether they are the ones it expects if it lists them; a wrong one makes the
command exit with an error. The scoring is in `src/handmode/evaluate.ts`.

## Project layout

```
src/
  core/        The puzzle model every puzzle shares: pieces, moves, pictures, notation,
               move counting, what can be reached, solvers, and the puzzle suite of tests.
               Pure TypeScript, no React or three.js. See "The puzzles: one model".
  puzzles/     The puzzle registry (one entry per puzzle: rating, metric, notation, solver
               label) and what the app loads to show and turn a puzzle.
  solvers/     Solving a puzzle by its id: in a Web Worker for the app, directly for tests
               and scripts.
  engine/      The 3x3 as 54 stickers, as the 3x3 track uses it. Pure TypeScript.
  cube3x3/     Code that only makes sense for the 3x3 cube: the cube as pieces, the rules
               a real cube obeys, random states, the pattern checks, the solver bridge.
  problems/    The problem format, the problems (data/, listed per puzzle in tracks/), the
               generated problem index, loading, and the checks that validate problems.
  mix/         Practice puzzles made at run time: the one place where anything is random.
  storage/     Progress, attempts and saved algorithms, behind interfaces.
  session/     One attempt at a problem: recorded moves, undo, timer, solved check.
  render/      The three.js 3D views, drag-to-turn, and the still pictures of the gallery.
  router/      The site's own small router: which page the address shows, and links.
  components/  React components.
  pages/       The problem list, the problem pages, the gallery and Mix.
  review/      Review mode for the gallery. Development builds only.
  dev/         A small example of each kind of problem other than the usual one, used by the
               tests and shown at /samples, and the sandbox. Development builds only.
scripts/       Dev-only helpers. Nothing here ships to the browser.
```

The layers are kept apart. `core` imports nothing outside itself. `engine` uses
only the part of `core` that describes layers and sticker places, and `cube3x3`
uses only `engine`. `problems` uses those and the puzzle registry. `solvers`
and the generators in `mix` use the core, the 3x3 solver bridge and each other
(the solver worker also makes Mix puzzles). The UI (`session`, `storage`,
`render`, `router`, `components`, `pages`) uses everything, and nothing below it
imports React. Two files below the UI belong to it by nature: `puzzles/cubeKit.ts`
reads the colours and sizes a cube is drawn with from `render`, and
`mix/PuzzleMixView.tsx` is the Mix page of the cubes other than the 3x3.

There are two paths through the code, on purpose. The 3x3 track is played on
the code it was built with (`engine`, `cube3x3`, its own session and 3D view),
so that its 60 problems behave exactly as they did. Every other puzzle is played
on the shared core. The two meet in one place: the 3x3 engine no longer has move
tables of its own, it takes them from the core's description of a 3x3.

## The puzzles: one model

Every puzzle on the site is the same model with a different description. This
section covers the model, the notation and the move count of each puzzle, the
solvers and what each is called, the tests every puzzle must pass, and how to
add a puzzle.

| Puzzle | Rating | Problems | Moves are counted by | Solver       |
| ------ | ------ | -------- | -------------------- | ------------ |
| 2x2    | Easy   | 5        | block turn           | optimal      |
| 3x3    | Medium | 60       | half turn            | near-optimal |
| 4x4    | Medium | 5        | block turn           | reference    |
| 5x5    | Medium | 5        | block turn           | reference    |
| 6x6    | Medium | 4        | block turn           | reference    |
| 7x7    | Medium | 4        | block turn           | reference    |

Apart from the number of problems, this table is the puzzle registry,
`src/puzzles/registry.ts`, and the site reads it from there. Each puzzle is a
**track**: its own list of problems. A puzzle's **rating** says how hard the
puzzle itself is, and every problem on it carries that rating. A problem's own
Easy, Medium or Hard is its **level** among the problems of the same puzzle.

### The model

A piece is a solid object, and all that ever happens to it is that it is turned
along with a layer. So everything there is to know about a piece is one thing:
the rotation that carries it from its home to where it is now. That rotation is
the piece's **pose**. It says both where the piece is and which way round it is.

- A **state** is one pose per piece.
- A **move** is a block of neighbouring layers of one axis, turned together by
  some number of steps. To apply it, look at each piece: if it is in the
  turning layers, follow its pose by the turn's rotation; otherwise leave it.
  A block of every layer of an axis is a turn of the whole puzzle.
- The **picture** of a state is the colour showing at every sticker place. Two
  states can have the same picture: the four centre pieces of one colour on a
  4x4 face look alike, and a face centre of a 3x3 turned in its place looks no
  different. The model tracks these differences anyway.

`src/core/model.ts` and `src/core/frame.ts` are the whole of it, and neither
knows what a cube is. A puzzle is handed to them as a description
(`PuzzleGeometry` in `src/core/geometry.ts`): where each piece sits and what
colours it carries, the directions the puzzle is cut along with the positions
of the cuts and the angle of one step, the sticker places in the order pictures
use, and which pieces to hold still when the puzzle is studied. A cube is
described by one number, its size (`src/core/shapes/cube.ts`); its pieces,
layers and moves are all worked out from that.

`npm run orbits` prints what the model makes of each cube. Pieces that can
change places with each other form an orbit:

| Puzzle | Pieces | Stickers | Kinds of piece (orbits) |
| ------ | ------ | -------- | ----------------------- |
| 2x2    | 8      | 24       | 1                       |
| 3x3    | 26     | 54       | 3                       |
| 4x4    | 56     | 96       | 3                       |
| 5x5    | 98     | 150      | 6                       |
| 6x6    | 152    | 216      | 7                       |
| 7x7    | 218    | 294      | 11                      |

The main functions, exported from `src/core` (the solvers and the search from
`src/core/solvers`):

| Function                                    | What it does                                                       |
| ------------------------------------------- | ------------------------------------------------------------------ |
| `cubePuzzle(size)`                          | The cube of that size, built once and reused                       |
| `solvedState(puzzle)`                       | Every piece at home                                                |
| `applyMove`, `applyMoves`                   | Apply moves, returning a new state                                 |
| `invertMove`, `invertMoves`                 | The move or sequence that undoes another                           |
| `rotateWhole(puzzle, state, rotation)`      | Turn the whole puzzle in space                                     |
| `picture(puzzle, state)`                    | The colours showing, in sticker order                              |
| `isSolved(puzzle, state)`                   | The solved rule (below)                                            |
| `pictureGoalTest(puzzle, goal, mask, held)` | A test for "does this state show the goal picture where it counts" |
| `sequenceOrder(puzzle, moves)`              | How many repeats of a sequence bring every piece back              |
| `countMoves`, `simplifyMoves`               | The block turn metric (below)                                      |
| `cubeNotation(size)`                        | Parse and format moves (below)                                     |
| `buildToolkit(puzzle)`                      | What the puzzle can reach, and random positions (below)            |
| `findShortestSolution(puzzle, start, isGoal, options)` | The shortest way to a goal, by trying every sequence    |
| `createCubeSolver(size, options)`           | The cube's solver, with its label (below)                          |

**Solved, and goals.** A puzzle is solved when its picture is the solved
picture after some turn of the whole puzzle in space. For a cube that is "every
face is one colour". How the puzzle is held never matters, and pieces that look
alike may stand in for each other. A problem's goal is a picture with a mask
that says which sticker places count; a state meets it if it shows that picture
held some way round, or, for a problem that says `held: 'asShown'`, only the
way round in the picture. The same test judges a solve on the page and proves
"shortest possible" in validation, so the two cannot disagree.

**What can be reached.** `src/core/group/toolkit.ts` works out, from a puzzle's
own moves and nothing typed in, which positions turning can reach. For each kind
of piece it records two numbers that every move changes in a fixed way: whether
the pieces have been shuffled by an even or an odd number of swaps, and how far
they are turned in their places, added up. A position whose numbers no sequence
of moves can produce is unreachable, and `brokenInvariants` names which of the
numbers is wrong; that is what an "impossible" problem's answer is checked
against. The toolkit does not assume that these numbers are the whole story:
`npm run counts` counts the positions they allow, counts the positions really
reachable by an independent method (Schreier-Sims), and reports whether the two
agree. They do for all six cubes. The same toolkit draws random positions,
every reachable one being equally likely.

### Notation, puzzle by puzzle

Moves are written as the WCA Regulations write them (Article 12a, version of
April 1, 2026, quoted at the top of `src/core/notation/cube.ts`):

| Written       | Means                                                                    | On               |
| ------------- | ------------------------------------------------------------------------ | ---------------- |
| `R`           | The right face, a quarter turn clockwise as seen looking at that face. Likewise `U D L F B` | every cube |
| `R'`, `R2`    | Counter-clockwise; a half turn                                           | every cube       |
| `Rw`          | A wide turn: the right face and the layer behind it, as one              | 3x3 and up       |
| `3Rw`         | The right face and the two layers behind it. The number is how many layers move; it must leave at least one still | 4x4 and up |
| `x`, `y`, `z` | The whole cube turned, the way `R`, `U` and `F` turn. Never a move       | every cube       |

The Regulations have no way to write one inner layer by itself, which is what
dragging an inner layer does. For that there is one extension, the spelling the
cubing.js library uses:

| Written | Means                                             | On         |
| ------- | ------------------------------------------------- | ---------- |
| `2R`    | The second layer in from the right, alone         | 3x3 and up |
| `2-3Rw` | Layers 2 to 3 counted in from the right, together | 4x4 and up |

- **The 3x3 track** takes face turns only: `U D L R F B` with `'` and `2`. Its
  60 problems were written that way and stay that way.
- **The 2x2** has faces only: a wide turn would be the whole cube.
- Several spellings can mean the same move (`2Rw` and `Rw`; on a 4x4, `3R` and
  `2L'`). All are accepted when typed. What the site writes is always one
  spelling: a block that touches a face is named from that face, an inner layer
  from the face it is nearer to (from R, U or F when it is exactly in the
  middle), and a turn of every layer as a rotation.

### Metrics

| Metric     | One move is                                                     | Used by         |
| ---------- | --------------------------------------------------------------- | --------------- |
| half turn  | One face, by any amount                                         | the 3x3 track   |
| block turn | One block of neighbouring layers turned together, by any amount | the other cubes |

In both, a run of turns of the same face or block counts 1, and turning the
whole puzzle counts 0. "How moves are counted" above has the details. On a
puzzle turned by its faces only the two metrics give the same number.

### Solvers and their labels

No solver is called optimal without proof. Each has one of four labels:
**optimal** (proven shortest), **near-optimal** (short, not proven shortest),
**best known**, and **reference** (correct, with no attempt to be short). What
the site says about an answer follows from the label: only the 2x2's is ever
called the shortest, and a reference solver's is said to be nowhere near it.

| Puzzle | Label        | How it solves                                                                            | A random position takes |
| ------ | ------------ | ---------------------------------------------------------------------------------------- | ----------------------- |
| 2x2    | optimal      | Exact: every shorter sequence is ruled out before a solution is accepted                 | 6 to 10 moves           |
| 3x3    | near-optimal | Kociemba's two-phase method, from the `cubejs` package                                   | 20 to 22                |
| 4x4    | reference    | Corners by the exact 2x2 solver, then every other piece three at a time                  | 148 to 175              |
| 5x5    | reference    | Corners and middle edges by the 3x3 solver, then every other piece three at a time       | 227 to 265              |
| 6x6    | reference    | As the 4x4                                                                               | 400 to 475              |
| 7x7    | reference    | As the 5x5                                                                               | 544 to 610              |

The last column is what `npm run solver-report` measured on 20 random positions
of each cube; it also prints the times.

- **The 2x2 solver is exact, and that is checked in full.** `npm run test:slow`
  lists every one of the 3,674,160 positions of a 2x2 with its distance from
  solved and compares the solver's answer with the list. No position needs more
  than 11 moves.
- **The big-cube solvers use no remembered algorithm.** The sequences that move
  three pieces round a loop are found by search when the solver is first used
  (`src/core/solvers/threeCycles.ts`).
- **Every solver checks its own answer** by applying it before handing it back,
  and refuses a position that turning cannot reach.
- **Shortest by search.** `findShortestSolution` tries every sequence, shortest
  first, so what it returns is proven shortest. It is practical only for a few
  moves; how many, on each cube, is recorded with the timings behind it in
  `CUBE_SEARCH_DEPTH` (`src/core/puzzles/cubes.ts`). For a goal that does not
  depend on how the cube is held, the longest solution it can prove shortest is
  11 moves on the 2x2, 7 on the 3x3, 5 on the 4x4 and 5x5, and 4 on the 6x6 and
  7x7.

In the app the solvers run in a Web Worker (`src/solvers/solver.worker.ts`), so
the page stays responsive, and they are fetched only when first needed.

### The puzzle suite

Every puzzle on the model must pass the same tests, which are written once and
run for each puzzle (`src/core/testing/`):

- **Moves, notation and pictures** (`puzzleSuite.ts`, 13 tests a puzzle): each
  move repeated as often as its angle says comes back to the identical state
  and no sooner; a sequence followed by its inverse comes back; notation
  survives being written and read; the picture worked out from the pieces
  agrees with shuffling the stickers directly; turning the whole puzzle keeps
  it solved.
- **Random positions** (`randomStateSuite.ts`, 10 tests a puzzle): the numbers
  that decide reachability allow exactly as many positions as the moves reach;
  random positions are reachable, repeatable from a seed, and spread over every
  class; the reachability checker agrees with the exact count on positions made
  by turning and on puzzles put back together at random.
- **The solver** (`solverSuite.ts`, 4 tests a puzzle): it has one of the four
  labels, solves random positions (checked by applying its answers), needs no
  moves for a solved puzzle, and refuses an unreachable one.

For the 3x3 there is also an independent implementation to compare against:
the `cubejs` package. A Stage 2 test (`src/cube3x3/crossCheck.test.ts`) checks
that the 3x3 engine, whose move tables come from the core, turns the cube
exactly as cubejs does, on all 18 face turns and on 300 random sequences.

One thing the suite does not have for the cubes other than the 3x3 is an
independent implementation to compare against. Their moves are checked two
ways inside this code (through the pieces, and by shuffling stickers directly),
and their position counts against Schreier-Sims, but no outside library is
installed to check them.

### Add a puzzle

**Another cube size** should need no new model code, because a cube is
described by its size, though no size beyond 7 has been run through the suites.
Add the size to `CUBE_SIZES` (`src/core/puzzles/cubeFrames.ts`) and `CUBE_IDS`
(`src/puzzles/kits.ts`), measure and record its search depth in
`CUBE_SEARCH_DEPTH`, give it an entry in the registry and a Mix plan, and run
the three suites on it. Puzzle ids are read as one digit for the size in two
places (`src/puzzles/kits.ts`, `src/problems/resolvePuzzle.ts`), so sizes of 10
and above need those changed first.

**A puzzle of another shape** is the same model with a new description. As the
code stands, it needs:

1. **A shape** in `src/core/shapes/`: a function that returns the puzzle's
   `PuzzleGeometry`. The model checks a description as it builds from it (a
   piece on a cut, two pieces sharing a home, stickers that do not add up, a
   turn that never comes back round all throw).
2. **A notation** in `src/core/notation/`, implementing `Notation` (parse,
   format one move, format a sequence), with the WCA's definition quoted from
   the Regulations where the WCA has one.
3. **The puzzle suite**, called from a test file with the puzzle and its
   notation, and `npm run orbits` and `npm run counts` extended to print it.
   The counts must agree before anything is built on the puzzle.
4. **A solver with an honest label**, added to `src/solvers/service.ts`, which
   is the one place that knows which solver each puzzle has.
5. **A registry entry** in `src/puzzles/registry.ts` (rating, metric, notation
   in a sentence, kinds of problem, solver label) and a kit in `src/puzzles/`
   (the puzzle, its notation and how it is drawn).
6. **Drawing.** The 3D view (`src/render/PuzzleScene.ts`) takes its layers and
   drag-to-turn from the puzzle's own axes, but it draws every piece as a small
   cube with square stickers, and the flat pictures (`CubeNet`) are a cube's
   net. A puzzle of another shape needs its own piece shapes and its own flat
   picture.
7. **Problems.** A track file in `src/problems/tracks/` with its loader in
   `src/problems/load.ts`, and a Mix plan in `src/mix/puzzleMixPlan.ts`.

Every puzzle so far is a cube, and steps 4 to 7 have places that say so
outright: the solver service, the kit loader, reading a problem
(`puzzleContext` in `src/problems/resolvePuzzle.ts`), the proof limits in the
validator, and Mix all take the cube's size from its id. Those are the places to
open up when the first puzzle of another shape is added.

## The 3x3 track's own code

### The engine

This is the 3x3 as its 60 problems use it. A cube state is an array of 54
stickers, 9 per face, in the face order U R F D L B. `src/engine/layout.ts` has
a diagram of which index is where. The move tables are not written out here:
they are the sticker shuffles the shared core works out for a 3x3
(`src/engine/core3x3.ts`). The main functions, all exported from `src/engine`:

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
at start. The one page that uses it is Mix, for the Hard puzzles of the 3x3.
The 5x5 and 7x7 solvers start with a 3x3 solve too (see "Solvers and their
labels"); they run in the solver worker, which asks the page for that part. So
far only the sandbox, the scripts and validation ask those two for a solution.

## The problems: data model and kinds

A problem is plain data: one file under `src/problems/data/`, listed in its
puzzle's track file in `src/problems/tracks/`. The types are in
`src/problems/types.ts`.

**Every problem has** an `id` (lowercase, used in the URL, never changed), a
`number` (its place in the list, never reused), a `title` (no two problems on
the site share one), a `puzzle` (one of the six in the registry), a `kind`, a
`difficulty` (Easy, Medium or Hard: its level among the problems of its puzzle)
with an optional `difficultyNote`, one or more `tags` from a closed set, a
`description`, three `hints`, and `provenance`.

**The six kinds:**

| Kind       | What you do                                          | Its own fields                                                       |
| ---------- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| `match`    | Turn the cube until it matches the goal picture      | `start`, `goal`, `mask?`, `referenceSolution`, `bestKnownMoves`, `provenOptimal?`, `constraints?`, and the optional checks `scrambleShown`, `pattern`, `alreadySolved`, `effect`, `commutator`. On the other cubes also `held?` and `target?` |
| `predict`  | Pick the picture a sequence makes, out of four       | `start`, `sequence`, `options` (four sequences). No answer is stored |
| `possible` | Say whether turning could reach a position           | `position`, `answer`, `explanation`, `referenceSolution?`. On the other cubes also `breaks` |
| `cycle`    | Say how many repeats of a sequence bring the cube back | `sequence`. No answer is stored                                    |
| `multi`    | Solve several cubes, turned together or one by one   | `cubes` (each: `start`, `goal`, `mask?`, `viewFace?`, `provenOptimal?`), `moveMode`, `referenceSolutions`, `constraints?` |
| `chain`    | Take one cube through several goals in order         | `start`, `stages` (each: `title`, `goal`, `mask?`), `referenceSolutions`, `constraints?` |

`match`, `possible` and `cycle` exist on every puzzle. `predict`, `multi` and
`chain` are on the 3x3 only so far, and so are the checks `pattern`, `effect`
and `commutator`.

A **start** is moves applied to a solved cube, or the stickers written out (54
on a 3x3, 96 on a 4x4, and so on). A **goal** is the solved cube, what some
moves make, or the stickers written out. A **mask** says which goal stickers
count. **Constraints** limit what may be turned and the number of moves. All of
these are described under "Add a new problem".

**The set as it stands**, 83 problems in six tracks:

| Puzzle | Rating | Problems | Numbers  | match | possible | cycle | Other kinds                 |
| ------ | ------ | -------- | -------- | ----- | -------- | ----- | --------------------------- |
| 2x2    | Easy   | 5        | 61 to 65 | 3     | 1        | 1     |                             |
| 3x3    | Medium | 60       | 1 to 60  | 47    | 3        | 3     | predict 4, multi 2, chain 1 |
| 4x4    | Medium | 5        | 66 to 70 | 3     | 1        | 1     |                             |
| 5x5    | Medium | 5        | 71 to 75 | 3     | 2        | 0     |                             |
| 6x6    | Medium | 4        | 76 to 79 | 3     | 1        | 0     |                             |
| 7x7    | Medium | 4        | 80 to 83 | 3     | 1        | 0     |                             |

The 3x3 track by kind, tag and level:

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

Two problems carry two tags (16 and 60), so the tags add up to 62. Tests pin
these counts, and the number of problems on each of the other tracks.

Each of the other tracks is a starter set built to one plan: a three-move
warm-up, a short solve that is proven shortest, one or two problems to answer
(how often a sequence must be repeated, or whether a position can be reached),
and one full solve.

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
     puzzle: '3x3',               // the track it is on; see "A problem on another cube" below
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

2. Import it in the puzzle's track file, here `src/problems/tracks/3x3.ts`, and
   add it to the list there.

3. Run `npm run problem-index`. It rewrites the generated index that the
   problem list reads (see "The problem index, and what the first page loads").
   `npm run build` does this too, and a test fails while the index is stale.

4. Run `npm run validate` and fix anything it reports.

5. Open `/gallery?review=1` (see "Review mode") and look at the goal picture, the
   start picture and the checks. The goal should be something a person wants to
   make, and for a partial goal the grey stickers should make it obvious what is
   not required.

No other code needs to change.

**A problem on another cube** is the same data with that cube's sizes and
notation. Its file goes in `src/problems/data/<puzzle>/` and is listed in
`src/problems/tracks/<puzzle>.ts`. Problem 66, shortened:

```ts
import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '4x4-wide-and-inner-layers',
  number: 66,
  title: 'Wide and Inner Layers',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description: '...',
  start: { kind: 'scramble', moves: "Rw U2 2F'" },   // the 4x4's notation
  goal: { kind: 'solved' },
  referenceSolution: "2F U2 Rw'",
  bestKnownMoves: 3,            // counted in the block turn metric
  provenOptimal: true,          // validation proves it, up to this cube's limit
  // held: 'asShown',           // only the way round in the goal picture counts
  // target: 'none',            // the reference is only proof that the start can be solved
  provenance: { /* start, goal, reference */ },
  hints: { /* nudge, firstSteps, explanation */ },
};

export default problem;
```

What is different from a 3x3 problem:

- Moves are written in the puzzle's notation and counted in its metric. A
  reference may not turn the whole puzzle (`x`, `y`, `z`) or the same block
  twice in a row.
- A state written out has as many stickers as the puzzle has (96 on a 4x4), in
  the same order: the faces U R F D L B, each row by row.
- `held`. By default the goal is met however the cube is held. `'asShown'`
  asks for the way round in the picture.
- `target: 'none'` says the reference is nothing to aim for: it is the start's
  own scramble played backwards, or the long answer of a reference solver. The
  problem then shows no move target and is never called "best known".
  Validation refuses it wherever the reference could be compared with the
  shortest solution.
- `provenOptimal` is checked by the puzzle's exact solver where it has one (the
  2x2), and otherwise by the search, up to the limit recorded for that cube.
- A `possible` problem whose answer is "impossible" names the rule of the
  puzzle that the position breaks, in `breaks`, in the checker's own words.
  Validation works the rule out from the position, and if the field is missing
  or says something else, prints the words to use.
- A `cycle` problem must have one answer however it is judged. Validation
  refuses a sequence after which the puzzle looks solved before every piece is
  back in its own place.
- `constraints.allowedMoves` is read as names of blocks of layers (`R`, `Rw`,
  `2L`) by the validator and the page, but the field is still typed as the six
  faces, so only face names can be written without a cast today.
- A mask is one true or false per sticker. The mask helpers (`piecesMask` and
  the rest) are for the 3x3 only.
- The kinds predict, multi and chain, and the checks `pattern`, `effect` and
  `commutator`, are for the 3x3 only so far. Validation says so.

The starter problems of these tracks (61 to 83) were built from the recipes in
`scripts/starter-recipes.ts`; `npm run starter-problems` rebuilds each one and
compares it with its file, and a test does the same.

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
first seed, counting from 1, that gives what is wanted" (the starter problems
of the other cubes count from the problem's own number). Mix is the one place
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

## Rating and difficulty

A problem shows two things. Its **rating** is its puzzle's, from the registry
(the 2x2 is Easy, the others Medium), and nothing is stored per problem. Its
**difficulty** is its level among the problems of the same puzzle, and that is
what the rule below is about. The rule is the same on every puzzle.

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
- the puzzle is one of the six in the registry, the kind exists and is one its
  track can have, the difficulty is Easy, Medium or Hard, and there is at least
  one tag, each from the closed set of skill tags;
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

The rules above are the 3x3 track's, asked of the 3x3 engine. **On the other
cubes** the same questions are asked of the shared core
(`src/problems/validatePuzzle.ts`), with these differences.

**match, on another cube**

- the start, goal and reference are read in the puzzle's notation, and the mask
  counts at least one sticker;
- the reference takes the start to the goal as the page would judge it: the
  goal picture on the stickers that count, pieces that look alike standing in
  for each other, and the cube held any way round unless the problem says "as
  shown";
- the reference never turns the whole puzzle, and never turns the same block of
  layers twice in a row;
- `bestKnownMoves` equals the length of the reference in the puzzle's metric;
- `allowedMoves` names blocks of layers this puzzle has;
- "shortest possible" is proven with that same judge: by the puzzle's exact
  solver where it has one and the goal is the solved cube with every move
  allowed (the 2x2), and otherwise by trying every shorter sequence, up to the
  limit recorded for the cube. A reference that can be checked must be the
  shortest and say so; a longer one may not claim it;
- `target` is `'none'` or left out. A problem with no target cannot claim
  `provenOptimal`, and is refused if its reference is one that can be checked:
  hiding the target is only for references that cannot be compared with the
  shortest solution;
- `pattern`, `effect` and `commutator` are refused: they are for the 3x3 only.

**possible, on another cube**

- the position is the puzzle put together from its real pieces, and is not
  solved;
- the answer is what the checker says;
- a possible position has a reference that solves it, with no turn of the whole
  puzzle and no block turned twice in a row, and names no broken rule;
- an impossible position has no reference, and `breaks` names the rule it
  breaks in exactly the words the checker gives for that position.

**cycle, on another cube**

- the sequence has at least one move, never turns the whole puzzle or the same
  block twice in a row, and does change the puzzle;
- no answer is stored;
- the puzzle looks solved again exactly when every piece is back in its own
  place, and not sooner. A sequence for which the two differ has no single
  answer and is refused.

**The set as a whole**

- ids are unique, and so are numbers;
- no two problems are the same puzzle: two match problems with the same start,
  goal and mask; two predict problems asking for the same picture from the same
  start; two possible problems showing the same position; two cycle problems
  whose sequences do the same to the cube; two multi problems with the same
  cubes and move mode; two chain problems with the same start and stages;
- no two problems on the site have the same title, whatever their puzzles;
  capitals and spacing do not make two titles different.

It ends with a summary table of every problem: number, id, puzzle, rating,
kind, level, tags, moves (marked "no target" where the problem has none),
whether optimality is proven, constraints, and for the answered kinds the answer
that is computed (which option, possible or impossible with the rule that is
broken, or how many repeats). Below the table it lists every pattern goal with
the check it passed, or "visual check only", and then the dev-only samples. The
whole run takes about five seconds.

**How many repeats, computed two ways.** `orderByRepeating` in the engine does
the sequence over and over and counts. `cycleStructure` and `orderFromCycles`
in `src/cube3x3/cycles.ts` never repeat anything: they read off which pieces
trade places in loops, note for each loop whether its pieces come back twisted
or flipped (then it takes three or two trips round), and take the least common
multiple. The two share no code, and tests require them to agree on 500 seeded
sequences and 40 random cubes. The answer shown to the user comes from the
first; the explanation shown after a right answer comes from the second.

On the other cubes the number is also found two ways. `sequenceOrder` in
`src/core/goals.ts` reads off the loops the sequence sends the pieces round and
takes the least common multiple of their lengths; that is when every piece is
back. Separately the sequence is really repeated on a solved puzzle until the
solved rule says it is solved. Validation requires the two to be equal.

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

On the other cubes the rule is the same and the limit is the cube's own. Each
extra move multiplies the work by about the number of moves the puzzle has, and
a 7x7 has 189 where a 2x2 has 9, so the search reaches less far on a big cube.
When the goal does not depend on how the cube is held, solutions of up to 5
moves can be proven shortest on the 4x4 and 5x5, and up to 4 on the 6x6 and 7x7
(`CUBE_SEARCH_DEPTH`; a goal that must be held as shown has more moves to try,
and one move less on the 5x5). A full solve of the 2x2 has no such limit,
because its solver is exact. The proof always uses the test the page judges a solve
with, so a cube that is solved but held another way round, or one that only
looks solved because look-alike pieces have changed places, counts in the proof
exactly as it counts on the page. A third state exists between "Optimal" and
"Best known": a problem with `target: 'none'` shows no number at all.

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

On the other cubes:

| Kind of problem                         | Source                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------- |
| Warm-up (61, 66, 71, 76, 80)            | Three moves chosen by hand, taken back last one first; proven shortest |
| Short solve (62, 67, 72, 77, 81)        | The first seeded scramble that cannot be undone in fewer moves; proven shortest |
| Full solve of the 2x2 (65)              | The exact solver: 8 moves, proven shortest                             |
| Full solve of the 4x4 (70)              | The reference solver: 175 moves, shown with no move target             |
| Full solves of the 5x5, 6x6, 7x7 (75, 79, 83) | The scramble of 60, 80 or 100 random moves played backwards, shown with no move target |
| Possible position (64, 74, 78)          | The puzzle's solver, and only when the checker says the position can be reached |
| Possible position (69)                  | A remembered sequence, checked against a position built from stickers and never from the sequence |
| Impossible position (73, 82)            | No solution; the rule that is broken is computed                       |
| Cycle (63, 68)                          | Nothing to find: the number of repeats is computed                     |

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

`npm run starter-problems` covers the starter sets of the other cubes (61 to
83), built from the recipes in `scripts/starter-recipes.ts`. It rebuilds every
start, position and reference from its recipe, prints them, and exits with an
error if any differs from what the problem file holds. Where a recipe had to
choose a seed, the rule is "the first seed, counting from the problem's number,
that gives what is wanted". The proofs that are too slow for the ordinary tests
(each "proven shortest" claim checked again with every move of the puzzle, not
only the moves the validator needs) are in `npm run test:slow`.

## The problem index, and what the first page loads

The first page is the problem list, and it should open as quickly with 83
problems on six puzzles as it did with 60 on one. So it does not load the
problems. It loads a small index of them, and everything else when it is wanted.

- **The index** is `src/problems/problemIndex.ts`. It is generated from the
  problem files by `npm run problem-index`, and by every `npm run build`, and is
  never edited by hand. It has one short row per problem, about 50 bytes, with
  what the list, its filters and its search need: number, id, title, puzzle,
  kind, level, tags and the move target. A test fails when the file is not
  exactly what the problem files give; `npm run problem-index -- --check` does
  the same without writing. Pages read it through `src/problems/catalog.ts`.
- **A problem's full data** (start, goal, hints, reference, provenance) is
  fetched when it is first wanted, one file per track (`src/problems/load.ts`),
  and then kept. One file per track and not per problem, by measurement: per
  problem, the first load was 5.5 kB larger, and the gallery made 60 requests
  where it now makes one. Which track a problem is on comes from the index and
  never from how its id is written.
- **The gallery** is not part of the first load. Its still pictures and the
  code that draws them are over 30 kB that the problem list does not need, so
  they are fetched once the list is on screen and the browser is idle. Opening
  the gallery is then as quick as before.
- **A puzzle's code** (the model with its pieces, the notation, the 3D view) is
  fetched when that puzzle is first opened, and **a solver** when one is first
  asked for. three.js, about 570 kB, is fetched with the first page that shows a
  3D cube. It is a file of its own (set in `vite.config.ts`), so a browser keeps
  it when only the site's own code changes.
- `src/problems/index.ts` still gives every problem in one list, to the
  validator, the scripts and the tests. No page imports it, and a test
  (`src/firstLoad.test.ts`) follows the imports of the first page to make sure
  that problem data, three.js and the solvers cannot be reached from it.

The first page loads 245 kB of JavaScript (77 kB gzipped) in two files, of
which React is 219 kB and the problem index 4 kB. `npm run bundle-report` prints
this, source file by source file. The budget for the stage is the figure after
the index was introduced, 312.54 kB, plus at most 15 kB.

**The router** is the site's own (`src/router/`): about 3 kB, where react-router
added 38 kB to the first page. It has only what the site uses (`BrowserRouter`,
`Routes` and `Route`, `Link`, `NavLink`, `useParams`, `useSearchParams`), and it
keeps react-router's rules: every change of page is a React transition, so a page
still being fetched leaves the current one on screen; a link to the page already
shown does not add a history entry; only a plain left click is taken over; a
navigation link is active at its own path and below. Its path rules are tested
in `src/router/paths.test.ts`, and were checked once against react-router itself.

While a problem's data is on its way, its page shows the title and "Loading the
problem…". If a fetch fails, the page says so and offers to reload, because a
browser does not fetch a failed script a second time for the same page. The
same goes for a page whose own code does not arrive: the header stays, the page
says it could not be shown and offers to reload, and the other pages still work
(`PageBoundary` in `src/App.tsx`).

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

For a problem on another cube, the card shows the start, the reference or the
computed answer (for an impossible position, the rule the checker finds
broken), the validator's result and the provenance. The gallery has a filter by
puzzle next to the filter by tag.

`/samples`, also development only, shows the dev-only samples the same way and
lets each be tried. Answers given there are stored like any others, under the
samples' own ids. Two of the samples are on other cubes and show what no
problem of those tracks uses yet: a goal that must be reached held as shown,
and a goal with a mask.

`/sandbox`, development only as well, is a page for trying any puzzle by hand:
`/sandbox?puzzle=7x7`. Every layer can be turned by a button or by dragging,
moves can be typed, and the puzzle can be scrambled to a random position and
solved by its solver, which is shown with its label and the time it took. The
page can also measure frame times while the puzzle moves, which is how the
speed of the 3D view is checked.

## How the set was built, and adding more

The 60 problems of the 3x3 were added in Stage 2, one step at a time with a
review between steps. The steps, the rules they followed and a progress log,
with every correction that was made on the way, are in `docs/stage-2-plan.md`;
so are the notes for a later large mosaic ("Phase 5"). The other five cubes,
the shared model under them and their starter problems were added in Stage 3,
the same way; its plan and log are in `docs/stage-3-plan.md`, and the design
that was chosen, with the alternatives, in `docs/stage-3-architecture.md`. To
add a batch of problems:

1. Add the batch's problem files, list them in their puzzle's track file, and
   run `npm run problem-index`.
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
| `MixStore`       | For Mix, per puzzle and difficulty: solves, fewest moves, best time and the last ten puzzles. Kept apart from problem progress, which Mix never touches (a test checks) |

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

See "Add a puzzle" under "The puzzles: one model". Every problem declares its
`puzzle`, and the problem list, the gallery and Mix take their choice of
puzzles from the registry in `src/puzzles/registry.ts`.
