# Review evidence

Prototype: Опора 0.1. Captures contain explicitly labelled synthetic geometry, not claimed CV predictions on a real athlete.

Checks executed: 10 Vitest cases, 4 Playwright scenarios, TypeScript/Vite production build. Real MediaPipe inference was exercised on the official pose test image; upload inference used an empty-scene WebM; camera lifecycle used Chromium's fake capture device. No real-person exercise accuracy benchmark was run.

Screenshot sizes: desktop 1440px, mobile 390px. Captures taken at scroll top. Local images are authored browser captures of this application.

Mechanical design detector: one run, no findings.

Independent finish review: fix, then ship. Mobile overlay control received an explicit accessible name; opening comparison now synchronizes selected repetition with playback. Follow-up review scored both findings resolved. This verdict covers those UI findings and supplied captures, not medical validity or unseen device behavior.


## Camera preparation and grouped evidence update

- Inspected updated 1440px report/comparison and 390px report/camera setup captures.
- Moved the sole framing status above the image after the first mobile review;
  compact camera header removes disabled upload actions while filming.
- Camera screenshot uses Chromium's virtual camera and stubbed pose inference.
  It is UI verification, not a photograph of a workout or evidence of accuracy.
- Comparison capture is explicitly synthetic. Real video controls are separately
  exercised with generated counter video in the comparison browser test.
- Manual detector ran once over the changed UI. Its output included advisory
  documentation mismatches for literal colors and sizes (including existing
  CSS); this pass does not claim complete design-token normalization.
- New components keep the existing palette and native labelled controls.
- No physical mobile-device test and no real exercise benchmark completed.
