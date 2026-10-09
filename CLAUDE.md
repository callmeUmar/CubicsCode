# CubeCode – instructions for Claude

CubeCode is a LeetCode-style practice site for the Rubik's cube (Vite + React +
TypeScript, Vitest, three.js). See `README.md` for the layout and how to run it.

## Stage 2 is in progress

The full plan lives in **`docs/stage-2-plan.md`**: rules, definitions (move count,
provenance, layer convention, numbering), data model v2, the 15 steps, and a
progress log. **Read it before doing any Stage 2 work.** Its "Decisions after
Step 1" section changes several steps (colour scheme, cubejs at runtime, the
7-move proof limit, rebuilding three algorithm starts, the 3x3 folder, the "View
solution" button), its "Notes after Step 6" section adds instructions for Steps
8, 12 and 13 and for the solver tests, and its progress log says which step is
next.

Work happens one step per go-ahead from the owner. The rules below apply to every
step.

## Rules for every step (A1–A11)

**A1. One step at a time.** Do only the step the owner names. Don't start, scaffold
or "prepare" the next one, even if it looks small. If a step turns out much bigger
than described, or the plan looks wrong for this codebase, stop and tell the owner
instead of improvising.

**A2. No sequence from memory is trusted:** not yours, not the owner's, not any in
the plan. Sequences and numbers in the plan are problem definitions or claims to be
checked, not facts. A remembered sequence is a candidate. It becomes problem data
only once `npm run validate` proves it does what the problem says.

- Named algorithms: start from the standard sequence; validation must prove it
  against a start built independently of it (plan, Step 8).
- Patterns: the goal is a sequence applied to solved; the reference solution comes
  from the solver.
- Masked goals: references come from the existing search (`findShortestSolution`) or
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
NOT hand-translate slices or rotations into face turns. List every algorithm where
this applied.

**A5. Fixed starts.** Every problem start is hard-coded, or generated once by a seeded
script whose output is hard-coded (record script and seed in provenance). Nothing is
random at runtime except MIX.

**A6. Layers.** The engine (`src/engine`) has no React and imports nothing from
problem data or UI. Problem data is data plus calls to engine builders. The UI
imports both. 3x3-only code (cubie model, invariants, cubejs bridge) lives in a
clearly 3x3-specific module. Don't add new hard-coded 54s or 3s outside it. Every
problem declares `puzzle`.

**A7. Tests.** All existing tests keep passing. Edit an existing test only if the step
deliberately changes the behaviour it covers, and list each one in the report. Every
new engine function gets unit tests. Every new validator check gets a test with a
deliberately broken fixture that makes it fail with the expected message. If
`npm run validate` takes more than about 2 minutes, report it and propose a fix.
Never skip checks to save time.

**A8. Scope.** No new runtime dependencies without asking first. Nothing from Phases
3–5: no backend, accounts, leaderboards, streaks, discussion, daily challenge, other
puzzles, NxN refactor. No unrelated refactors or restyling.

**A9. Git.** Work on the branch `stage-2`. Don't commit until the owner approves the
step. Then commit it as one commit: "Stage 2 – Step N: <name>". Never push, never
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
8. Review: what to open in `/gallery?review=1` (or elsewhere) for this step.
9. Next: the name of the next step. Confirm you have not started it.

Also append a dated entry to the progress log in `docs/stage-2-plan.md`.

## Commands

```bash
npm run dev        # dev server; /gallery shows every goal picture
npm test           # all tests
npm run validate   # check every problem; exits 1 with problem id + reason on failure
npm run build      # type-check and production build
```
