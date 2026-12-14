# Third-party files used by hand mode

## hand_landmarker.task

Google MediaPipe Hand Landmarker model bundle (a palm detector and a hand
landmark model), unmodified.

- Downloaded on 2026-12-01 from
  `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`
- 7,819,105 bytes, SHA-256
  `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`
  (the same as the copy Google's guide links to on Hugging Face,
  `litert-community/MediaPipe-HandLandmarker-Full`).
- License: Apache License, Version 2.0. Google's model card, "Model Card Hand
  Tracking (Lite_Full) with Fairness Oct 2021", page 2, says "LICENSED UNDER
  Apache License, Version 2.0". The license text is in
  `LICENSE-Apache-2.0.txt` beside this file (from apache.org).
- The model card also says: "Any form of surveillance or identity recognition
  is explicitly out of scope and not enabled by this technology." Hand mode
  uses it only to read hand poses as cube moves, in the user's own browser.

## The tracking library

`@mediapipe/tasks-vision` 1.2.3 (npm), whose WebAssembly runtime the build
copies from the package. Its `package.json` gives the license as Apache-2.0;
the package ships no license file of its own.
