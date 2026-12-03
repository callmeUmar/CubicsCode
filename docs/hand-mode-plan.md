# Hand mode: plan and progress

A prototype that answers one question: can a person solve a real CubeCode
problem by miming a Rubik's cube in front of their webcam, reliably enough that
it feels good? It lives on the branch `hand-mode`, in `src/handmode/`, behind a
build flag. If the answer is no, the branch is deleted and nothing reaches main.

Contents: 1. The brief (the owner's, kept as written). 2. Decisions.
3. Where the code is. 4. Progress log.

## 1. The brief

Received 2026-12-01. Kept as written; the owner's answers to the M0 plan follow it.

> # Feature: Hand Mode prototype (camera-controlled cube), one problem
>
> You are working on CubeCode. Read CLAUDE.md, the README and
> docs/stage-2-plan.md before starting. This is a PROTOTYPE to answer one
> question: can a person solve a real CubeCode problem by miming a Rubik's cube
> in front of their webcam, reliably enough that it feels good? If yes, we invest
> in it. If no, we stop. Build the smallest thing that answers that honestly.
>
> Work in milestones. After EACH milestone: run tests, write a short report
> (done, deviations, checks, what needs my eye), update docs/hand-mode-plan.md,
> then STOP and wait for my approval. Do not start the next milestone on your own.
>
> ## 1. Product goal
>
> The user opens Problem 6 (The Sune), turns on "Hand mode (beta)", allows the
> camera, and holds an imaginary cube in front of the webcam:
> - Rotating both hands together rotates the VIEW of the cube, like turning a
>   real cube in your hands. As today, rotating the view never counts as a move.
> - Miming a layer turn with the right hand turns that layer: R, R', U, U'.
> - The judge, move counter, timer, Algorithm panel and result screen work
>   exactly as they do with the mouse.
>
> ## 2. Scope
>
> In scope:
> - Problem 6 (The Sune) only, plus a free-play sandbox page for testing.
> - 3x3 only. Move vocabulary: R, R', U, U' (enough for the Sune).
> - Desktop or laptop with a webcam, Chrome first.
>
> Out of scope (do not build):
> - Other problems, other puzzles, other moves, mobile.
> - Training a machine-learning model. Start rule-based (see section 5). Build
>   the data recorder so a model can be trained later, but do not train one.
> - Any backend. Nothing is uploaded.
> - Changes to the cube engine, problem data, validator or existing kinds.
>
> ## 3. Non-negotiable requirements
>
> Privacy:
> - All video processing runs in the browser. No frame, image or video is ever
>   stored or sent anywhere. Say so in one plain sentence next to the camera button.
> - The camera turns on only after the user clicks, and turns off when they
>   leave hand mode or the page.
>
> Reliability over speed:
> - A false move is worse than a missed move, because one wrong turn ruins the
>   solve. Tune every threshold for precision first.
> - Every detected move shows briefly on screen (its notation plus a highlight on
>   the turned layer), so the user always knows what the system did.
> - Undo works by keyboard (Backspace) and an on-screen button. A hand gesture
>   for undo is optional and only if it does not cause false triggers.
>
> Always a fallback:
> - Mouse and keyboard keep working while hand mode is on.
> - If the camera is denied, missing or too slow, show a clear message and keep
>   the normal mode working.
>
> Isolation:
> - Hand mode is behind a feature flag and lives in its own folder (e.g.
>   src/handmode/). Its code and model files are lazy-loaded, so the first page
>   load does not grow for users who never turn it on.
> - Hand mode only produces engine moves ("R", "U'") through the same entry
>   point the mouse controls use. The engine never knows where a move came from.
> - All 588 existing tests keep passing; npm run validate and npm run build stay green.
>
> ## 4. Technical direction
>
> - Hand tracking: Google MediaPipe Hand Landmarker via @mediapipe/tasks-vision
>   (21 landmarks per hand, x/y/z), running in the browser. Check its license and
>   bundle size and report them. Serve the model file from the app (public/),
>   not from a third-party URL at runtime, if the license allows.
> - Smoothing: a One Euro filter on landmarks before any logic, with unit tests.
> - Pipeline: camera -> landmarks -> smoothing -> features -> (a) view rotation,
>   (b) move detector -> engine move. Each stage is a pure, testable function
>   except the camera and tracker.
> - Note: I built a similar hand-tracking and sign-recognition pipeline before
>   (SignFlow, HackPrinceton). I may point you to that code. If I do, read it and
>   propose what to reuse before writing new code.
>
> ## 5. Interaction design (prototype version; tune with real data)
>
> Clutch: the system only listens while the user is "holding" the cube: both
> hands visible, palms roughly facing each other, a reasonable distance apart.
> Releasing the hold freezes the cube so the user can rest their arms. Show the
> state clearly: "Holding" / "Not holding".
>
> View rotation:
> - Build a cube frame from both palms (palm normal from wrist, index knuckle
>   and pinky knuckle; the axis between the two palms).
> - RELATIVE mode: when the hold starts, store the hand frame; apply only the
>   change since then to the view. Do not rely on absolute depth.
> - No rotation is applied while a layer turn is being detected, so a turn does
>   not also spin the view.
>
> Moves (rule-based, thresholds in one config file):
> - R / R': right wrist rolls toward or away from the user past a threshold
>   (start around 60 degrees) within a short window, then the hand returns.
>   One roll = one quarter turn.
> - U / U': in real cubing U is the right index finger pushing the top layer to
>   the left, and U' the left index finger pushing it to the right. Detect a
>   quick horizontal index-fingertip flick near the top of the cube.
> - After a move: a cooldown (start around 300 ms) and a "return to neutral"
>   requirement, so the hand coming back is never counted as a second move.
> - Moves are VIEW-RELATIVE: R means "the face currently pointing right". Convert
>   to the engine's face using the current view orientation before applying it,
>   and record moves in engine notation. Unit-test this mapping for all 24 view
>   orientations.
>
> ## 6. Milestones (stop after each)
>
> M0 Spike (no UI polish): a /lab/hands page with the webcam, landmarks drawn on
> both hands, the clutch state, and an FPS counter. Report: FPS on this machine,
> model load time, bundle impact, license, and any risk you see.
> Acceptance: at least 24 FPS with two hands on a normal laptop, or a written
> explanation of what limits it.
>
> M1 View follows the hands: the cube in the sandbox rotates with the hold, in
> relative mode with smoothing.
> Acceptance: rotating hands 90 degrees rotates the view about 90 degrees with
> no visible jitter at rest; releasing the hold freezes it.
>
> M2 R and R': rule-based detection, move toast, layer highlight, cooldown,
> undo, and a debug panel (live features, detector state, thresholds editable at
> runtime, last 20 detections with their values).
> Acceptance: in my own test of 40 deliberate turns, at most 1 false move and at
> least 34 correct detections.
>
> M3 U and U': same bar as M2 for U and U', and no confusion between U and R.
>
> M4 The Sune end to end: "Hand mode (beta)" toggle on Problem 6 only, a
> 60-second calibration and tutorial (show hands, hold, practice each move once),
> then solve the problem with hands. Judge, counter, timer, Algorithm panel and
> result screen unchanged.
> Acceptance: I can solve Problem 6 with hands only, three times in a row.
>
> M5 Measurement and test kit:
> - Local-only session log (no video): each detection with timestamp, move,
>   confidence/feature values, and whether it was undone. Exportable as JSON.
> - Opt-in landmark recorder for future model training: the app asks for a move,
>   the user mimes it, and the landmark sequence is saved locally with that
>   label. Clear consent text; data never leaves the browser unless the user
>   downloads it.
> - docs/hand-mode-test-plan.md: a 15-minute script for 5 testers (setup,
>   tutorial, Sune with hands, Sune with mouse, 5 questions), and how to compute
>   the metrics in section 7 from the exported logs.
>
> ## 7. Success metrics (decided with 5 testers after M5)
>
> - False move rate: at most 1 in 50 detected moves (undo within 2 s counts as false).
> - Missed move rate: at most 1 in 5 attempts.
> - Latency from gesture end to move shown: under 150 ms on average.
> - At least 4 of 5 testers finish the Sune with hands within 5 minutes.
> - At least 3 of 5 say they would use hand mode again.
>
> Kill criteria: if after one tuning round false moves stay above 1 in 20, or
> fewer than 3 of 5 testers can finish, we stop and keep the learnings. Write
> the result in docs/hand-mode-plan.md either way.
>
> ## 8. Testing
>
> - Unit tests for every pure stage: One Euro filter, palm-frame math, relative
>   rotation, view-relative move mapping (all 24 orientations), each detector.
> - Detector tests run on recorded landmark sequences stored as JSON fixtures
>   (positive cases for each move, plus negative cases: hand returning, resting,
>   waving, scratching your face). Add fixtures from my real recordings as soon
>   as M2 exists; until then, synthetic ones.
> - No test needs a camera.
>
> Start with M0 only. Before writing code, give me a short plan for M0 and the
> folder structure, and confirm you have read the existing move entry point.

The owner's answers to the M0 plan (2026-12-01), as written:

> Good plan. Answers:
>
> 1. Branch: agreed. Commit the stage-3 optimization first, then create the
>    hand-mode branch from there.
> 2. Dependency: confirmed, @mediapipe/tasks-vision pinned as proposed. Include
>    the `npm view @mediapipe/tasks-vision version license` output in the M0
>    report.
> 3. Large files: commit the model on the hand-mode branch; copy the
>    WebAssembly files at build time. If the prototype is dropped, the branch is
>    deleted and nothing reaches main.
> 4. SignFlow: [the code is at <path> — read it and propose what to reuse before
>    writing new code] / [not available, build M0 fresh].
> 5. Feature flag: agreed, dev builds or VITE_HANDMODE=1 only.
>
> Also noted: M1 will need a setView method on the 3x3 renderer. Flag it at M1
> with the smallest possible change and I'll approve it then.
>
> In the M0 report, give me a short checklist of what to test with my own
> hands and camera, and where to read each number on the page. Go ahead with M0.

The owner's answer to the M0 report (2026-12-02), as written (the results form
arrived with its blanks unfilled):

> M0 approved; commit it. All deviations accepted, keep the 20-byte version.
>
> For M1: start by moving tracking into a Web Worker and measure again with
> the 3D cube running. Then propose the smallest setView change to the 3x3
> renderer before making it. If the hold only works well in the angled pose,
> propose how to change the hold rule. Stop after the Web Worker measurement.

The owner's answer to the report on the worker (2026-12-02), as written:

> Real-camera results, with my own hands (no real cube yet):
> - Speed: camera 29.5/s, frames tracked 29.2/s, page 60/s, hand mode's work
>   0.1 ms, tracker on the graphics card, ready 0.26 s after the click.
> - Hand names are correct: my left hand reads "left".
> - The hold works: palms facing each other turns the bar to "Holding".
> - Over 10 seconds of holding still, the bar stayed green without flickering.
>
> The tracking question from M0 is answered: it works. Keep the current hold
> rule (palms facing each other); we can revisit the angled pose later.
>
> The worker step is approved; commit it. The setView change is approved as
> proposed, including the pixel-for-pixel screenshot check. Go ahead with the
> rest of M1: the cube follows my hands while I hold it.
>
> From now on, start every report with 3 sentences in plain language: what
> changed, what I can try right now, and what you need from me.

## 2. Decisions

- **Branch.** `hand-mode`, from `stage-3` after the optimization commit
  (acdc232).
- **The move entry point.** A 3x3 problem page gets `move`, `undo` and `double`
  from `useCubeSession` (`src/session/useCubeSession.ts`); `move({ face, turns })`
  dispatches the session reducer's `'move'` action, which the buttons
  (`MoveButtons`) and the keyboard (`useMoveKeys`) already use. Hand mode will
  call the same functions.
- **The renderer.** M1 needs one method on the 3x3 renderer (`CubeScene`) to set
  the view from outside; the owner will approve the smallest change at M1.
- **Dependency.** `@mediapipe/tasks-vision` 1.2.3, pinned exactly (the "latest"
  release, published 2026-11-11; daily release candidates exist and are not used).
- **SignFlow.** The answer arrived as the unfilled template, with no path, so M0
  was built fresh.
- **The model and the runtime are files of the app.** Both are imported with
  Vite's `?url`, so the bundler copies them into a build only when hand mode is
  in it. The model therefore sits in `src/handmode/assets/` instead of
  `public/`: everything in `public/` is copied into every build, which would put
  7.8 MB into builds without hand mode.
- **Flag.** `/lab/hands` exists in development builds, or in a build made with
  `VITE_HANDMODE=1`.
- **The tracker runs in a worker** (M1), its own thread, so that tracking never
  holds up the page. The page hands it one camera frame at a time as a
  `VideoFrame` (transferred, not copied; a copy as an `ImageBitmap` where a
  browser has no `VideoFrame`); camera frames that arrive while it is busy are
  skipped, not queued, so the hands that come back are always of a recent frame.
  The worker is a module worker (as the solver's is), so it loads the library's
  ES-module runtime loader (`vision_wasm_module_internal.js` and its `.wasm`);
  the library's other loader is for a page's main thread.
- **The hold rule** stays "palms facing each other" (the owner, after testing
  it, 2026-12-02); the angled pose may be revisited later.
- **Handedness.** The tracker is given the camera's own (unmirrored) picture;
  the library's documentation says it then names each hand as its owner would.
  The screen shows the picture mirrored, like a mirror, unless switched off.

## 3. Where the code is

```
src/handmode/
  config.ts          every setting and threshold (camera, tracker, clutch)
  types.ts           a tracked hand, a frame, the landmark numbers
  camera.ts          the webcam on and off; its errors in plain words
  tracker.ts         MediaPipe's Hand Landmarker: load, track one frame, timings
                     (used in the worker only)
  tracker.worker.ts  the tracker's own thread
  trackerProtocol.ts the messages between the page and the worker
  trackerClient.ts   the page's side: start the worker, hand over frames, get hands
  frames.ts          the tracker's result in our own terms (pure)
  palm.ts            which way a palm faces, where it is, the hand's size (pure)
  clutch.ts          holding or not, with hysteresis (pure)
  rate.ts            frames per second and durations (pure)
  drawHands.ts       landmarks, bones and palm arrows over the video
  LabHandsPage.tsx   /lab/hands
  handmode.css
  assets/            the model, its notice and the Apache 2.0 license text
  testing/           synthetic hands for tests
  *.test.ts          tests of the pure parts; none needs a camera
```

## 4. Progress log

### 2026-12-01 – M0: Spike (approved 2026-12-02)

Approved with all deviations accepted, keeping the version of `App.tsx` that
adds 20 bytes to the first page. The owner's results form (tracker load time,
frame rates, hand names, palm arrows, the two holds, dim light, blocked camera)
arrived with its blanks unfilled, so no real-camera numbers are recorded yet.


- `/lab/hands`: the webcam, the 21 landmarks of each hand with its side and
  score, an arrow out of each palm, "Holding" / "Not holding" with the reason,
  and live numbers (camera frame rate, frames tracked per second, tracking time
  per frame, where the tracker runs and how long it took to load, the three hold
  measures). The privacy sentence is next to the camera button. The camera turns
  on only on the click, and off on "Turn off camera" and on leaving the page
  (checked: its track ends both ways). A denied camera shows a plain message.
- The tracker (library, runtime and model) is fetched only when the camera is
  turned on.
- Measured on the hand-mode production build, Apple M2, headless Chrome with a
  fake camera (no real webcam here):
  - two real hands (a Wikimedia Commons photo, CC BY 4.0, fed as a 30 frames/s
    camera): both hands found in every sample; 25.9 frames tracked per second
    (median; lowest 22.4); 28.0 ms tracking time per frame on average, 43.9 ms
    at most;
  - no hands (Chrome's test pattern at 20 frames/s): every frame tracked, 17.6
    ms each;
  - the same two-hand frame tracked directly: 32 ms on the graphics card, 39 ms
    on the processor (which found only one of the two hands);
  - ready 0.6 s after the click, served from this machine. Over a network the
    first turn-on fetches about 10 MB from a server that compresses, 23 MB from
    one that does not (sizes below).
- What limits the frame rate: the tracking call itself, about 28-32 ms for two
  hands, run on the page's main thread for each camera frame. At 30 frames/s a
  frame lasts 33 ms, so a slow frame makes the next one wait. Real figures need
  the owner's own camera (checklist in the M0 report).
- Size: the first page of a normal build is 245.09 kB, 0.02 kB more than before
  (the bundler keeps a `null` for the page and two checks of it, as it does for
  the sandbox; nothing of hand mode). A hand-mode build: first page 245.39 kB;
  the lab page 12.3 kB; the tracker 153.9 kB (45 kB gzipped); the runtime
  14.67 MB (4.16 MB gzipped) and its loader 337 kB; the model 7.82 MB (5.85 MB
  gzipped).
- License: `npm view @mediapipe/tasks-vision version license` gives
  `version = '1.2.3'` and `license = 'Apache-2.0'` (the package ships no license
  file). The model: Google's model card says "LICENSED UNDER Apache License,
  Version 2.0"; notice and license text in `src/handmode/assets/`.
- Tests: 43 new (37 in `src/handmode`, 6 in `src/firstLoad.test.ts`, which now
  also checks that nothing of hand mode is in the first load). 16 deliberate
  breakages of the hand-mode logic were each caught (one only after a test for
  "the same hold further from the camera" was added).
- Checks: `npm test` 1,383 passed in 62 files; the 26 Stage 2 test files 588
  passed; `npm run test:slow` 60 passed; `npm run validate` exit 0, all 83;
  `npm run build` passes.

### 2026-12-02 – M1, first part: tracking in a Web Worker (approved 2026-12-02)

The owner asked for this part first, then a measurement with the cube running,
then a proposal (not a change) for the renderer's setView, and to stop there.
Approved, and the setView change approved as proposed. The owner's own camera
and hands (section 1): camera 29.5 frames/s, 29.2 tracked, page 60, hand mode's
work 0.1 ms, graphics card, ready 0.26 s after the click; hand names right; the
hold (palms facing each other) steady over 10 seconds. The hold rule stays as
it is.

- The tracker runs in a worker (`tracker.worker.ts`; the page's side is
  `trackerClient.ts`, the messages `trackerProtocol.ts`). `tracker.ts` is now
  for the worker only and loads the library's ES-module runtime.
- `/lab/hands` shows the cube beside the camera (solved; it does not follow the
  hands yet). "Keep the cube turning" turns a layer every 0.18 s, the time the
  renderer takes for one turn, so the cube is redrawn about every screen frame,
  as it will be when it follows the hands. New numbers: time from a camera
  frame to its hands, page frames per second, and hand mode's own work on the
  page per tracked frame.
- A camera frame that comes while the tracker is busy is handed over as soon as
  the tracker is free. The first version waited for the camera's next frame
  instead, and tracked 22-26 frames/s where the camera gave 30.
- Fixed a bug from M0: turning the camera off, or leaving the page, while the
  camera was still starting left it on. Checked on the M0 build (its track
  stayed live, also after moving to another page) and on the new one (ended).
- Measured on the hand-mode production build, Apple M2, headless Chrome, fake
  camera playing the two-hands photo at 30 frames/s; two rounds of four runs,
  15 one-second samples each, alternating, machine load average 3-7 (iCloud
  file sync was busy). "Main thread" is a throwaway copy of the same page with
  the tracker run on the page's main thread, as in M0:

  | Tracker | Cube | Frames tracked /s (lowest) | Tracking ms (longest) | Frame to hands ms | Page frames /s (lowest) | Hand mode's page work ms (longest) |
  | --- | --- | --- | --- | --- | --- | --- |
  | worker | still | 30.0 (27.4) | 27.2-27.5 (73.9) | 27.4-27.7 | 60 (60) | 0.1 (2.9) |
  | worker | turning | 29.8-29.9 (28.0) | 28.2-29.9 (72.6) | 28.5-30.1 | 60 (60) | 0.1 (1.8) |
  | main thread | still | 30.0-30.1 (29.0) | 26.5-27.6 (44.3) | same | 42-46 (31.6) | 26.9-27.7 (44.4) |
  | main thread | turning | 29.9-30.1 (22.4) | 27.6-28.5 (169.5) | same | 44-46 (33.2) | 27.7-28.7 (187.0) |

  With six processes keeping the processor busy (load average 8-10), the
  worker still tracked 30 frames/s with the page at 60; the main-thread version
  had a second at 16 frames/s, one frame of 197 ms, and the page fell to 38.
- Not explained: in the very first worker run (before the frame hand-over fix,
  load average 7.4), tracking nearly stopped (under 2 frames/s for the whole
  measurement, hands still shown from earlier frames) while the camera ran at
  21 frames/s. Not seen again in 14 worker runs (3 before the fix, 11 after),
  three of them under heavy load.
- Ready 0.59-0.72 s after the click, served from this machine.
- Size: the first page of a normal build is unchanged (245.09 kB). A hand-mode
  build: lab page 14.1 kB (was 12.3), the worker 154.6 kB, the page's side of it
  1.2 kB; the runtime is now the library's ES-module one, the same size.
- Tests: 13 new (11 for the page's side of the worker, with a stand-in worker;
  2 first-load checks). Checks: `npm test` 1,396 passed in 63 files (a first
  run while the machine was very busy had one Stage 2 test time out, problem
  59's search, 151 s against its 60 s; it passed alone in 22 s and in a full
  rerun); the 26 Stage 2 test files 588 passed; `npm run test:slow` 60 passed;
  `npm run validate` exit 0, all
  83; `npm run build` passes. The dev server runs the worker too.
- Proposed, not made: the setView change to the 3x3 renderer (in the report).
