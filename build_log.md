# Build log

What was done and when, in order. Commit hashes refer to this repository.

## 2026-11-13: specification

- Wrote `spec.md` for the helping task from my first-year project: methods
  paragraph, D/Q/O/I properties, traceability and revision log. Timing values
  in Q4-Q6 came from the original task (Study 3 reference file).
- Emailed `spec.md` to my peer reviewer, Noah Schwartz, at 9:46 PM.
- The repository and the `spec-v1` tag did not exist yet; see 2026-12-01.

## 2026-11-16 and 2026-11-22: peer review

- Submitted my review of Kiersten Gentry's specification on Canvas (Nov 16).
- Received Noah's review of my specification (Nov 22): five entries, on D4,
  Q3, Q5, O18 and I3. Responses are in the revision log of `spec.md`.

## 2026-12-01: repository

- `e94c744` committed the existing task build unchanged, copied from the
  first-year project's local source (last edited 2026-10-27; identical to the
  files used to prepare the hosted study). Hosted collection builds, review
  logs and all participant data were left out.
- `cbac1b4` added `spec.md` exactly as emailed on Nov 13, and tagged it
  `spec-v1`. The tag is late: it was created on Dec 1, not Nov 13. No commit
  or tag date was changed.

## 2026-12-02: build to spec-v1

- Read the build against spec-v1. It already matched Q4 (1250 ms
  announcement), Q5 (hint after 1000 ms, Space ends the screen), Q6 (250 ms
  typing gate, 50 ms exit) and Q7. It did not meet D5 (unseeded shuffle) and
  wrote none of the O columns or the frame log.
- `eeafa6e` `pre-handoff:` before any AI-assisted edit to the experiment.
- `6cc124d` seeded schedule (`a7_prng.js`), recorder (`a7_recorder.js`),
  start form, local save server (`serve.py`). Runs stop after round 60
  (closing questions are outside the spec, M3).
- `9518b92` `instrument:` frame-interval logger (`a7_frames.js`).
- `55f9b36` checker (`check_a7.py`) and README.
- Tested with `tests/autopilot.js`, which drives the task with synthetic key
  events (development only, never Run-mode data). In the hidden app browser
  pane the browser drew about one frame per second; the checker flagged the
  onsets (Q3, Q4 FAIL), and the test was repeated with the pane visible.
- `4d1ccd9` kept the checker's first output on an autopilot run
  (`tests/superseded-dev/`): 9 FAIL, two of them recorder bugs.
- `915cbc9` `fix:` round frame logs never closed (I1, I2, O24); onsets could
  precede the previous Space press (Q1, O22, I3).
- `10c742f` `fix:` a round still in progress had saved frames but a blank
  late-interval count (O24, I2 on the running round of autopilot run p903).
- `9ad6d67` fault generator (`make_faults.py`), tested on an autopilot run:
  all 46 faults FAIL their target. Its first I4 fault passed on a 120 Hz
  source (halving a 120 Hz log looks like 60 Hz) and was changed.
- Full 60-round autopilot run p903 on build 915cbc9 (`tests/dev-verified/`):
  announcement 1246-1266 ms, hint 998-1009 ms, final typing delay 50-53 ms.
- `f6f3756` `fix:` checker I1 counted a frame callback that shared the key
  press's 0.1 ms clock tick as "after" it (rounds 42, 49). After the fix:
  44 PASS, 1 FAIL (I4: the display ran at 120 Hz), 2 PILOT.

## 2026-12-02: responses to the peer review

I decided how to answer each of Noah's five entries; the wording was
drafted with AI help.
- `4f44f1e` `spec-change:` Q5 hint delay is clock time from the outcome
  onset; 60 frames is only the 60 Hz equivalent.
- `a0dd560` `spec-change:` O18 stored times are never rounded.
- `24275d9` `spec-change:` I3 names what each timestamp marks.
- `e93851f` `spec-change:` D4 and Q3 kept as written; the revision log says
  why.
- Decided to keep the 60 Hz audit setting: the built-in screen will be set
  to 60 Hz for the Run-mode runs.

## Still to do

- Predictions (`predictions-a7:`) before the first Run-mode run.
- Runs: two participant numbers (quiet and muted video, at 60 Hz) and one
  naive tester.
- `first-run:` checker output on those runs, then fixes, faults, report.

## AI-use note

(To be written by Hakimi.)
