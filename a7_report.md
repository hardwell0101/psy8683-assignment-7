# Assignment 7 report: helping task

Hedayatullah Hakimi, PSY 8683. Specification: `spec.md` (tag `spec-v1`,
then four `spec-change:` commits after Noah's review). Checker:
`check_a7.py`. Predictions: `predictions.md` (commit `8da1729`, before the
first Run-mode run).

## 1. Runs

Runs 1 and 2 were served by `serve.py` on this MacBook (Apple M5 Pro) and done
in a Chrome 158 guest window, full screen on the built-in screen set to
60 Hz (confirmed: macOS reported 60 fps for the built-in screen; the frame
logs show a mean interval of 16.667 ms).

| Folder | Participant | Condition | Build | Rounds | Verdicts |
|---|---|---|---|---|---|
| `data/p01_quiet_b30bcfc9` | 1 | quiet: nothing else open | `8da1729` | 60/60 | 43 PASS, 2 FAIL, 2 PILOT |
| `data/p02_quiet_51320e0b` | 2 | muted video: YouTube in Safari on the external 120 Hz monitor | `8466d03` | 60/60 | 43 PASS, 2 FAIL, 2 PILOT |
| `data/p03_naive_0ab4aa8c` | 3 | naive: Dulhan, his Windows computer (received after the deadline) | copy of `8da1729` | 60/60 | 39 PASS, 6 FAIL, 2 PILOT |

Run 2 is the muted-video run. The run label was left at the form's
default, "quiet", by mistake; `run_note.md` in its folder says so and the
data files were not changed. The task code is the same in both builds
(`git diff 8da1729 8466d03 -- experiment` is empty).

Each folder holds the checker's first output on that run
(`check_output.txt`). Run 1's was committed with the `first-run:` prefix
(`8466d03`) before anything was changed.

## 2. Verification matrix

Full matrix with evidence: `verification_matrix.csv`
(`python3 check_a7.py data/*/ --matrix verification_matrix.csv`).

| Properties | Run 1 (quiet) | Run 2 (video) | Run 3 (naive, late) |
|---|---|---|---|
| D1-D6 (design, seeded list) | PASS | PASS | PASS |
| Q1-Q3, Q5-Q7 (order, ranges, ratings, outcome, typing, post-emotion) | PASS | PASS | PASS, except Q5 FAIL |
| Q4 (1250 ms announcement) | FAIL | FAIL | FAIL |
| Q8, Q9 (breaks; retained materials) | PILOT | PILOT | PILOT |
| O1-O28 (output columns and frame log format) | PASS | PASS | PASS, except O24, O26 FAIL |
| I1-I3 (frame log coverage, late intervals, one clock) | PASS | PASS | PASS, except I2 FAIL |
| I4 (achieved timing at 60 Hz) | FAIL | FAIL | FAIL |

UNDETERMINED: none on any run. Run 3 is described in section 10.

## 3. The two FAILs: review

Q4 and I4 fail for one reason. The spec (I4) says to flag any timing
deviation over one nominal frame for review; the checker reports those as
FAIL.

| | Run 1 | Run 2 |
|---|---|---|
| Announcements lasting 75 frames | 54 | 52 |
| Announcements lasting 76 frames | 6 | 8 |
| Flagged (over 1250 + 16.67 ms) | 5: +16.9 to +18.5 ms | 5: +16.8 to +17.9 ms |
| Achieved, min/median/max | 1249.8 / 1251.0 / 1268.5 ms | 1249.7 / 1251.1 / 1267.9 ms |

Cause: the 1250 ms is a jsPsych software timer (`trial_duration: 1250`,
`experiment_fyp.js`, before `8e21fc5`), not a frame count. The browser can only
change the screen on a frame. When the timer ends right at a frame
boundary, a small timer delay moves the change to the next frame, so the
announcement shows for 76 frames instead of 75. The measured excess
beyond one frame (0.1 to 1.8 ms) is the spread in when frame callbacks
run.

Review decision (Hakimi): fix the build, but do not redo the runs.
`8e21fc5` `fix:` counts the 1250 ms from the announcement's onset frame
and ends the timer half a frame early, so the next screen is drawn on the
frame at 1250 ms. Runs 1 and 2 (and the naive tester's copy) use the
build before the fix, so their Q4 and I4 FAILs stand as recorded. The fix
was checked on an autopilot test run only: run p904 on build `8e21fc5`
in headless Chrome at 60 Hz (`tests/dev-verified/p904_other_50a269cb`,
driven by `tests/drive_headless.mjs`) gave 45 PASS, 0 FAIL, 2 PILOT. All
60 announcements lasted 75 frames: 1249.1 / 1250.2 / 1251.0 ms
(min/median/max), none beyond one frame. Synthetic key events, so this
is test evidence, not Run-mode data.

## 4. PILOT items

- **Q8** (breaks after rounds 15, 30 and 45 are self-paced, end with a new
  Space press and keep the same partner): break markers PASS in D6 and O7
  on both runs. Watched during Runs 1-2 (Hakimi): each break waited for
  a new Space press, and the task went on with the same partner, D.J.
- **Q9** (same images and partner-focused instructions; no second
  partner, investment choice, liking question or outcome count): watched
  during Runs 1-2 (Hakimi): the screens looked right, with the same images,
  only D.J., and no extra questions. Watched by the participant, not by a
  second person.
- **Q6 250 ms gate** (spec: verify in build and pilot, since slow entries
  cannot prove it): build, `experiment_fyp.js` line 272 re-enables
  submission 250 ms after each accepted entry. Files: smallest gap between
  entries 305.8 ms (Run 1) and 290.8 ms (Run 2). Fast-entry pilot: not
  done; no run typed faster than the gate, so the gate is shown only by
  the build.

## 5. Build checks named by the checker

- **D4:** `createMainOutcomeSchedule` builds 18 ones and 42 zeros and runs
  one Fisher-Yates shuffle over all 60, with no quotas or run limits.
- **D5:** the shuffle draws from `A7Prng.scheduleStream(seed, participant)`
  (`mulberry32-fy-v1`); the checker regenerates the list and matched both
  runs.
- **I3:** every screen onset is `performance.now()` read when the first
  `requestAnimationFrame` callback after jsPsych draws the screen runs (not
  the callback's frame-start argument, which can come before a key press).
  The hint onset is the first callback after the hint appears. Rating and
  outcome responses are the time a capture-phase Space `keydown` listener
  ran (or `performance.now()` at trial end if no Space came within 50 ms).
  Typing entries are `performance.now()` when an entry is accepted. All are
  one clock, with 0.1 ms resolution in Chrome.

## 6. Fixes

| Commit | Problem | Caught by |
|---|---|---|
| `915cbc9` `fix:` | Round frame logs never closed; onsets could come before the previous Space press | I1, I2, O24; Q1, O22, I3 (autopilot run p902) |
| `10c742f` `fix:` | A round still in progress had a blank late-interval count | O24, I2 (autopilot run p903) |
| `f6f3756` `fix:` (checker) | I1 counted a frame callback in the same 0.1 ms tick as the key press as "after" it | False I1 FAIL on p903 rounds 42 and 49 |
| `fb2325b` `fix:` | The start form preselected the "quiet" label | Reviewing Run 2 (no checker property covers labels) |
| `8e21fc5` `fix:` | About 1 in 10 announcements lasted 76 frames instead of 75 | Q4, I4 on Runs 1 and 2 |

Autopilot runs drive the task with synthetic key events and are kept only
as development evidence (`tests/superseded-dev/`, `tests/dev-verified/`).
Two fixes came after the Run-mode runs: `fb2325b` changes only the start
form, and `8e21fc5` changes when the announcement ends. Neither was
followed by new Run-mode runs.

## 7. Fault files

`make_faults.py data/p01_quiet_b30bcfc9` wrote 46 folders under `faults/`,
each a copy of Run 1 with one deliberate edit (list in
`faults/README.md`). Every one FAILs its target check
(`faults/check_output.txt`). Q4 and I4 already FAIL on Run 1, so for those
two the evidence shows the catch: the Q4 fault adds round 1 at +100.6 ms,
and the I4 fault gives a median frame interval of 50 ms instead of 16.7.

## 8. Timing audit

| | Run 1 quiet | Run 2 video |
|---|---|---|
| Frame intervals logged | 44,917 | 39,639 |
| Median / mean interval | 16.70 / 16.667 ms | 16.70 / 16.667 ms |
| 1st-99th percentile | 15.6-17.7 ms | 15.3-17.8 ms |
| Longest interval | 20.7 ms | 20.8 ms |
| Intervals over 20 ms | 3 | 7 |
| Late intervals (over 25 ms) | 0 | 0 |
| Announcement (target 1250) | 1249.8-1268.5 ms, 5 flagged | 1249.7-1267.9 ms, 5 flagged |
| Hint delay (target 1000) | 999.5, 999.7 ms (2 rounds) | 999.6, 1000.4, 1015.4 ms (3 rounds) |
| Final typing delay (target 50) | 51.3-53.2 ms (42 rounds) | 50.9-53.1 ms (42 rounds) |

In frames: announcements were 75 or 76 frames, the hint 60 or 61 frames,
and the typing end about 3 frames (51-53 ms) after the last entry. The
video made the frame spread slightly wider but caused no late frames on
this computer. The hint appeared in only 2 and 3 rounds because I usually
pressed Space within one second of the outcome; a hint is not required
then.

### Three bins

- **Software-verified** (same clock, from the files): the order of screens
  (Q1, Q7), rating and typing counts, the gaps between typing entries, the
  time from the last entry to the end of typing, and the time between
  frame callbacks, including the announcement and hint delays measured
  from callback to callback.
- **Bounded:** when each screen actually appeared. The logged onset is the
  first frame callback after the screen was drawn; the picture reaches
  the display at a following refresh. With no late intervals, each onset
  is within about one frame (16.7 ms) of the logged time, plus a display
  delay that software cannot see. Key times are likewise bounded by
  keyboard and event delay.
- **Needs hardware:** the true moment the picture appeared (a light sensor
  on the screen) and the true moment a key went down (a timed response
  box or key sensor).

The task shows images (the partner, the HELP and NO HELP outcome images)
and no sound or video. Image onsets are in the bounded bin: the images
are preloaded, so they draw with their screen, and the logged onset is
the frame callback after that screen was drawn, not the moment the image
was lit on the display.

Before running real participants I would check: the screen rate on the
lab computer (the checker's I4), a light-sensor test of one outcome image
against its logged onset, and one watched run for Q8 and Q9.

## 9. Predictions and results

| # | Predicted | Result |
|---|---|---|
| 1 | About 16.7 ms between frames | Right: median 16.70, mean 16.667 ms |
| 2 | Almost all PASS; Q8, Q9 PILOT; least sure about I4 | Mostly right: I4 did FAIL, but from the announcement, not the screen rate; Q4 FAIL was not predicted |
| 3 | Late frames: quiet 0-2, video 5-20 | Quiet right (0); video wrong (0). The video added only a few intervals over 20 ms |
| 4 | Announcement 1250-1267, hint 1000-1017, typing 50-53 ms; none early | Close. Announcement reached 1268.5 (just over one frame). Typing 50.9-53.2. "None early" was wrong by under 1 ms: some announcements and hints were 0.2-0.5 ms early |
| 5 | Naive tester stuck on slider, typing pause, breaks | Partly right (late run): every feeling rating was left at 0; he finished all 60 rounds |
| 6 | Real hands, held keys, slower responses, late frames under video | Responses were slower (median rating time about 1 s) and the hint was rarely needed. No held-key problems showed in the files, and no late frames. New: the one-frame announcement overshoot, and an experimenter error (wrong run label) that no check could see |
| 7 | Three bins as written | Matches section 8 |

## 10. Naive tester

Dulhan (who has not read `spec.md`) ran the task as participant 3, label
`naive`, from a copy of build `8da1729` on his own Windows computer. He
emailed it at 12:11 pm on Dec 4, 11 minutes after the deadline, so it is
not in the `a7-submitted` version; it was added in a later commit, with
the data unchanged (`data/p03_naive_0ab4aa8c/run_note.md`).

Checker: 39 PASS, 6 FAIL, 2 PILOT, 0 UNDETERMINED
(`data/p03_naive_0ab4aa8c/check_output.txt`).

- **Lost frame log (O24, O26, I2 FAIL).** His last screen said two save
  requests failed. Round 27's frame log is missing 119 frames (about 2 s),
  so its late-interval count (O24) no longer matches the log. The checker
  caught it; all 60 round records are complete.
- **Late frames (Q4, Q5, I4 FAIL).** 1,486 late frame intervals (over
  25 ms), against 0 in Runs 1 and 2. The browser reported itself as an
  Electron app ("T3CodeBeta", Chrome 152) on Windows, not Chrome.
  Announcements reached 1385.5 ms (24 beyond one frame) and four hints
  came 16.7 to 31.0 ms late. This is the machine check listed in section 8.
- **Feeling ratings all 0.** All 120 feeling ratings are 0, the slider's
  start value; expectancy ratings varied (20 to 50). The build accepts a
  rating once the slider gets a `pointerdown`, so clicking the handle where
  it starts submits 0 without choosing a value. This matches prediction 5
  (trouble with the slider). Q3's deliberate-selection control is a pilot
  item, and this run shows that a click on the handle passes it.

## 11. Limits

- Two of my own runs in Chrome on one Mac, and one late naive run in an
  Electron browser on Windows. Other
  browsers and screens are not covered.
- Run 2's video condition is recorded only in the run note; the files
  cannot show it.
- Q8, Q9 and the fast-entry side of the typing gate rest on watching runs,
  not on files.
- The announcement fix (`8e21fc5`) is tested only on a synthetic test run,
  not on a Run-mode run.
