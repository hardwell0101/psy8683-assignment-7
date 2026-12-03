# Helping task specification

Hedayatullah Hakimi | Assignment 7 | November 13, 2026

## 1. Methods

**M1.** In one computer session, participants complete 60 rounds with one simulated partner, D.J. The partner helps exactly 18 times and does not help 42 times, shuffled across the session for each participant. The cover story presents these as decisions from an earlier participant. The help count is not disclosed.

**M2.** Each round begins with "Next trial starting..." for 1.25 seconds, then follows this order: expected chance of help, feelings toward the partner, outcome, typing if no help, then feelings again. Expectations range from 0 to 100%. Emotions range from -100, very negative, through 0, neutral, to 100, very positive. No-help rounds require typing `1` and pressing Space 20 times. Thus, the second emotion rating includes typing effort and delay.

**M3.** Ratings are self-paced. Participants select a slider value and press Space. Breaks follow rounds 15, 30 and 45. Instructions, examples and practice remain before the main task. Questionnaires, recruitment, credit, closing questions, debriefing and analyses are outside this audit, as are detailed practice procedures.

**M4.** Save the planned outcomes, responses and software timestamps. The outcome hint appears after one second, but Space can continue earlier. Typing submissions have a 250 ms safeguard, with a 50 ms transition after the last entry. Q4-Q6 define these rules. Overall completion time is self-paced, not a fixed target.

## 2. Properties

Verification: **C** = file checker, **P** = human pilot, **B** = inspect build. Missing evidence means UNDETERMINED. Observations receive PILOT, not a file-based PASS.

### Design

| ID | Requirement | Check |
|---|---|---|
| D1 | Exactly 60 main rows, numbered 1-60 without duplicates. | C |
| D2 | Partner is `DJ` throughout. | C |
| D3 | Outcomes are 18 help and 42 no help. | C |
| D4 | Shuffle all 60 outcomes per participant. No block quotas, run-length limits or independent 30% draws. | B; C for counts |
| D5 | Proposed: participant number and seed reproduce the list with the same generator version. Practice cannot alter it. Different participants initiate separate shuffles; uniqueness is not guaranteed. | B; C on repeated generation |
| D6 | Break markers occur after 15, 30 and 45 only. | C |

### Presentation

Use a 60 Hz display for the class timing audit: one nominal frame is 1000/60 ms. Frame equivalents below describe intended durations; they do not claim that browser timers achieve exact frames. Measure achieved timing under I4.

| ID | Requirement | Check |
|---|---|---|
| Q1 | Follow M2's order. Both starting ratings must precede the outcome. | C, P |
| Q2 | Integer scales match M2. Both emotion prompts read "Please rate your EMOTIONS about this person right now." | C ranges; P, B wording |
| Q3 | Rating windows start at software screen onset and end at accepted Space. Require deliberate slider selection, allowing the midpoint. No deadline. Held Space cannot submit the next screen. RT is response time minus onset. | C times; P, B controls |
| Q4 | Before every main round, including the first, show "Next trial starting..." for 1250 ms, equivalent to 75 frames. Ignore keys, then replace it with the expectation screen. | C timing; P, B appearance/controls |
| Q5 | Help/no-help image and outcome message match the planned outcome. A new Space press ends the screen immediately, with no deadline. Reveal "Press SPACEBAR to continue" 1000 ms of elapsed clock time after the outcome screen's onset (O19) if still on screen; 60 frames is the 60 Hz equivalent, not the timer. This is a hint delay, not a response lock. | C timing; P, B appearance/controls |
| Q6 | No help requires 20 valid `1` + Space entries; help skips typing. The first entry can be submitted immediately. After each accepted entry 1-19, clear the box and block another submission for 250 ms, measured from that accepted Space. Typing a new `1` during the pause is allowed. Wrong text, paste and held-key repeats do not count. After entry 20, stop accepting input and end typing after 50 ms (3 frames). The 250 ms gate uses elapsed time, not frame count. | C counts/spacing; P, B controls/gate |
| Q7 | Post-emotion starts after outcome continuation on help rounds, or after typing exits, including Q6's final 50 ms, on no-help rounds. | C, P |
| Q8 | Breaks follow post-emotion submission, are self-paced, end with new Space and retain the partner. | P, B; C markers |
| Q9 | Retain established images and partner-focused instructions. No second partner, investment choice, liking question or disclosure of the outcome count. | P, B |

### Output

Proposed files:
- `trials.csv`: O1 and O3-O7, one row per planned round.
- `rounds.csv`: O1-O25 and O28, one row per started round, including incomplete rounds.
- `frames.csv`: O1-O4 and O26-O27, one row per recorded callback.

All times use one monotonic session clock in milliseconds. Missing scalar values are empty fields. Rating arrays contain exactly three entries ordered expectation, pre-emotion, post-emotion; missing entries are JSON `null`. O28 has a variable length. CSV quoting preserves arrays.

For every O property, **C** checks presence, type, range and relationships; **B** checks its source. Controlled **P** responses check recorded answers.

| ID | Column | Values and source |
|---|---|---|
| O1 | participant_number | Every row: positive integer entered for testing, not SONA ID. |
| O2 | run_id | Every round/frame row: unique startup identifier; new on restart. |
| O3 | seed | Every row: generator input integer 0-4294967295. |
| O4 | trial_index | Every row: main round 1-60; repeats on frame rows. |
| O5 | partner_id | Every list/round row: assigned `DJ`. |
| O6 | planned_help | Every list/round row: 0/1 from generated list. |
| O7 | break_after | Every list/round row: 1 after 15/30/45, otherwise 0. |
| O8 | presented_help | Round: display branch 0/1, blank until shown; equals O6. |
| O9 | expectancy | Round: submitted integer 0-100, otherwise blank. |
| O10 | emotion_pre | Round: submitted integer -100 to 100, otherwise blank. |
| O11 | emotion_post | Round: submitted integer -100 to 100, otherwise blank. |
| O12 | typing_entries | Every round: accepted-entry count 0-20. Complete no-help = 20; help = 0. |
| O13 | completed | Every round: 0 until post-emotion submission, then 1. |
| O14 | trial_onset_ms | Every round: software onset of "Next trial starting...". |
| O15 | trial_offset_ms | Round: post-emotion response time, blank until complete. |
| O16 | rating_onsets_ms | Every round: array of software screen-onset times. |
| O17 | rating_responses_ms | Every round: array of accepted Space-processing times. |
| O18 | rating_rts_ms | Every round: array O17 minus O16, null if unsubmitted. All times are stored as recorded, never rounded; the 0.001 ms tolerance only allows for floating-point arithmetic when the difference is recomputed. |
| O19 | outcome_onset_ms | Round: outcome screen's software onset, otherwise blank. |
| O20 | outcome_response_ms | Round: accepted continuation time, otherwise blank. |
| O21 | hint_onset_ms | Round: hint's software onset; blank if never shown. |
| O22 | typing_onset_ms | Round: first entry-screen onset; blank if typing never started. |
| O23 | typing_offset_ms | Round: typing routine's exit time after the final 50 ms transition; otherwise blank. |
| O24 | late_frame_intervals | Round: nonnegative count from I2; blank without timing evidence. |
| O25 | nominal_frame_ms | Every round: 1000/60 ms for this audit. |
| O26 | frame_index | Frame rows: consecutive callback index starting at 0 per round. |
| O27 | frame_time_ms | Frame rows: same-clock callback time, strictly increasing per round. |
| O28 | typing_submit_ms | Every round: ordered JSON array of accepted Space-processing times, length O12. Empty `[]` if none; preserve partial entries. |

Times must be finite and nonnegative. Completed rounds require all three ratings. O28 times must fall within the typing window, with gaps at least 250 ms; O23 must be at least 50 ms after the final entry. Keep original exports. Never invent missing values in older data.

### Instrumentation

- **I1.** Record frame callbacks from the first round screen through the first callback at/after post-emotion submission. Exclude practice, instructions and breaks. Keep available records for interrupted rounds. **C, B.**
- **I2.** Count consecutive intervals strictly longer than 1.5 × nominal_frame_ms within each round. O24 must equal this count; summed counts must match the frame log. Never count across rounds. **C.**
- **I3.** Every onset (O14, O16, O19, O21, O22) and frame time (O27) is performance.now() read when the first requestAnimationFrame callback after the screen is placed on the page runs: a callback time, not the drawing request and not a measured display change. Response times (O17, O20, O28) are performance.now() when the accepted key press is processed; O23 is when the typing routine exits. Software timestamps alone do not establish physical onset. **B; C for arithmetic/order.**
- **I4.** Keep quiet and muted-video audit runs at 60 Hz. Report achieved announcement duration (O16[0] minus O14), hint delay (O21 minus O19, when shown), and final typing delay (O23 minus last O28). Targets are 1250, 1000 and 50 ms. Report deviations in milliseconds and nominal frames; flag deviations over one nominal frame for review. No hint is required after an early continuation. Verify the 250 ms gate in the build and pilot, since slow submissions alone cannot prove it. Classify timing as software-verified, bounded, or requiring hardware. **C, P, B.**

## 3. Traceability

| Methods | Properties |
|---|---|
| M1: session, partner, counts and shuffled outcomes | D1-D5; Q9; O1-O8 |
| M2: sequence, scales, typing and post-typing emotion | Q1-Q7; O9-O23, O28 |
| M3: self-paced controls, breaks and retained materials | D6; Q3, Q8-Q9 |
| M4: recording and timing rules | Q4-Q7; O1-O28; I1-I4 |

D5, output names/formats, run IDs, partial records, arithmetic tolerance, the 60 Hz audit setting and instrumentation are implementation choices. M3 explicitly excludes the larger study and detailed practice from verification.

Design sources: October 16 and 23 meetings, October 26-27 advisor decisions, and the November 12 FYP draft. The later 18/42 decision replaces independent 30% draws. Q4-Q6 retain the original task timing, as requested in the October 23 task checklist. Exact values were recovered from the archived Study 3 reference (`experiment_study3.js`: `fixation_screen`, `outcome_screen`, `typing_task`), not verified in the current production build.

## 4. Revision log

November 13, draft: documented the agreed task and proposed recording fields; shortened for review. Resolved Q4-Q6 from the October 23 preservation decision and archived reference. Updated M2/M4, Q7, O14/O23, added O28, and defined the 60 Hz audit to make those timings checkable. No build or data changes. Timing values remain intended requirements until tested.


December 2, Q5 (spec-change): the hint delay is now defined as 1000 ms of elapsed clock time from the outcome screen's onset (O19); "60 frames" is only its 60 Hz equivalent. Why: "after 1000 ms (60 frames)" allowed both a clock timer and a frame counter, and they differ whenever a frame is late or the display is not 60 Hz. Found by: Noah Schwartz's peer review (entry on Q5). The build already uses a clock timer (setTimeout from the outcome screen), so nothing in the build changes. Data affected: none; no Run-mode data had been collected.

December 2, O18 (spec-change): stored times are never rounded; the 0.001 ms tolerance applies only to floating-point arithmetic when RT is recomputed from the stored onset and response. Why: "Arithmetic tolerance 0.001 ms" did not say whether a build may round stored times to 0.001 ms, which would hide differences of that size. Found by: Noah Schwartz's peer review (entry on O18). The build stores performance.now() values as recorded. Data affected: none; no Run-mode data had been collected.

December 2, I3 (spec-change): I3 now names the moment each timestamp marks. Onsets and frame times are performance.now() read when the first requestAnimationFrame callback after the screen is on the page runs; responses are performance.now() when the accepted key press is processed. Why: I3 only asked to document the meaning, so a build stamping the drawing request and a build stamping the callback would both satisfy it. Found by: Noah Schwartz's peer review (entry on I3), and the checker on an autopilot test run, which showed that the callback's own timestamp argument (the frame's start time) can fall before a key press handled in that frame (fix 915cbc9). Data affected: none; no Run-mode data had been collected.

December 2, D4 (no change): Noah's two builds were an unrestricted shuffle of all 60 outcomes and a shuffle redrawn whenever three identical outcomes appear in a row. D4 already says "No block quotas, run-length limits or independent 30% draws", which rules out the second build, so D4 stays as written.

December 2, Q3 (no change): Noah's two builds were one that accepts the slider value as soon as it is set and one that waits for a Space press to confirm it. Q3 already says the rating window ends at the accepted Space and requires a deliberate slider selection, which rules out the first build, so Q3 stays as written.
