# Hand mode: plan and progress

A prototype that answers one question: can a person solve a real CubeCode
problem by miming a Rubik's cube in front of their webcam, reliably enough that
it feels good? It lives on the branch `hand-mode`, in `src/handmode/`, behind a
build flag. If the answer is no, the branch is deleted and nothing reaches main.

Contents: 1. The brief (the owner's, kept as written). 2. Decisions.
3. Where the code is. 4. Experiments (planned, not built). 5. Progress log.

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

The owner's answer to the M1 report (2026-12-02), as written:

> M1 approved: everything works on my camera. Commit it as "Hand mode – M1,
> part 2: The cube follows the hands".
>
> My checklist results (fill in or delete):
> - Steering wheel: right direction yes; turned ___°
> - Tip and turn: right direction yes; let go at about ___°
> - Still for 10 s: wobble ___° average / ___° at most; visible movement no
> - Let go and retake: no jump
> - After a mouse drag: still clockwise yes
> - Lag: noticeable ___
>
> Decisions:
> - Tipping proposal: yes, make it (gap measured against hand size at the
>   start of the hold).
> - package-lock.json: discard the unintended "dev": true change unless the
>   app needs it. Tell me which you did and why.
>
> ## Next step: M1.5, sensitivity (before M2)
>
> Goal: the cube should feel like a real cube in my hands. Add a sensitivity
> setting so users can choose between realism and comfort.
>
> 1. A "Sensitivity" slider on /lab/hands, from 1x to 10x.
>    - 1x = the current behaviour (about 1:1, the most realistic).
>    - 10x = a hand turn rotates the cube 10 times as far.
>    - Use a logarithmic scale so the low end (1x to 3x) has fine control.
>    - Remember the setting in localStorage (wrapped in try/catch).
> 2. Keep the cube steady at every setting: the dead zone and smoothing must
>    scale with sensitivity so hand shake is not amplified into visible
>    wobble. Report the trade-off you chose (steadiness vs lag).
> 3. Two options next to the slider, each with an on/off switch:
>    - Acceleration: slow hand movement stays close to 1:1 for precision,
>      fast movement is amplified up to the slider's value (like mouse
>      acceleration).
>    - Snap on release: when I let go, the cube eases to the nearest
>      straight orientation (face-aligned) in about 150 ms.
> 4. Sensitivity only changes how the VIEW rotates. It must never create a
>    move and must not change the hold rule.
> 5. Tests for the gain math, the scaled dead zone, acceleration and snapping.
> 6. Measure with the stand-in hands at 1x, 2x, 5x and 10x: wobble while
>    holding still, lag on a fast 90° turn, and how far a hand turn goes
>    before the hold lets go. Put the results in a table.
> 7. Give me a checklist for my camera to compare the settings, and suggest a
>    default based on the numbers.
>
> Stop after M1.5 with the report.
>
> ## Add to the plan (do not build yet): Experiment F, finger rotation
>
> Write this into docs/hand-mode-plan.md as an experiment scheduled after M3:
>
> Real cubers rotate the cube with their fingers, not by swinging both arms.
> The tracker already gives all fingertips, so the idea is:
> - If all fingertips of the holding hands move together like one rigid
>   object, the whole cube rotates by that rigid rotation (e.g. computed with
>   the Kabsch algorithm from the fingertip positions between frames).
> - If one or two fingers move on their own while the rest stay put, that is
>   a layer turn (e.g. the index finger flicking the top layer = U), not a
>   cube rotation.
> - Rules first; a trained model only if the rules are not reliable enough,
>   using the M5 recorder for labeled data.
> - Success test: compare fingertip rotation with the palm method on wobble,
>   lag and how natural it feels. Keep whichever wins, or combine them.
> Note the main risk: fingertips are noisier than palms (small, often
> hidden behind each other, small movements).

The owner's answer to the M1.5 report (2026-12-03), as written:

> M1.5 feels much better. Approved; commit it. Default: 2×, acceleration off,
> snap off.
>
> My finding from testing: fingertips are not tracked precisely, and the
> current hold does not match how people really turn a cube. In real life,
> people turn a cube hand over hand: one hand turns it, lets go, re-grips,
> then the other hand does the same. Today, letting go with one hand freezes
> the cube.
>
> ## Next step: M1.6, per-hand grip (before M2)
>
> Replace the single two-hand hold with a grip state for each hand.
>
> 1. Grip per hand: a hand is "gripping" when its fingers are curled as if
>    around a cube, and "open" when they are not. Use a coarse curl measure
>    (e.g. fingertip-to-palm distances relative to hand size), not precise
>    fingertip positions. Add a margin so the state does not flicker. Show
>    each hand's state and curl number on /lab/hands.
> 2. What the cube does:
>    - no hand gripping: the cube stays still
>    - one hand gripping: the cube turns with that hand (palm direction)
>    - both gripping and turning together: the cube turns with both
>    - both gripping, one still and the other twisting: this will be a layer
>      turn in M2. For now, do not rotate the cube in this case; just show
>      "layer turn?" on the lab page so I can see the case is recognized.
> 3. Handovers: when a hand grips again, it starts from its new position. The
>    cube must never jump, whatever order hands grip and release in.
> 4. Keep sensitivity, smoothing, the dead zone and snap working with one hand.
> 5. Tests with stand-in hands for: hand-over-hand rotation (left, right,
>    left...), both hands turning together, one still + one twisting, a false
>    release mid-turn, and gripping again at a different angle.
> 6. Measure with stand-in hands: wobble when one hand holds still, and how far
>    a full hand-over-hand sequence can turn the cube (it should be unlimited).
> 7. Give me a camera checklist, including a hand-over-hand test.
>
> Also update docs/hand-mode-plan.md: lower the priority of Experiment F
> (fingertip rotation), since fingertips track poorly and per-hand grip
> covers the same need. Keep it as a later idea.
>
> Stop after M1.6 with the report.

The owner's answer to the M1.6 report (2026-12-03), as written:

> M1.6 results: [hand over hand smooth yes/no; any jump yes/no; my natural
> grip curl ___, open ___, relaxed ___]. Turning with both hands together
> gets confused sometimes; that is not a big deal, leave it as is. Approved;
> commit it. Remove the unused two-hand hold code and its tests.
>
> ## Next: M2 as originally planned
>
> Build R and R' from motion, as in the spec: both hands gripping, one hand
> holds still and the other twists the layer. Rule-based, with the
> protections from the spec (a real twist past a threshold, return to
> neutral, cooldown, move toast, undo, view-relative moves tested for all 24
> orientations). Fix the false "Layer turn?" flashes during handovers: a
> layer turn must need a real twist before it counts.
> Target from the spec: in my test of 40 deliberate turns, at most 1 false
> move and at least 34 correct.
>
> ## Save these ideas in docs/hand-mode-plan.md (do not build them)
>
> Plan B, "pinch and twist": if M2 misses its target or feels inconvenient in
> my test, layer turns start from a deliberate hand pose instead: middle,
> ring and pinky folded; thumb and index extended, slightly bent (like
> pinching one layer). The pose arms the turn and freezes cube rotation; a
> wrist twist past a threshold picks the direction; releasing the pose ends
> it. It must be clearly different from the grip (curled claw).
>
> Hand roles idea: one hand rotates the cube, the other turns layers. In my
> testing this felt more convenient than turning with both hands together.
> Test it after M2.
>
> Decision rule: after my M2 camera test, we either keep M2 as built, or
> switch to Plan B and/or hand roles.
>
> Stop after M2 with the report and a camera checklist. Keep starting each
> report with the 3-sentence plain-language summary.

The owner's answer to the M2 report (2026-12-05), as written:

> M2 approved; commit it. We keep the motion approach.
>
> ## First: push the project to GitHub
>
> 1. Check whether this repo already has a GitHub remote. If not, create a
>    new PRIVATE repository on my GitHub account named "cubecode" (or tell me
>    if the name is taken) using the gh CLI. If I need to log in, tell me the
>    exact command to run.
> 2. Before pushing, check the whole history for anything that should not be
>    shared: .env files, keys or tokens, large files over 50 MB, and test
>    photos (the Wikimedia hand photo must not be in the repo). Make sure
>    .gitignore covers node_modules, build output and local scratch files.
>    Report what you found before pushing.
> 3. Push main, stage-3 and hand-mode. Do not merge hand-mode into main.
> 4. Report the repository URL and which branches are on GitHub.
>
> ## Then: M2.5, feel (before M3)
>
> Goal: turning a layer should feel like turning a real cube.
>
> 1. Live layer: while I twist, the layer turns along with my wrist (preview
>    only, not a move yet). Past the threshold, it finishes the quarter turn
>    by itself and lands as the move. If I stop or go back before the
>    threshold, it springs back and no move is made. The engine still only
>    receives the final move through the existing entry point.
> 2. Calibration: a 15-second setup on /lab/hands: open hand, grip, one R and
>    one R'. Set my grip and twist thresholds from it, store them in
>    localStorage (through the existing storage module), with a "Recalibrate"
>    button and the current defaults as fallback.
> 3. Faster turns in a row: shorten the ready time and cooldown as far as the
>    data allows without false moves, and report the new values. A twist of
>    about 180° counts as R2 (one move).
> 4. Feedback: build the layer highlight (show me the renderer change first,
>    like setView), a small "ready" indicator, and an optional soft click
>    sound when a move lands (off by default, with a switch).
> 5. Keep every M2 protection: no false moves from hand over hand, turning
>    together, resting or returning the hand.
> 6. Measure with stand-in hands: hits and false moves as in M2, time from the
>    twist to the move landing, and the fastest R R' R R' sequence that still
>    counts correctly.
> 7. Give me a camera checklist focused on feel, plus the 40-turn count.
>
> From now on, push each approved commit to GitHub.
>
> Stop after the push report, before starting M2.5, so I can check the
> repository. Keep starting each report with the 3-sentence plain-language
> summary.

The owner's answer to the report on M2.5, first part (2026-12-05), as
written:

> R/R' twisting does not work on my real camera, on any axis: both hands
> gripping, right hand twisting, no move. Rotation with one hand works well,
> so the wrist itself is tracked fine.
>
> Decision: hand roles, with this design (it replaces the pinch idea).
>
> 1. Commit M2.5 part 1 as it is, with a note in the plan that M2's two-hand
>    twist rule fails on my real camera. Push it.
> 2. Short diagnosis (don't spend long): replay my saved hand-data files
>    through the M2 detector and tell me in plain language which condition
>    blocked my twists, and whether it could affect the design below.
>
> ## Design
> - Left hand = rotator. While it grips, the whole cube follows its wrist
>   (palm orientation only, no fingers). Open hand = the cube stays.
> - Right hand = layer hand. It never rotates the whole cube.
>   - It is "on the cube" when the middle, ring and pinky fingers are curled
>     (grip measured from those three only, with a margin), so the thumb and
>     index stay free.
>   - Wrist roll past the threshold while on the cube: R (top of the hand
>     away from me) or R' (toward me); on to about 180° = R2.
>   - Index flick relative to the palm: pushing left = U, pulling back
>     right = U'. Detect it as a fast movement of the index fingertip
>     measured in the hand's own frame, so a wrist roll never counts as a
>     flick and a flick never counts as a roll.
> - Keep: view-relative moves (24 orientations), toast, undo, cooldown,
>   ready indicator, click sound, calibration (add the right hand's grip and
>   one flick each way), and a "Swap hands" switch for left-handed users.
> - Remove the two-hand twist rule from the layer-turn path.
>
> ## Build in three parts, stop after each for my camera test
> Part A: hand roles + R/R' from the right wrist. Show each hand's role and
> state on /lab/hands. Measure with stand-in hands AND my saved hand data.
> Camera checklist with a 40-turn count.
> Part B: U/U' from the index flick. Show the index motion relative to the
> palm on the page so I can see what the detector sees. Same targets. If
> flicks prove unreliable on my camera, propose a fallback for U.
> Part C: the renderer change you proposed (previewLayer, highlightLayer) is
> approved for this part: live layer during the wrist roll, highlight when a
> move lands, with the pixel-for-pixel check.
>
> Keep starting each report with the 3-sentence plain-language summary.

The owner's answer to the report on M2.5 Part A (2026-12-06), as written:

> Part A works much better on my camera. Main issue: it doesn't
> always clearly tell when the right hand is twisting; mostly [missed
> twists / false twists / both]. Approved; commit and push Part A.
>
> Next: make twist detection learn from my real hands.
>
> 1. Add a guided recording mode on /lab/hands (local only, landmarks only,
>    no video): it asks me for 20 R, 20 R', 10 R2, then about a minute each
>    of "not a twist" (adjusting grip, moving the right hand, resting,
>    index-finger flicks). Each clip is saved with its label. I'll record
>    two separate sessions.
> 2. Using session 1 to tune/train and session 2 to test, compare:
>    a) the current rules with thresholds tuned to my data
>    b) a small trained classifier (twist / not twist, then direction), light
>       enough to run in the existing worker. No new dependency without my
>       approval.
>    Report misses and false moves for each on session 2, in plain language,
>    and recommend one.
> 3. Then build Part C (live layer while I twist, highlight when a move
>    lands; the renderer change is approved), so I can see what the
>    detector thinks in real time.
>
> Stop after step 1 so I can record, and again after step 2 with the
> comparison.
>
> Start the report with the 3-sentence plain-language summary.

The owner's choice after the first look at the recordings (2026-12-06), as
written:

> Option 2: I start now with what we have. I'd tune and train on half of the
> new session 1's R and R' clips and test on the other half. For false moves
> and R2, I'd use the old session 2's R2 clips and its three usable minutes
> (moving the hand, resting, flicks). It's a weaker test: fewer clips, and
> part of it uses your old way.

The owner's answer to the comparison (2026-12-06), as written:

> Agreed: apply (a), the tuned rules, as the layer hand's defaults, and stop
> calibration from overriding the off-axis and roll-angle settings. I'm done
> with recording sessions for now; we'll validate further with testers in M5.
>
> Also:
> - When a roll is ignored for being too slow, show a short hint on the page
>   ("twist a little quicker") so new users understand why nothing happened.
> - Move the comparison scripts (s33-) into the repo as a re-runnable
>   evaluation: one command that replays any saved recording through the
>   detector and reports hits, misses, wrong-way and false moves. Document
>   it in the README.
> - Commit and push steps 1 and 2 and the tuned defaults.
>
> Then go straight on to Part C: the live layer turning while I twist, and
> a highlight when a move lands (the renderer change is approved), with the
> pixel-for-pixel check. In Part B later, make sure an index flick can never
> count as an R, since the off-axis check is now effectively off.
>
> Stop after Part C with a short camera checklist focused on feel.
>
> Start the report with the 3-sentence plain-language summary.

## 2. Decisions

- **Branch.** `hand-mode`, from `stage-3` after the optimization commit
  (acdc232).
- **The move entry point.** A 3x3 problem page gets `move`, `undo` and `double`
  from `useCubeSession` (`src/session/useCubeSession.ts`); `move({ face, turns })`
  dispatches the session reducer's `'move'` action, which the buttons
  (`MoveButtons`) and the keyboard (`useMoveKeys`) already use. Hand mode will
  call the same functions.
- **The renderer** (approved at M1, as proposed). The whole cube sits in a group
  of its own, and `setView(rotation)` turns that group; the camera, and so the
  mouse's orbiting, is left alone. `cameraRotation()` says which way the camera
  looks, so that hand mode can turn the cube about the screen's own directions
  whatever the mouse has done. `Cube3D`'s handle passes both through. With no
  rotation set, every page draws exactly as before (checked pixel for pixel).
  Later: "Reset view" should also undo the hands' rotation (M4).
- **The cube follows the hold** (M1). From both hands together: across from the
  right palm to the left (the two palm directions), up along the fingers, and a
  third direction from those; only directions, never the hands' depth. Relative:
  only the change since the cube started following counts. The webcam faces the
  user, so a turn of the hands is turned into the screen's terms (their right
  is the camera picture's left, their up is its up), and the cube turns as the
  hands do, seen from where the user sits. It follows only while holding and
  only on frames with no sign of letting go; otherwise it stays still, and picks
  up again from wherever the hands then are, without a jump.
- **Smoothing, and a dead zone** (M1). Every landmark goes through a One Euro
  filter first. The tracked turn of a hand still shakes a degree or so after
  that, so the cube trails the hands by up to 3 degrees and ignores anything
  smaller: a 90-degree turn turns it about 87. Both chosen on recordings of the
  real tracker (progress log, M1), to be tuned on the owner's.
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
  it, 2026-12-02); the angled pose may be revisited later. Superseded in M1.6
  by a grip for each hand (below); its code (`clutch.ts`, the two-hand frame
  in `view.ts`) and tests were removed when M1.6 was approved (the owner,
  2026-12-03).
- **The gap's ruler** (the owner, 2026-12-02, built in M1.5; part of the
  two-hand hold; removed with it). While a hold
  lasts, the gap between the palms is measured in the hands' length as it was
  when the hold began, not as it is in each frame: a hand tipped towards or
  away from the camera looks shorter, which made tipping read as "Hands are too
  far apart" at about 70 degrees.
- **`package-lock.json`** (the owner, 2026-12-02): the unintended change
  (`"dev": true` dropped from npm's bundled packages, `"peer": true` from
  react-dom) was discarded. Nothing needs it: the versions and checksums are
  the same either way. npm itself comes in through `cubejs`, which the site
  uses at runtime, so the new flags were arguably the accurate ones, and npm
  may write them again on a later `npm install`.
- **Sensitivity** (M1.5, `feel.ts`). It changes how the view turns and
  nothing else: it never makes a move (none of the hold, view or feel code uses
  the cube engine or a session; a test checks), and the hold rule cannot see it
  (the hold gets its own smoothing, the same whatever the setting; a test runs
  the same frames at 1x, 2.5x and 10x and gets the same hold). How it works:
  - each frame, the hands' turn since the last frame is made `gain` times as
    far and added up. With a gain of 1 the steps add up exactly to the hands'
    turn since the hold began, so shake cannot build up into drift;
  - the gain depends on how fast the hands turn, over the last 100 ms: below
    20 degrees a second (shake, or a very slow turn) it is 1, above 40 the full
    sensitivity, in between part way. With acceleration on, the band is 30 to
    200 degrees a second instead, so slow turns stay 1:1;
  - the dead zone grows with the square root of the sensitivity (3 degrees of
    the cube at 1x, 9.5 at 10x), and the smoothing of the landmarks that give
    the cube's turn grows the same way (at 10x the filter's rest cut-off and
    beta are divided by 3.2);
  - snap on letting go: the cube eases to the nearest of its 24 straight
    orientations (lined up with the scene's axes, so it shows three faces
    squarely from the default camera angle) in 150 ms;
  - the default is 2x, acceleration off, snap off (the owner, 2026-12-03,
    after trying it);
  - the setting is kept in the browser under `cubecode.handmode.feel.v1`.
    The site keeps one file that touches localStorage
    (`src/storage/localStorageStore.ts`, checked by a Stage 2 test); its
    lookup, `browserStorage()`, is now exported (one word) and hand mode uses
    it, with its own try/catch.
- **A grip for each hand** (the owner, 2026-12-03, built in M1.6), because
  people turn a cube hand over hand: one hand turns it, lets go, grips again,
  then the other does the same. A hand grips when its fingers are curled as if
  round a cube: the four fingertips' mean distance from the middle of the palm,
  in hand lengths, in 3D, as a curl from 0 (flat open hand, 1.1 hand lengths)
  to 1 (a fist, 0.45). It grips at a curl of 0.45 or more kept for 0.1 s, and
  lets go at 0.30 or less (or out of view) kept for 0.15 s; between the two
  nothing changes. The cube:
  - no hand gripping: still;
  - one hand gripping: turns with that hand's own frame (palm direction, and
    wrist to middle knuckle, which curling does not move);
  - both gripping, turning together: turns with the mean of their turns;
  - both gripping, one still and the other twisting: still, and the page says
    "layer turn?" (a layer turn from M2);
  - both gripping and moving differently: still ("the cube waits").
  "Together" means the hands turn relative to each other slower than 45
  degrees a second (shake alone gives about 10 to 20, a twist 90 or more);
  otherwise a hand slower than 25 is the still one of a layer turn. Each hand
  that grips starts from where it is, and a change of hands keeps where the
  cube was heading, so the cube never jumps. The hold (for snap, and "turned
  since you first gripped") lasts while a hand grips and 0.25 s after the
  last one lets go, so a quick change of hands is not letting go. What the
  hands are doing is read from the grips' smoothing, so the feel cannot change
  it; the cube's turn uses the feel's. (Replaced by hand roles in M2.5:
  only the rotating hand turns the cube now; the curl, its limits and the
  0.25 s hold are kept for that hand.)
- **Hand roles** (the owner, 2026-12-05, built in M2.5 Part A; replaces the
  two-hand rule below). The left hand turns the whole cube; the right hand
  turns layers and never the cube. "Swap hands" on the lab page swaps them
  for left-handed users (remembered in the browser,
  `cubecode.handmode.swap.v1`); the moves keep their meaning (a roll of the
  layer hand's top away is R either way).
  - The rotating hand: while it grips (all four fingers, the limits above),
    the cube follows its own frame (palm direction and wrist to middle
    knuckle, as in M1.6); open, the cube stays. Hand over hand is this one
    hand gripping, turning, letting go and coming back.
  - The layer hand is "on the cube" when its middle, ring and little fingers
    are curled: their tips' mean distance from the middle of the palm, as a
    curl from 0 (1.08 hand lengths, open) to 1 (0.35, a fist), on at 0.45
    kept for 0.1 s, off at 0.30 kept for 0.15 s. The thumb and index play no
    part, so they stay free (for U and U' in Part B).
  - R and R' (`twist.ts`): while the layer hand is on the cube, its own turn
    since a starting point, about the user's left-right axis (the camera's
    x), whatever way the hand is held: + (top away, towards the screen) is R,
    − R'. The protections are M2's, for this one hand: quiet (under 60
    degrees a second over 0.2 s) for 0.1 s before the first roll; the
    starting point follows a quiet hand (no slow drift adds up); counts at 60
    degrees within 0.6 s of passing 15, turning at most 50 degrees off the
    axis; back within 25 degrees (or off the cube) and 0.1 s before the next,
    then ready again at once; on to 150 degrees within a second makes R2. The
    other hand plays no part (M2's "left hand still" condition is gone).
- **Layer turns: R and R'** (M2; replaced by hand roles above, kept as
  history). Both hands grip; the left holds still and
  the right twists: rolling the top of the right hand away from the user
  (towards the screen) is R, towards the user R'. The twist is the right
  hand's turn relative to the left (so turning the whole cube with both
  hands is never one), about the right palm's own direction. Protections:
  both hands must have gripped quietly for 0.2 s first (so a change of hands,
  with one hand still settling, can never start one); while they are quiet
  the starting point follows them (so a slow drift never adds up); a twist
  counts at 60 degrees, reached within 0.6 s of passing 15, mostly about the
  palm (at most 35 degrees otherwise), with the left hand still (at most 25
  degrees, and at most a quarter of the twist when it counts); after a move
  (or a twist that did not count) the hand must come back within 25 degrees,
  or let go, and 0.3 s must pass. The cube does not turn while a twist is
  under way or coming back. All of it reads the grips' smoothing, so the
  feel cannot change it, and none of it uses the cube engine: it says "R" or
  "R'" as the user sees the cube, and the page makes the move.
- **View-relative moves** (M2). "R" is the face seen where R is in the
  default view (on the right; U on top, F at the front): the cube face whose
  direction on screen, through the camera as it is now, is closest to where
  R's was then. When two faces are about as close (the cube about half way
  between them), no move is made and the page says which two. Turns keep
  their sense (clockwise as seen looking at the face). Checked for all 24
  ways the cube can sit straight on the engine's own stickers, and with the
  camera moved by the mouse.
- **The lab page's moves** (M2). The lab page has no problem, so it has a
  free-play cube with one entry point for every move: the move buttons, the
  keys (face letters, 2, Backspace) and hand mode all call it. Undo:
  Backspace or the Undo button. On Problem 6 (M4), hand mode will call that
  page's own session instead.
- **Turns in a row, and R2** (M2.5). After a move (or a twist that did not
  count), once the hand is back within 25 degrees and the cooldown has passed,
  the detector is ready again at once, from the same starting point: both
  hands kept their grip, so there is no new wait to be quiet (that wait stays
  for a fresh grip, where it stops a change of hands from starting a twist).
  The wait after gripping is now 100 ms (was 200) and the cooldown 100 ms
  (was 300). So R then R' is one swing of the wrist through the middle. A
  twist that goes on the same way to 150 degrees within a second of its start
  makes the move a half turn: R2, one move, the same way the key "2" does on
  any page.
- **Calibration** (M2.5, `calibration.ts`; for hand roles from Part A): open
  hands (2.5 s), grip (3 s: the left hand round the cube, the right hand on
  it with three fingers), one R and one R' roll (5 s at most each). Each
  hand's limits are set between its own open and gripping curl (at 60% and
  35% of the way), the roll that counts at 70% of the smaller roll (kept
  within 40 to 75 degrees), and how far a roll may turn off its axis at half
  as much again as the user's own did at its peak (kept within 35 to 70).
  Whatever cannot be measured well enough keeps its default, and the page
  says why. Kept in the browser (`cubecode.handmode.calibration.v2`, through
  the storage module; a first-part one is not read), with "Recalibrate" and
  "Use the defaults". The flicks for U and U' join it in Part B.
  *Changed 2026-12-06, at the owner's word:* calibration no longer sets the
  roll that counts or the off-axis limit (it still measures and shows the
  user's rolls), and a hand's grip limits apply only where it measured that
  hand, so a hand it could not see follows the defaults as they are now.
- **Feedback** (M2.5): a small "ready" indicator by the cube (three fingers of
  the layer hand on the cube / hold it still / ready: roll your right wrist /
  rolling / bring the hand back), and a soft
  click when a move lands (made by the browser, no sound file; off by
  default; the switch is remembered).
- **The live layer and the layer highlight** (M2.5 Part C, built
  2026-12-06): the 3x3 renderer's previewLayer and highlightLayer, approved
  on 2026-12-05 with the pixel-for-pixel check (pages that do not call them
  draw exactly as before). While the wrist rolls, the layer on the user's
  right turns with it on the cube, display only, and is a quarter turn round
  just as the move lands (the roll measured is about 0.6 of the wrist's, so
  the layer is shown at the roll times 90 / twistDegrees). The move's own
  turn carries on from where the live layer is. After a move: nothing while
  the hand goes on as an ordinary roll does, then the second quarter from
  halfway to the half turn. A roll that does not count springs back, and the
  hand going back to rest after a roll is not shown (until it keeps still).
  Off while recording or calibrating. When a move lands its layer (centre
  included) is lit, its colours 40% of the way to white, for 0.4 s; each
  move also shows its notation over the cube for 1.4 s.
- **Recording hands** (M2). The lab page keeps the last 30 seconds of the
  tracker's points (no image) in memory and saves them as a file only when
  asked, for the owner to send: real recordings become fixtures (section 8
  of the brief). Synthetic fixtures are short scripts of what each hand
  does, made into frames when the tests run.
- **Guided recording** (learning from real hands, step 1; `recordingSession.ts`).
  "Record your hands" on the lab page asks for one thing at a time, over the
  top of the camera picture: 20 R, 20 R', 10 R2 (each "Get ready" for 1.5 s,
  then "Go" for 2.5 s, 3 s for R2: one roll and back), then a minute each of
  adjusting the grip, moving the layer hand about, resting, and index-finger
  flicks (5 s to read each first). About seven and a half minutes without
  pauses. Each clip keeps its label, its number, when the ask came up, when
  "Go" came and when it ended, and every frame from the ask to the end, so
  the clips follow on from each other and can be replayed as one stream.
  Pause drops the clip under way and asks for it again on resuming (3 s to
  get the hands back); "Redo the last one" drops the last clip and asks for
  it again; Stop ends early and keeps the clips so far. A layer-turn clip in
  which the layer hand was in view for less than half of its "Go" is asked
  for again at once. While recording, no move is made and the ready
  indicator and move notice are hidden, so that the hands move as they would
  without the detector. Saved, on request only, as one file per session
  (`hands-session-N-….json`, format `cubecode-hands-session-1`): the
  settings the detector had (roles, smoothing, feel, calibration, grip and
  twist limits) and the clips, landmarks packed as lists of numbers to 4
  decimals (about 25 MB for a whole session). These files stay out of the
  repository.
- **Layer-hand defaults tuned on recorded hands** (2026-12-06, the owner's
  choice of (a) in step 2). On the cube at curl 0.35, off at 0.25, after
  66 ms; ready at once; the hand counts as resting below 180 degrees a second
  (so the slow start of a roll does not count, and a real roll must go about
  85 to 90 degrees); a roll from 20 counts at 55 degrees within 600 ms; the
  off-axis limit 120 (in effect off); R2 at 150 within a second. Part B must
  make sure an index flick can never count as an R, since the off-axis check
  no longer guards against it.
- **"Twist a little quicker"** (2026-12-06). A roll too slow to count (in
  "ready", a roll mostly about the axis as far as a move, slower than a
  roll; or a roll that takes longer than 600 ms) shows that hint instead of
  "No move: …", except within 3 seconds of a move, when it is most likely
  the hand going back.
- **Replaying recorded hands** (2026-12-06): `npm run hands:eval` replays any
  saved session or 30-second file through the pipeline and reports hits,
  misses, wrong-way and false moves (`evaluate.ts`, README "Hand mode:
  replaying recorded hands").
- **Handedness.** The tracker is given the camera's own (unmirrored) picture;
  the library's documentation says it then names each hand as its owner would.
  The screen shows the picture mirrored, like a mirror, unless switched off.

## 3. Where the code is

```
src/handmode/
  config.ts          every setting and threshold (camera, tracker, clutch,
                     smoothing, the cube following the hold)
  types.ts           a tracked hand, a frame, the landmark numbers
  camera.ts          the webcam on and off; its errors in plain words
  tracker.ts         MediaPipe's Hand Landmarker: load, track one frame, timings
                     (used in the worker only)
  tracker.worker.ts  the tracker's own thread
  trackerProtocol.ts the messages between the page and the worker
  trackerClient.ts   the page's side: start the worker, hand over frames, get hands
  frames.ts          the tracker's result in our own terms (pure)
  palm.ts            which way a palm faces, where it is, the hand's size (pure)
  grip.ts            each hand's curl (four fingers, or the layer hand's three),
                     its grip over time, and its own frame (pure)
  roles.ts           which hand does what; "Swap hands", kept in the browser
  smoothing.ts       the One Euro filter on every landmark (pure)
  quat.ts            rotations as quaternions (pure)
  view.ts            the cube following the hands, with sensitivity, dead zone
                     and snap (pure)
  feel.ts            sensitivity, acceleration and snapping; kept in the browser
  twist.ts           layer turns from a roll of the layer hand's wrist: R, R',
                     R2; the live layer's angle (pure)
  calibration.ts     the 15-second setup; kept in the browser
  sound.ts           the soft click when a move lands
  moves.ts           view-relative moves to the engine's (pure)
  pipeline.ts        one tracked frame through all of it, as the page runs it (pure)
  freeCube.ts        the lab page's cube: one entry point for every move, undo
  recorder.ts        the last 30 s of hand points, saved as a file on request
  recordingSession.ts guided recording: what is asked, labelled clips, the
                     session file and reading it back (pure)
  evaluate.ts        saved hand data replayed through the detector and
                     scored (pure); scripts/hands-eval.ts prints it
  TwistPanel.tsx     the lab page's panel for layer turns (thresholds, log)
  fixtures/          the detector's fixtures (scripts now; recordings later)
  rate.ts            frames per second and durations (pure)
  drawHands.ts       landmarks, bones and palm arrows over the video
  LabHandsPage.tsx   /lab/hands
  handmode.css
  assets/            the model, its notice and the Apache 2.0 license text
  testing/           synthetic hands for tests; fixtures made into frames
  *.test.ts          tests of the pure parts; none needs a camera
```

## 4. Experiments (planned, not built)

Decision rule (the owner, 2026-12-03): after the owner's camera test of M2,
either M2 stays as built, or layer turns switch to Plan B and/or hand roles.

### Plan B: "pinch and twist" (if M2 misses its target or feels inconvenient)

Layer turns start from a deliberate hand pose instead of from two gripping
hands: middle, ring and little fingers folded; thumb and index finger
extended and slightly bent, as if pinching one layer. The pose arms the turn
and freezes the cube's rotation; a wrist twist past a threshold picks the
direction; letting the pose go ends it. The pose must be clearly different
from the grip (a curled claw). Not built.

### Hand roles (to test after M2)

One hand turns the whole cube, the other turns layers. In the owner's testing
this felt more convenient than turning the cube with both hands together.
Chosen by the owner on 2026-12-05 (section 1) and being built in M2.5 (Part
A: the roles and R/R'); see "Hand roles" in section 2. Plan B is replaced by
it.

### Experiment F: turning the cube with the fingers (a later idea)

First scheduled after M3 (the owner, 2026-12-02). Priority lowered on
2026-12-03 (the owner): fingertips are not tracked precisely, and the grip for
each hand (M1.6) covers the same need. Kept as a later idea, not scheduled.
One more data point from M1.6: on the one photo of a hand holding a real cube
that the tracker found, its fingertips read as an open hand (fingertip reach
1.09 hand lengths).

Real cubers turn the cube with their fingers, not by swinging both arms. The
tracker already gives every fingertip, so:

- If all the fingertips of the holding hands move together like one rigid
  object, the whole cube turns by that rigid rotation (for example computed
  with the Kabsch algorithm from the fingertip positions between frames).
- If one or two fingers move on their own while the rest stay put, that is a
  layer turn (for example the index finger flicking the top layer = U), not a
  turn of the cube.
- Rules first; a trained model only if the rules are not reliable enough,
  trained on labelled data from the M5 recorder.
- Success test: compare fingertip rotation with the palm method (M1) on
  wobble, lag and how natural it feels. Keep whichever wins, or combine them.

Main risk: fingertips are noisier than palms (small, often hidden behind each
other, and their movements are small).

Notes for when it starts (to be checked then, not facts): the tracker's world
landmarks are given around each hand's own centre, so a rigid fit across both
hands would need their image positions and a depth, which is the weakest part;
a fit for each hand on its own avoids that. The M1.5 bench (stand-in hands,
the page's own per-frame step) measures wobble and lag the same way for any
method.

## 5. Progress log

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
- Committed as `20e9874` ("Hand mode – M1, part 1: Tracking in a Web Worker").
  Left out of it: a change to `package-lock.json` that this work did not make
  on purpose (npm dropped `"dev": true` from the entries of its own bundled
  packages); it is left for the owner.

### 2026-12-02 – M1: the cube follows the hands (approved 2026-12-02)

Approved: on the owner's camera the steering wheel, tipping and turning go
the right way, there is no visible movement when held still, no jump on
taking hold again, and the steering wheel still turns clockwise after a mouse
drag (the form's numbers were left blank). The tipping proposal was accepted
for the next step (M1.5).

- `/lab/hands`: hold the imaginary cube and the cube beside the camera turns
  with the hands; let go and it stays. New on the page: what the cube is doing
  (follows your hands / still), how far it has turned since the hold began and
  which way ("like a steering wheel", "turning left or right", "tipping towards
  you or away"), its wobble (its turn per tracked frame, which at rest is
  shake), "Straighten the cube", and a switch to compare without smoothing.
- New, pure and tested: `smoothing.ts` (the One Euro filter), `quat.ts`
  (rotations), `view.ts` (the hold's frame; the cube following it). Settings in
  `config.ts` (`SMOOTHING`, `VIEW`).
- The renderer: `setView` and `cameraRotation` on `CubeScene`, passed through
  `Cube3D`'s handle, as proposed and approved (section 2).
- Pixel check of the renderer change: every 3D cube on two problem pages (The
  Sune, Checkerboard), as loaded, after three moves by keyboard, after a mouse
  drag and after "Reset view", photographed in a build from before the change
  and one from after: identical files in all eight. A second photograph of the
  build from before was identical too: the drawing repeats exactly, so any
  change would have shown.
  The lab page's cube differed in 40 of 108,585 pixels: that page's longer
  introduction moves its canvas down 26.4 pixels, to another fraction of a
  pixel.
- The real tracker (on the dev server, a real photo of two hands, Wikimedia
  Commons, CC BY 4.0):
  - the picture turned in its own plane: a hand's frame (as hand mode builds
    it from the world landmarks) turned 30.2 degrees for 30, 46.3 for 45, 53.4
    for 60 and 52.5 for -45, about the camera's line of sight. The hands were
    not always found in the turned pictures, which had to be shrunk to fit.
  - held still, with camera-like noise added to each frame (3 grey levels, 10
    seconds): a hand's frame shakes 2.6 to 6.1 degrees from one frame to the
    next unsmoothed (11.6 for a hand cut by the picture's edge), 0.4 to 1.3
    after smoothing. That is visible on the cube, hence the dead zone.
- Settings chosen on the two-hand hold (`view.ts` as the page uses it) with
  synthetic shake matched to that recording (2 mm on each landmark gives a
  hand's frame 4.9 degrees a frame): smoothing at rest 0.5 Hz, beta 30; dead
  zone 3 degrees. Held still for 20 seconds, the cube did not move at all; a
  90-degree turn in half a second ended at 87.6 and was about 10 degrees (about
  35 ms) behind at its fastest. With half as much shake again: the cube moved
  in 2.5% of frames, by 1.3 degrees at most. With a 2-degree dead zone: 1.7%
  and 15%.
- The page end to end (dev server; a stand-in for the tracker's worker answers
  each camera frame with synthetic hands): turning like a steering wheel to the
  right by 90 degrees, the cube's picture became the earlier one turned 87
  degrees clockwise (the best match from -100 to 100 in 1-degree steps), and
  the page said "87°, mostly like a steering wheel". Letting go and taking hold
  again with the hands 90 degrees from where they let go: no jump (3 isolated
  pixels changed, most likely the smoothing settling by thousandths of a degree
  after the turn; not confirmed).
  Shaking hands at the recorded level, held still: not one pixel changed over
  1.5 seconds; wobble 0.00 degrees. Half as much shake again: 0.01 on average,
  0.24 at most. Smoothing switched off: 0.26-0.36 on average, 3.4 at most.
- How far one hold can turn, by the hold rule (synthetic hands): like a steering
  wheel, any amount; turning left or right, about 70 degrees ("Hands are too
  close together": seen from the camera they come in line); tipping, about 70
  towards the user and 60 away ("Hands are too far apart": the gap is measured
  in hand lengths in the picture, and a tipped hand looks shorter). Further
  needs letting go and taking hold again. Not changed (the hold rule is the
  owner's); a proposal is in the report.
- Tests: 33 new (7 for rotations, 9 for smoothing, 17 for the hold's frame and
  the cube following it, with the turns checked as the user sees them: a
  steering wheel turned right turns the cube clockwise, and so on). 17
  deliberate breakages of the new logic were each caught.
- Checks: `npm test` has 1,429 tests in 66 files. This machine's disk is 97-98%
  full and macOS keeps moving the project's files to iCloud and back, so
  reading files can stall: one full run passed 1,428, with one 5-second timeout
  in a test that reads every file in `src` (17 s; it passed alone); a second
  had 7 test files whose workers did not start and 4 such timeouts, and those
  9 files passed when run again together (545 tests). The 26 Stage 2 test
  files: 588 passed. `npm run test:slow` 60 passed; `npm run validate` exit 0,
  all 83 (4.8 s); `npm run build` passes. The first page of a normal build is
  unchanged (245.09 kB, 76.66 kB gzipped). A hand-mode build: the lab page
  20.0 kB (was 14.2), the 3D cube's part 6.19 kB (was 5.91).

### 2026-12-02 – M1.5: sensitivity (approved 2026-12-03)

Approved ("feels much better"); the default set to 2x, acceleration off, snap
off, as the owner chose, in the same commit (one test's expectation follows
the default: a stored sensitivity below 1x now reads back as 1x with the other
settings at their defaults, where the default had been 1x).

Committed first: M1 as `57e3cba` ("Hand mode – M1, part 2: The cube follows
the hands"); `package-lock.json` restored to its committed state (section 2).

- The gap's ruler (section 2): tipping no longer lets go. By the hold rule on
  synthetic hands, tipping now keeps the hold past 180 degrees either way
  (before: about 70 towards the user, 60 away). Turning left or right is
  unchanged: the cube follows to about 70 degrees of the hands, and the hold
  lets go at about 94 when turning at 60 degrees a second.
- `/lab/hands`: under the cube, "How the cube turns in your hands": a
  sensitivity slider from 1x to 10x (logarithmic: 1x to 3x is the first 48%
  of it; 2x sits at 30%), "Acceleration" and "Snap straight when you let go".
  All three are remembered in the browser. Checked in the browser: the arrow
  keys, Home and End move the slider (Home 1.0x, End 10x), and a reload keeps
  the setting. Found and fixed while checking: rounding the value to two
  decimals stopped the arrow keys from leaving 1.0x.
- How it works, and why: section 2. Chosen on a bench that runs the page's own
  per-frame step (`pipeline.ts`) on stand-in hands at 30 frames a second, with
  shake of 2 mm on every landmark (the level recorded from the real tracker in
  M1), then 3 and 4 mm to see the margin. Without the speed band, shake was
  amplified and added up: at 10x the cube drifted 5 degrees in 20 seconds of
  holding still (band at 12-24 degrees a second), 22 with 1.5 times the shake
  (band at 20-40, no extra smoothing). Smoothing that grows with sensitivity
  cost lag (about 20 ms at 10x for each step up of the growth) and bought
  steadiness at more shake; the choice was steadiness (growth 0.5).
- Results (2 mm shake; "hand" is the quick hand turn, in a quarter of a
  second, that turns the cube 90 degrees; "lag" is how much later the cube is
  halfway through its turn than the hands are through theirs; "one hold" is
  how far the cube turns before the hold lets go, the hands turning at 60
  degrees a second):

  | Setting | Still 20 s: frames the cube moved | Hand for a quick 90 | Lag | Settled after the hands stop | One hold, left/right | One hold, wheel or tipping |
  | --- | --- | --- | --- | --- | --- | --- |
  | 1x | 0% | 91 | 19 ms | 33 ms | 68 | 174-177 (no let-go) |
  | 2x | 0% | 47 | 33 ms | 33 ms | 133 | 345-351 |
  | 5x | 0% | 22 | 65 ms | 100 ms | 320 | 857-870 |
  | 10x | 0% | 14 | 98 ms | 133 ms | 623 | 1704-1730 |
  | 2x, acceleration | 0% | 52 | 37 ms | 33 ms | 77 | 203-206 |
  | 5x, acceleration | 0% | 32 | 65 ms | 100 ms | 105 | 291-295 |
  | 10x, acceleration | 0% | 26 | 83 ms | 133 ms | 151 | 438-445 |

  With 1.5 times the shake (3 mm): 1x moved in 2% of frames (by 1.2 degrees
  at most, as in M1); 2x to 10x, with or without acceleration, did not move.
  With twice the shake (4 mm): 1x 14%, 2x 3%, 5x 0.5%, 10x not at all; with
  acceleration 2x 0.8%, 5x and 10x not at all.
- The lab page in the browser (dev server, the stand-in tracker answering
  with the same hands): at 1x, 2x, 5x and 10x the quick turn from the table
  turned the cube 90, 91, 85 and 85 degrees on screen, and holding still after
  it changed no pixel over 1.5 seconds. With snap on (1x; 5x with
  acceleration), the cube's outline after letting go matched a straight cube's
  exactly (0 of 100,864 pixels differ; all 24 straight orientations have the
  same outline from the default camera); with snap off it stayed turned.
- Tests: 33 new (13 for the feel, 3 for turning and straight orientations, 9
  for gain, acceleration, the scaled dead zone and snapping, 2 for the ruler,
  6 for the whole per-frame step, among them: the same frames give the same
  hold at every setting; shaky hands held still at 10x leave the cube still;
  the hold, view and feel code use neither the cube engine nor a session). No
  existing test was changed. 18 deliberate breakages of the new logic were
  each caught; one ("scale a turn the long way round") only after a test with
  a gain that is not a whole number was added.
- Checks: `npm test` 1,462 passed in 68 files; the 26 Stage 2 test files 588
  passed; `npm run test:slow` 60 passed; `npm run validate` exit 0, all 83
  (4.7 s); `npm run build` passes; the first page of a normal build is
  unchanged (245.09 kB, 76.66 kB gzipped). A hand-mode build: the lab page
  24.5 kB (was 20.0).
- Outside `src/handmode`: `browserStorage()` in
  `src/storage/localStorageStore.ts` is now exported (one word).

### 2026-12-03 – M1.6: a grip for each hand (approved 2026-12-03)

Approved ("turning with both hands together gets confused sometimes; that is
not a big deal, leave it as is"; the results form came back with its blanks
unfilled). Committed as `1ca15a0` ("Hand mode – M1.6: Per-hand grip"), with,
as the owner asked, the unused two-hand hold removed: `clutch.ts` and its
tests, the two-hand frame in `view.ts` (and its 4 tests; the other view tests
now take the right hand's own frame as the hands' frame), its settings, the
test helper `turnedHold`, and the hold's line in `firstLoad.test.ts`. A slip:
this plan's note of the approval and of the owner's answer did not make it
into that commit (an edit failed after the files were staged); they are in
the next one.

Committed first: M1.5 as `04a9011` ("Hand mode – M1.5: Sensitivity"), with
the owner's default.

- The two-hand hold is replaced by a grip for each hand (section 2 has the
  rules). `/lab/hands`: the bar says what turns the cube ("Turning with your
  left hand", "... both hands", "Layer turn? ..." in amber, "... the cube
  waits", "Not gripping"); each hand's state (open, starting to grip,
  gripping, letting go, not in view) and its curl; "turned since you first
  gripped". The two-hand readouts (facing, pointing, gap) are gone.
- The curl on real photos (the real tracker, still pictures): open palms 0.00
  (fingertip reach 1.11 hand lengths), flat clapping hands 0.05 to 0.11,
  relaxed hands 0.19 to 0.23. A hand holding a real cube read 0.0: its
  fingers lie fairly straight along the cube's face. In five more photos of
  hands round a cube or a ball the tracker found no hand at all. So gripping
  needs a clear curl of the fingers (the stand-in hands bent 60% of the way to
  a fist read 0.51), and relaxed hands stay open. Bending at the knuckles
  instead (the fingers' angle to the palm) did no better on these photos.
- Measured on the page's own step with stand-in hands (shake 2 mm, the
  recorded level; in brackets 3 mm):

  | | 1x | 2x | 5x | 10x |
  | --- | --- | --- | --- | --- |
  | One hand gripping, still for 20 s: frames the cube moved | 0.8%, 0.2 deg at most [10%, 2.2] | 0% [2.8%, 1.5] | 0% [0.2%] | 0% [0%] |
  | Hand over hand, 24 strokes of 30 degrees of the hand: the cube's net turn | 706 (29.4 a stroke) | 1348 (56.2) | 3218 (134.1) | 6220 (259.2) |
  | The same with acceleration | 706 | 901 | 1448 | 2289 |

  There is no limit: every stroke adds about the same. Both hands: turning
  together at 60 degrees a second was "together" in 40 frames of 45 (the
  other 5 the cube waited); one hand twisting 40 degrees with the other still
  was "layer turn?" in 8 of the twist's 10 frames, and the cube did not turn;
  both still for 20 seconds, "together" throughout. In 24 changes of hands,
  "layer turn?" showed for 2 frames (7 at 3 mm): the hand that has just
  turned is still settling, through the smoothing, as the other grips. M2's
  layer turns will need a real twist, not a moment of it.
- A first rule for "together" (the two hands' turns differing by at most a
  share of the larger) called 25 of 45 frames of turning together "unclear"
  with shake; replaced by the hands' speed relative to each other.
- The lab page end to end (dev server, a stand-in tracker worker with
  synthetic hands, 1x): right grips, turns 45; left grips; right opens and
  goes back; left turns 45. The bar said each step as it happened, and the
  cube turned 87 degrees on screen (the 90 less the dead zone). Then the right
  gripped again and twisted 40 with the left still: "Layer turn?", and the
  cube did not turn during the twist. It had moved 1 degree just before, when
  the right hand gripped: after a turn the cube rests at the edge of its dead
  zone, a change of hands keeps where it was heading, and shake can then nudge
  it that last bit.
- Tests: 20 more hand-mode tests (134 in all): 11 for the grip (curl, the grip
  over time, a hand's own frame, what two gripping hands do) and 15 for the
  whole step (no hand, one hand, hand over hand for twelve strokes, both
  together, both unequal, layer turn, a false release mid-turn, gripping again
  at another angle, any order of gripping and letting go, sensitivity with one
  hand, snap after the last hand lets go, no snap in a quick change of hands,
  one hand still with shake at 2x and 10x, the feel changing neither grips nor
  modes, no engine or session used). They replace the 6 of M1.5 for the
  two-hand hold (tipping and the ruler, the hold the same at every setting,
  the same smoothing at 1x, still at 10x); the "no move" test is kept, with
  `grip.ts` in its list. 14 deliberate breakages: 12 caught at once; one
  ("both together" following only the left hand) caught after a test with the
  hands turning at slightly different rates was added; one (naming the hand's
  three axes in another order) cannot be caught, because it changes nothing:
  only the hand's turns from frame to frame are used.
- Checks: `npm test` 1,481 of 1,482 in 69 files; the one failure was the
  5-second timeout of the test that reads every file in `src` (8.5 s; disk
  96% full), which passed in the Stage 2 run straight after; the 26 Stage 2
  test files 588 passed; `npm run test:slow` 60 passed; `npm run validate`
  exit 0, all 83 (4.6 s); `npm run build` passes; the first page of a normal
  build is unchanged (245.09 kB).
- No longer used: `clutch.ts` (the two-hand hold and its ruler) and the
  two-hand frame in `view.ts` (`holdAxes`, `handsRotation`); removed on
  approval (above).

### 2026-12-04 – M2: R and R' from a twist (approved 2026-12-05)

Approved; the motion approach is kept (not Plan B). The owner's 40-turn
counts were not sent with the approval. This note, and the owner's answer in
section 1, are in M2's commit, as is the note of M1.6's approval that missed
M1.6's own commit.

- Built as section 2 describes ("Layer turns", "View-relative moves", "The
  lab page's moves", "Recording hands"). The lab page: the move's notation
  over the cube for 1.4 s (or why no move was made), the moves made, Undo,
  "Solved again", the move buttons, and a panel: what the detector sees
  (its step, the twist, the off-axis turn, the other hand, the hands'
  relative speed), its thresholds (editable while it runs, this visit only,
  back to the defaults in one click), the last 20 twists with their values,
  and saving the last 30 s of hand points as a file.
- The false "layer turn?" flashes of M1.6 are gone by design: what the bar
  shows as a layer turn is now the detector's own, which needs both hands
  quiet for 0.2 s first and a twist of 15 degrees to start. The hands moving
  apart otherwise only makes the cube wait.
- Found while measuring, and changed before the numbers below: with shake at
  the recorded level, the hands' relative speed read up to about 30 degrees a
  second at rest, so a first "quiet" limit of 30 (over 100 ms) never let the
  detector arm; it is now 60 over 200 ms (shake 24 at the 99th percentile at
  2 mm, 40 at 3 mm; twists 150 to 410). A first check of the other hand,
  measured from where the twist passed 15 degrees, let a left hand turning
  at 120 degrees a second through; it is now measured from the twist's
  starting point, and when the twist counts it must also be at most a
  quarter of it.
- Measured on the page's own step with stand-in hands (smoothing on, the
  default feel, 30 frames a second). Twists: both grip, the right hand
  twists A degrees in D seconds (eased), holds, comes back the same way; 6
  seeds, both directions, so 12 for each cell; "untidy" adds 15 degrees about
  the up-down axis and an 8-degree turn of the left hand:

  | Twist | 0.2 s | 0.3 s | 0.45 s | 0.6 s | 0.8 s |
  | --- | --- | --- | --- | --- | --- |
  | 70 degrees | 8/12 | 5/12 | 12/12 | 10/12 | 9/12 |
  | 80, 90, 110 degrees | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |

  (shake 2 mm, clean; untidy and at 3 mm the same for 80 and more, and 6 to
  11 of 12 for 70.) Never the wrong way, never two moves for one twist. A
  move comes a median of 33 to 67 ms after the hand passes 60 degrees, at
  most about 330. No false move in 4.7 minutes, at either shake level, of
  hands doing other things: 80 strokes of hand over hand about all three
  axes, turning the cube together, resting, a slow drift, waving and
  gripping again. So a twist must be a real quarter turn (80 degrees or
  more); 70 is often too little, because the smoothing keeps the measured
  twist a little short of the hand's.
- The lab page end to end (dev server, a stand-in tracker worker): both grip,
  R, back, R', back, then a change of hands: the notices said "R" and "R'",
  the moves made read "2 moves: R R'", the log had both with their values
  (largest twist 70 and -71, 100 ms each); the change of hands made no move;
  Undo took R' back, Backspace R; the key "u" made a U through the same
  entry point.
- Tests: 61 more hand-mode tests (175 in all): the twist split of a turn (1),
  the detector (14: both
  directions, the way back, too short, too slow, too slow at the threshold,
  slow drift, the wrong way, the other hand moving, both together, letting
  go, the cooldown, a settling hand, a hand already twisting when both
  grip), the view-relative moves (29: all 24 straight orientations checked
  on the engine's stickers, the camera moved, a little turned, half way
  between), the lab page's cube and the recorder (6), and the fixtures (11:
  R, R', R R R', R with a slow way back, resting, waving, scratching the
  face, hand over hand, turning together, a slow drift). Edited: 3 of
  M1.6's tests, for the new names of what the cube does ("waits" and
  "twist" for the old "unclear" and "layer"). 15 deliberate breakages: 12
  caught at once; 3 (no time limit at the threshold; arming without quiet;
  the cube turning with a slow way back) caught after the three tests named
  last above were added.
- Checks: `npm test` 1,521 passed in 72 files (the twist split's test was
  added after this run; the hand-mode tests, 175, all pass); the 26 Stage 2 test files 588
  passed; `npm run test:slow` 60 passed; `npm run validate` exit 0, all 83
  (4.7 s); `npm run build` passes; the first page of a normal build is
  unchanged (245.09 kB). A hand-mode build: the lab page 37.0 kB (13.4 kB
  gzipped). The fixtures are 40 kB.

### 2026-12-05 – Pushed to GitHub

The repository already had a remote: `github.com/callmeUmar/CubicsCode`,
private, so no new one was made. The whole history was checked first: no
key or token, no `.env` file, nothing near 50 MB (the largest file is the
7.46 MB model), and no hand photos (the test photos only ever sat in a
scratch folder outside the project); the only images are three of the
owner's own in `CubeChallanges/`, already on GitHub. `.gitignore` gained
logs, `.env` files, coverage and Claude Code's local settings (`64e8c8a`).
Pushed `stage-3` (a fast-forward to `acdc232`) and `hand-mode` (new).
`main` on GitHub was already ahead (the owner merged stage-3 there), so
nothing was pushed to it; `stage-2` was left alone.

### 2026-12-05 – M2.5, first part: feel, without the renderer change (committed 2026-12-05)

Committed as it was, at the owner's word, with this note: **M2's two-hand
twist rule fails on the owner's real camera.** With both hands gripping and
the right hand twisting, no move was made, about any axis, while turning the
cube with one hand worked well (so the wrist itself is tracked). The owner
chose hand roles instead (section 1, 2026-12-05): the left hand turns the
cube, the right hand turns layers. The renderer change proposed here is
approved for the third part of that work.

- Built: turns in a row and R2, calibration, the "ready" indicator and the
  click (section 2). The detector also gives the live layer's angle (it
  follows the wrist from 8 degrees; springs back when a twist does not count;
  after a move only the part beyond its quarter turn): shown in the panel
  until the renderer can show it.
- Proposed, not made: the change to the 3x3 renderer for the live layer and
  the highlight (in the report; it type-checks on a copy of the code outside
  the project).
- The wait after gripping and the cooldown, chosen on the bench (the page's
  own step, stand-in hands, shake 2 mm): with direct re-arming, no false move
  in 4.7 minutes of hands doing other things at any of cooldown 200, 150,
  100, 50 ms and wait 120, 60 ms; R R' R R' counted right down to a half
  swing of 0.27 s with a cooldown of 150 or less (0.5 s with 300); 0.2 s
  never. Set to 100 and 100, keeping a margin.
- Results with the new values (as M2's bench): every twist of 80 degrees or
  more counted (clean and untidy, 0.2 to 0.8 s, at 2 and 3 mm), 70 degrees
  often missed as before, never the wrong way, never two moves for one; no
  false move in 4.7 minutes; a move a median of 33 to 67 ms after the hand
  passes 60 degrees. R R' R R', R R, R2 and "120 is still just R" right at
  every speed down to 0.27 s a half swing (R R', R2 and 120 also at 0.2 s).
- The lab page end to end (dev server, a stand-in tracker worker): the
  setup ran its four steps with their instructions and kept grips at 0.5,
  lets go at 0.29, a twist counts at 51 (the stand-in hands twisted 76 and
  73); its own twists made no move. Then R, R2 (one twist of 180), and a
  quick R R': "4 moves: R R2 R R'", notices R, R2, R, R', the ready indicator
  through its steps, the live-layer angle up to 46 degrees before a move.
  The click's switch was kept in the browser.
- Tests: 17 more hand-mode tests (192 in all): turns in a row, R2, the live
  layer's angle (4), calibration (10), the grip's limits passed through.
  Edited: the cooldown test (a quick second twist now counts by design; it
  now checks that a long cooldown still stops it). 10 deliberate breakages:
  7 caught at once; 3 (the twist threshold from the larger twist; curls kept
  from the whole step; the calibrated grip not passed on) after a test for
  each was added.
- Checks: `npm test` 1,539 passed in 73 files; the 26 Stage 2 test files 588
  passed; `npm run test:slow` 60 passed; `npm run validate` exit 0, all 83
  (4.7 s); `npm run build` passes; the first page of a normal build is
  unchanged (245.09 kB).

### 2026-12-06 – M2.5 Part A: hand roles, R and R' from the right wrist (approved 2026-12-06)

Approved after the owner's camera test: "Part A works much better on my
camera." The issue left: it does not always tell clearly when the right hand
is twisting (whether as missed or false twists was left unfilled in the
answer). Next, at the owner's word: twist detection that learns from the
owner's own recorded hands (section 1), before Part C.

- Diagnosis of M2's failure, as asked: no saved hand-data file was found on
  this computer (Downloads, Desktop, Documents and a Spotlight search for the
  lab page's `hands-….json` files), so the owner's attempts could not be
  replayed. From the code, the conditions most likely to have blocked them:
  the twist was measured about the right palm's own direction, so a natural
  roll about the left-right axis, with the palm not exactly side-on, counted
  largely as "off the axis" (limit 35 degrees) or never reached 60; both
  hands had to be quiet together for 0.2 s before anything could start; the
  left hand had to stay within 25 degrees during the twist; and the right
  hand's grip used all four fingers, so a hand with the index out could lose
  its grip mid-twist. Hand roles remove each of these: the roll is measured
  about the user's left-right axis whatever way the palm faces, the left hand
  plays no part, and the right hand's grip uses three fingers only.
- Built as section 2 describes ("Hand roles"; calibration and feedback for
  the roles). The lab page shows each hand's role and state (the left
  "gripping" or "open", the right "on the cube" or "off the cube", with its
  curl and limits), a "Swap hands" switch, the status of both hands at once,
  and a calibration summary for both hands and the roll. The two-hand rule's
  code is gone from the layer-turn path (and from `grip.ts`). Saved hand
  data now says when the hands were swapped.
- Measured on the page's own step with stand-in hands (smoothing on, the
  default feel, 30 frames a second; 6 seeds, both ways, so 12 per cell): the
  left hand grips, the right hand is on the cube and rolls A degrees in D
  seconds, holds, comes back. "Untidy" also turns about 18 degrees off the
  axis; "rough" about 29.

  | Roll | 0.2 s | 0.3 s | 0.45 s | 0.6 s | 0.8 s |
  | --- | --- | --- | --- | --- | --- |
  | 70 degrees, clean | 11/12 | 6/12 | 12/12 | 10/12 | 11/12 |
  | 70 degrees, rough | 7/12 | 9/12 | 6/12 | 7/12 | 9/12 |
  | 80, 90, 110 degrees, clean, untidy or rough | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |

  (shake 2 mm; at 3 mm, and with the hands swapped, the same for 80 and
  more.) Never the wrong way, never two moves for one roll; a move a median
  of 33 to 67 ms after the hand passes 60 degrees, at most about 330. No
  false move in 5.8 minutes, at either shake level or swapped, of: hand over
  hand with the left about all three axes with the right on the cube, the
  left turning the cube with the right still on it, resting, a slow drift,
  waving and then on the cube, putting the right hand on and off the cube
  eight times with a small roll, and the right hand sliding about. R R' R R'
  right down to 0.27 s a half swing; R R, R2 and "120 is still just R" at
  every speed down to 0.2 s.
- The lab page end to end (dev server, a stand-in tracker worker):
  calibration ran its four steps with the new instructions and kept the
  left hand's grip at 0.5 / 0.29, the right hand on the cube at 0.45 /
  0.26, a roll counts at 50 (the stand-in hands rolled 76 and 71) and 35
  off the axis; then R, R2, and a quick R R' ("4 moves: R R2 R R'"); the
  left hand turned the whole cube 175 degrees with the right hand on it:
  no move. After "Swap hands" (kept in the browser) the labels and the ready
  indicator named the other hands, and a roll of the left wrist made a move
  (the cube's B, as the cube had been tipped over). No errors.
- Tests: 209 hand-mode tests (192 before). Rewritten for the roles: the
  detector (20, one hand: both ways, whatever way the hand is held, untidy
  rolls, the off-axis limit as a setting), the pipeline (25: only the left
  hand turns the cube, the right never does, hand over hand with one hand,
  no move while the left turns the cube, sliding, swap, limits passed
  through, the right hand on the cube does not keep the hold), calibration
  (11), the fixtures (16 scripts: 9 rewritten, `together.json` replaced by
  `left-turns-cube.json`, and new ones for R2, R then R', the left hand
  rolling alone, the right hand steering or sliding on the cube, and
  swapped hands). New: "Swap hands" (2), the three-finger curl (3; the
  stand-in hands can now keep the index straight). Removed: the four tests
  of the two-hand rule in `grip.ts`. Edited beyond the roles: the shake test
  said the cube moves exactly 0 degrees in 10 s at 2x; that held only for
  its one noise draw (over 12 draws either hand creeps up to about 1.5
  degrees, with no step over 0.5), so it now checks 6 draws for each hand,
  under 2 degrees at 2x and none at 10x. 18 deliberate breakages: 17 caught
  at once; 1 (the hold kept by the right hand) after its test was added.
- Checks: `npm test` 1,556 passed in 74 files; the 26 Stage 2 test files
  588 passed; `npm run test:slow` 60 passed; `npm run validate` exit 0, all
  83 (4.8 s); `npm run build` passes. The first page of a normal build is
  244.85 kB (77.52 kB gzipped), byte for byte the same as the last commit
  built the same way today; the 245.09 kB recorded before does not match
  today's build of that same commit, and why was not found.

### 2026-12-06 – Learning from real hands, step 1: guided recording (waiting for the owner's two sessions)

- Built as section 2 describes ("Guided recording"): "Record your hands, to
  tune the detector" on /lab/hands, with a choice of session 1 (to tune or
  train on) or session 2 (to test on), Start, Pause / Resume, "Redo the last
  one", Stop, Save and Discard. 54 clips in a fixed order: 20 R, 20 R',
  10 R2, then a minute each of grip, moving the layer hand, resting and
  index-finger flicks. The asks name the other hand when the hands are
  swapped, and "Swap hands", "Calibrate" and the session choice are locked
  while a session runs. Turning the camera off pauses it. Leaving the page
  with clips not saved asks first. Recording files are kept out of git
  (`.gitignore`: `hands-session-*.json` and the 30-second `hands-20….json`).
- Chosen where the owner's words left it open: the clips come in blocks, in
  the order asked (not mixed), so that each ask is predictable and a wrong
  roll is less likely; the "not a twist" minute for moving the hand includes
  lifting it off and putting it back; turning the whole cube with the left
  hand while the right is on it is not one of the four, and can be added as
  a fifth.
- The lab page end to end (dev server, a stand-in tracker worker; the script
  rolled the right wrist in each "Go"): Get ready 3 s then Go 2.5 s for the
  first clip, then 1.5 s and 2.5 s; with the right hand hidden for a whole
  "Go", the same clip came again with "Your right hand was out of view: that
  one again"; Pause held still for 2 s; "Redo the last one" asked for clip 3
  again; Stop kept 3 clips; Save wrote a 0.9 MB file for 15 s of two hands.
  No move was made while recording ("1 moves: R" before and after), and the
  first roll after Stop made one ("2 moves: R R"). No errors. The file read
  back (`parseSession`) and its clips replayed through the pipeline with
  their recorded settings found R in each clip, 333 ms after its "Go".
- Tests: 17 new (`recordingSession.test.ts`): what is asked and in what
  order, how long each part lasts; clips with label, number, times and
  every frame, following on from each other; the out-of-view repeat, and the
  swapped hand; a minute of anything else kept even with the hand out of
  view at times; pause, resume, redo (also after the end and while paused),
  stop; packing to 4 decimals and back; landmarks only in the file; reading
  a file back, and seven ways a broken file is refused with what is wrong.
  No existing test edited. 17 deliberate breakages of the session's logic:
  all 17 caught.
- Checks: `npm test` 1,573 passed in 75 files; the 26 Stage 2 test files 588
  passed; `npm run test:slow` 60 passed; `npm run validate` exit 0, all 83
  (4.7 s); `npm run build` passes, no hand-mode file in the normal build, and
  its first page is unchanged at 244.85 kB (77.52 kB gzipped).
- Next: the owner records session 1 and, separately, session 2, and says
  where the two files are. Then step 2: the rules with limits tuned on
  session 1 against a small trained classifier, both tested on session 2.

### 2026-12-06 – What the owner's two recordings show (before step 2)

- Files (kept out of git): `hands-session-1-2026-12-07T03-27-38-212Z.json`
  (stopped after 31 clips: 20 R, 11 R'; no R2, no "not a twist" minutes) and
  `hands-session-2-2026-12-07T03-39-32-499Z.json` (all 54 clips; started 19 s
  after session 1 was saved). Both read back without error.
- The current detector, replayed with the settings they were recorded with:
  session 1: R 19 of 20 right, 1 missed; R' 0 of 11 (10 came out as R).
  Session 2: R 15 of 20 (3 the wrong way, 2 missed); R' 1 of 20 (19 came out
  as R); R2 8 of 10; no move in the four minutes of anything else.
- Why R' fails, from the hand's roll measured against one fixed pose: the
  owner's R' starts with the wrist already rolled away (about +100 degrees),
  rolls towards the body to about 0, and goes back to +100. The R' itself is
  the same motion as the way back from an R, and getting ready for it is the
  same motion as an R. The detector counts a roll the moment it passes 60
  degrees from where the hand last rested, so getting ready makes an R and
  the R' is taken for coming back. Changing thresholds cannot fix this. The
  owner's calibration also measured only 24 degrees for R' from the resting
  pose, which suggests the wrist cannot roll much further towards the body.
- In the "adjusting the grip" minute the right hand was not in the picture at
  all (only the left hand was tracked, in its usual place), so that minute
  holds no layer-hand data.

### 2026-12-06 – Learning from real hands, step 2: tuned rules against a trained classifier (waiting for the owner's choice)

- Data, as the owner chose (option 2): the new session 1 (fingers off the cube
  between moves; `hands-session-1-2026-12-07T04-01-29-550Z.json`), R 1–10 and
  R' 1–10 to tune or train on, R 11–20 and R' 11–20 to test; session 2's R2
  1–5 and the first 30 s of the moving-the-hand, resting and flicks minutes to
  tune or train on, R2 6–10 and the last 30 s of each to test. A clip counts
  as right when the asked move is made in it (from its "Get ready" to its
  end); every other move in a clip or a minute is a false move. Each session
  is replayed as one stream, frames smoothed as the page smooths them.
- (a) The current rules, every threshold of the roll and of "on the cube"
  tuned on the train half (coordinate descent from 12 starts, seeded), then
  three values put back where the tuned ones broke the synthetic fixtures
  (quick R R R' and R then R'): the half turn at 150 degrees within 1 s,
  "back" within 25 degrees, 100 ms between moves, and a roll within 600 ms.
  Result: on the cube at curl 0.35 (off at 0.25) after 66 ms; ready at once,
  with the hand counting as still below 180 degrees a second; a roll starts at
  20 degrees and counts at 55; off its axis up to 120 degrees (in effect no
  limit).
- (b) A 23-16-3 network (435 weights): the hand's roll over the last half
  second in 50 ms steps, its turn off the axis, the three fingers' curl over
  the last 0.4 s; trained on frames labelled from the asked move at its
  fastest 300 ms; a move when R or R' passes a threshold, with waiting times
  and the half turn tuned on the train half like (a). Three seeds; also a
  23-4-3 network.
- Test half (25 clips: 10 R, 10 R', 5 R2; 1.5 minutes of no layer turns):

  | | Clips with their move | Missed | Wrong way | False moves (of them in the 1.5 min) |
  | --- | --- | --- | --- | --- |
  | The detector as it ran | 12 | 8 | 5 | 6 (0) |
  | (a) tuned rules | 24 | 0 | 1 | 1 (0) |
  | (b) classifier, best of 6 runs | 22 | 1 | 2 | 3 (1) |
  | (b) classifier, worst of 6 runs | 21 | 0 | 4 | 9 (4) |

  The classifier got there only by allowing no move the other way for 1.6 s
  after a move, which would stop a quick R R'. Train half: (a) 25 of 25 and
  no false move. With the halves swapped, (a) tuned again on the other half
  also got all 25 of the first half, and the first tuned set did too. On R
  clips used for nothing else (fingers on, the earlier recordings): old
  session 2, 17 of 20 and no false move (before: 15, 3 the wrong way); the
  first session 1, 20 of 20 and one extra move (before: 19).
- All 16 synthetic fixtures give their expected moves with the set in (a).
- Recommended: (a). Not applied: the defaults in `config.ts` and what
  calibration sets (the roll that counts, the limit off the axis) are
  unchanged until the owner says so. The comparison scripts are in the
  session's scratch folder (`s33-*.ts`).

### 2026-12-06 – Learning from real hands: the tuned defaults applied, the "quicker" hint, `npm run hands:eval` (committed and pushed 2026-12-06)

- The owner chose (a) (section 1). `config.ts`: the layer hand's limits and
  the roll's settings as tuned (section 2). Calibration sets neither the roll
  that counts nor the off-axis limit any more; it still measures the rolls
  and the page shows them.
- Found while building the evaluation: the owner's saved calibration had
  kept the then-default layer limits (0.45 / 0.3) because it could not see
  the hand open, and would have overridden the tuned ones on the page. A
  hand's limits now apply only where calibration measured that hand.
- "Twist a little quicker": first built for every roll too slow to count;
  replayed on the owner's sessions it came up 11 times in the 40
  fingers-off clips and 53 times in the old session, nearly all one to three
  seconds after a move (the hand going back). Now not within 3 s of a move:
  none on the fingers-off session, 20 on the old one (made with the fingers
  on the cube throughout, where the hand often goes back slowly later).
- `npm run hands:eval -- <files>` (README): the new session 1, defaults now:
  39 of 40 (one R the wrong way), 1 false move, no hint. The old session 2:
  R 17 of 20, R' 14 of 20 (made the old way), R2 10 of 10, 3 false moves (2
  in 4.3 minutes of no layer turns, both while moving the hand).
- Measured with stand-in hands through the whole pipeline: a roll now counts
  from about 85 to 90 degrees (out in 0.2 to 0.45 s), against 70 to 75
  before.
- Tests: twist.test.ts, 5 edited (rules first tested with the settings
  before tuning now say so: the waving, leaving-the-cube, slow-half-turn,
  time-limit and already-rolling cases; the waving case also checks the new
  defaults make no move; the already-rolling case checks the hint) and 4
  new (the hint once, either way; none for a short slow roll, a slow turn
  about another axis, or the hand going back after a move). calibration.test.ts,
  5 edited and 1 new (the roll is measured but not set; limits only where
  measured; an old saved calibration with the roll's settings still loads).
  evaluate.test.ts, 6 new.
- Checks: `npm test` 1,580 of 1,581 in the full run (the 7x7 starter
  problem's validator test timed out at 5.02 s of 5; 65 of 65 run alone);
  `npm run test:slow` 60; `npm run validate` exit 0, all 83 (4.7 s); `npm run
  build` passes, no hand-mode file in it, first page 244.85 kB.

### 2026-12-06 – M2.5 Part C: the live layer and the move highlight (waiting for the owner's camera check)

- `CubeScene.ts` / `Cube3D.tsx`: previewLayer(face, angle) and
  highlightLayer(face, ms), as approved (section 2). Pixel-for-pixel: before
  and after builds, 9 canvas shots (two problem pages loaded, after R U F',
  dragged, after Reset view; the lab page) are identical files.
- `LabHandsPage.tsx`: the live layer (the face on the user's right, as R
  maps to it with the cube turned) and the highlight when a move lands.
- `twist.ts`, found while checking the live layer in the browser:
  - the live layer is scaled to the wrist (section 2) and is not shown while
    the hand goes back to rest after a roll (`settling`); before, the slow
    start of a roll moved the starting point, so the layer wobbled about
    30 degrees each way after every move;
  - a bug from the tuned settings: a hand resting between the start of a
    roll (20) and "back" (25) from where the last roll was measured started
    a roll again every 0.6 s, for good, and 3 s after a move said "Twist a
    little quicker" each time while resting. Now, after a roll that made no
    move, with the hand still, the next is measured from there. Two broader
    versions (from wherever the hand stops; from where it is back, still or
    not) made many moves the wrong way on the old session 2 and were
    dropped.
  - `npm run hands:eval`: unchanged on both tuning sessions (39 of 40, 1
    false move; 41 of 50, 3 false moves) and on the first session 1 (22 of
    31, 3 false); "quicker" hints 20 -> 18 and 9 -> 6 there, 0 on the new
    session 1.
- Browser check (stand-in hands, scratch script): a quick 45-degree roll
  turns the layer about 30 degrees and it springs back, no move; a quick
  110-degree roll makes R, its layer lit about 0.1 s after and back to
  normal by 0.4 s; a slow roll gives "Twist a little quicker" and no move.
- Known: if the hand stops part way (the layer springs back) and then goes
  back, the layer dips about 10 degrees the other way; a slow roll back
  after a slow roll gives the hint a second time.
- Tests: twist.test.ts, 3 edited (the live layer's angle: scaled, and the
  new after-move rule; the whole-roll case now allows up to a quarter turn)
  and 3 new (a short roll's return not shown the other way; after a move,
  nothing until the hand keeps still; the resting loop, which fails on the
  code before).
- Checks: `npm test` 1,584 of 1,584; `npm run test:slow` 60; `npm run
  validate` exit 0, all 83 (4.7 s); `npm run build` passes, no hand-mode
  code in it, first page 244.86 kB.

### 2026-12-13 – Merged into main, off by default

- At the owner's instruction: Part C committed (212518c; the owner's check on
  camera is still to come), main merged into hand-mode without conflicts, and
  hand-mode merged into main through a pull request. Hand mode stays out of
  every build not made with `VITE_HANDMODE=1`; the workflow's check for its
  files now guards main's own copy of it.
- Under a site path: a build with the flag and `BASE_PATH=/CubicsCode`, served
  as GitHub Pages serves it, opened in Chrome: the page opens directly and
  from the nav, the worker, the WebAssembly and the model load from
  `/CubicsCode/assets/`, the camera runs (Chrome's test picture, no hands),
  nothing is asked for from another site, no errors.
- README: a "Hand mode (experimental)" section, with a place for a demo GIF.
- Checks: `npm test` 1,590 passed; `npm run validate` exit 0, all 83; `npm run
  build` passes, no hand-mode file in it.
