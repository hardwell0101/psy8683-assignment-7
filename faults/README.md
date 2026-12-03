# Fault files

Made by `make_faults.py` from `data/p01_quiet_b30bcfc9`. Each folder is a copy of that run with one deliberate edit. `python3 check_a7.py faults/*/` should FAIL the listed check on every folder.

| Folder | What was changed | Check that must FAIL | Source verdict | Fault verdict |
|---|---|---|---|---|
| `D1_missing-planned-round` | deleted the last row of trials.csv (59 planned rounds) | D1 | PASS | FAIL |
| `D2_other-partner` | trials.csv round 10: partner_id DJ -> ZI | D2 | PASS | FAIL |
| `D3_nineteen-help` | trials.csv round 1: planned_help 0 -> 1 (19 help, 41 no help) | D3 | PASS | FAIL |
| `D4_seventeen-help` | trials.csv round 2: planned_help 1 -> 0 (17 help, 43 no help) | D4 | PASS | FAIL |
| `D5_order-not-from-seed` | trials.csv rounds 1 and 2: swapped planned_help (counts unchanged, order no longer what the seed produces) | D5 | PASS | FAIL |
| `D6_break-moved` | trials.csv: break marker moved from after round 30 to after round 31 | D6 | PASS | FAIL |
| `Q1_pre-emotion-too-early` | round 1: pre-emotion onset set 5 ms before the expectation response | Q1 | PASS | FAIL |
| `Q2_expectancy-101` | round 1: expectancy 101 | Q2 | PASS | FAIL |
| `Q3_response-before-onset` | round 1: pre-emotion response 3 ms before its onset (RT updated to match) | Q3 | PASS | FAIL |
| `Q4_announcement-1350ms` | round 1: announcement onset moved 100 ms earlier (1350 ms announcement) | Q4 | FAIL | FAIL |
| `Q5_hint-1100ms` | round 11: hint shown 1100 ms after outcome onset | Q5 | PASS | FAIL |
| `Q6_typing-gap-200ms` | round 1: typing entry 6 only 200 ms after entry 5 | Q6 | PASS | FAIL |
| `Q7_post-emotion-before-typing-end` | round 1: post-emotion onset 10 ms before typing ended | Q7 | PASS | FAIL |
| `O1_participant-changes` | rounds.csv round 1: participant_number '1' -> '99' | O1 | PASS | FAIL |
| `O2_run-id-changes` | frames.csv row 11: different run_id | O2 | PASS | FAIL |
| `O3_seed-changes` | rounds.csv round 1: seed '8683' -> '1' | O3 | PASS | FAIL |
| `O4_duplicate-round` | rounds.csv: second row has the same trial_index as the first | O4 | PASS | FAIL |
| `O5_partner-id-zi` | rounds.csv round 1: partner_id 'DJ' -> 'ZI' | O5 | PASS | FAIL |
| `O6_planned-help-mismatch` | rounds.csv round 1: planned_help '0' -> '1' | O6 | PASS | FAIL |
| `O7_break-flag-round-16` | rounds.csv round 16: break_after '0' -> '1' | O7 | PASS | FAIL |
| `O8_presented-help-flipped` | round 1: presented_help differs from planned_help | O8 | PASS | FAIL |
| `O9_expectancy-not-integer` | rounds.csv round 1: expectancy '89' -> '55.5' | O9 | PASS | FAIL |
| `O10_emotion-pre-missing` | rounds.csv round 1: emotion_pre '82' -> '' | O10 | PASS | FAIL |
| `O11_emotion-post-minus-101` | rounds.csv round 1: emotion_post '-44' -> '-101' | O11 | PASS | FAIL |
| `O12_typing-entries-19` | round 1: typing_entries 19 on a completed no-help round | O12 | PASS | FAIL |
| `O13_completed-flag-0` | rounds.csv round 1: completed '1' -> '0' | O13 | PASS | FAIL |
| `O14_trial-onset-missing` | rounds.csv round 1: trial_onset_ms '62199.59999996424' -> '' | O14 | PASS | FAIL |
| `O15_trial-offset-off` | round 1: trial_offset_ms 7 ms after the post-emotion response | O15 | PASS | FAIL |
| `O16_onsets-two-entries` | round 1: rating_onsets_ms has 2 entries | O16 | PASS | FAIL |
| `O17_responses-not-json` | rounds.csv round 1: rating_responses_ms '[67221.5,68693.59999996424,80587.5]' -> 'abc' | O17 | PASS | FAIL |
| `O18_rt-off-by-1ms` | round 1: expectation RT 1 ms larger than response minus onset | O18 | PASS | FAIL |
| `O19_outcome-before-pre-emotion` | round 1: outcome onset 2 ms before the pre-emotion response | O19 | PASS | FAIL |
| `O20_outcome-response-before-onset` | round 1: outcome response 1 ms before outcome onset | O20 | PASS | FAIL |
| `O21_hint-before-outcome` | round 11: hint onset before outcome onset | O21 | PASS | FAIL |
| `O22_typing-on-help-round` | round 2 (help): typing_onset_ms filled in | O22 | PASS | FAIL |
| `O23_typing-exit-20ms` | round 1: typing ends 20 ms after entry 20 | O23 | PASS | FAIL |
| `O24_late-count-plus-3` | round 1: late_frame_intervals 3 more than the frame log shows | O24 | PASS | FAIL |
| `O25_nominal-frame-120hz` | rounds.csv round 1: nominal_frame_ms '16.666666666666668' -> '8.333333333333334' | O25 | PASS | FAIL |
| `O26_frame-index-skip` | frames.csv row 6: frame_index skips a number | O26 | PASS | FAIL |
| `O27_frame-time-repeat` | frames.csv row 6: same frame_time_ms as row 5 | O27 | PASS | FAIL |
| `O28_submit-times-19` | round 1: typing_submit_ms has 19 times while typing_entries is 20 | O28 | PASS | FAIL |
| `I1_closing-callback-missing` | frames.csv round 1: last callback (the one after submission) deleted | I1 | PASS | FAIL |
| `I2_uncounted-late-interval` | frames.csv round 1: frames after the middle shifted 40 ms later (a late interval the round's late_frame_intervals does not count) | I2 | PASS | FAIL |
| `I3_frame-log-other-clock` | frames.csv round 1: whole frame log 100 s later than the round's events | I3 | PASS | FAIL |
| `I4_frames-at-30hz` | frames.csv: two of every three callbacks removed (frame intervals no longer 1000/60 ms) | I4 | FAIL | FAIL |
| `Q5_presented-help-flipped` | round 1: presented_help differs from planned_help | Q5 | PASS | FAIL |

A check whose source verdict is FAIL cannot show the difference on this source run; see the report for those.
