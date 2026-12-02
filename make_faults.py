#!/usr/bin/env python3
"""Make the fault files in faults/ from one real run, and verify each one.

Usage:
    python3 make_faults.py data/p01_quiet_xxxxxxxx

For every property the checker can PASS, this writes one folder
faults/<ID>_<what>/ holding a copy of the run's files with exactly one
deliberate edit, then runs check_a7.py on it and records whether the target
property FAILs. faults/README.md lists each edit and the check that should
catch it. The source run itself is never modified. Standard library only.
"""
import csv
import io
import json
import shutil
import sys
from pathlib import Path

import check_a7

ROOT = Path(__file__).resolve().parent
FAULTS = ROOT / "faults"


def load(folder, name):
    with (folder / name).open(newline="", encoding="utf-8") as f:
        r = csv.DictReader(f)
        return r.fieldnames, list(r)


def save(folder, name, header, rows):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=header, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    (folder / name).write_text(buf.getvalue(), encoding="utf-8")


def js(v):
    return json.dumps(v)


def arr(row, col):
    return json.loads(row[col])


def pick(rows, cond):
    for r in rows:
        if cond(r):
            return r
    raise SystemExit("source run has no round matching a fault's needs")


def no_help_done(r):
    return r["planned_help"] == "0" and r["completed"] == "1"


def help_done(r):
    return r["planned_help"] == "1" and r["completed"] == "1"


# Each fault: (property, short name, description, edit function).
# An edit function receives dicts {file: (header, rows)} and changes them.
def f_drop_trial(d):
    d["trials.csv"][1].pop()
    return "deleted the last row of trials.csv (59 planned rounds)"


def f_partner_trials(d):
    d["trials.csv"][1][9]["partner_id"] = "ZI"
    return "trials.csv round 10: partner_id DJ -> ZI"


def f_counts(d, target=19):
    rows = d["trials.csv"][1]
    r = pick(rows, lambda r: r["planned_help"] == "0")
    r["planned_help"] = "1"
    return f"trials.csv round {r['trial_index']}: planned_help 0 -> 1 (19 help, 41 no help)"


def f_counts_low(d):
    rows = d["trials.csv"][1]
    r = pick(rows, lambda r: r["planned_help"] == "1")
    r["planned_help"] = "0"
    return f"trials.csv round {r['trial_index']}: planned_help 1 -> 0 (17 help, 43 no help)"


def f_swap_order(d):
    rows = d["trials.csv"][1]
    for a, b in zip(rows, rows[1:]):
        if a["planned_help"] != b["planned_help"]:
            a["planned_help"], b["planned_help"] = b["planned_help"], a["planned_help"]
            return (f"trials.csv rounds {a['trial_index']} and {b['trial_index']}: swapped planned_help "
                    "(counts unchanged, order no longer what the seed produces)")
    raise SystemExit("no adjacent pair to swap")


def f_break_moved(d):
    rows = d["trials.csv"][1]
    rows[29]["break_after"], rows[30]["break_after"] = "0", "1"
    return "trials.csv: break marker moved from after round 30 to after round 31"


def f_order(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    on, rs = arr(r, "rating_onsets_ms"), arr(r, "rating_responses_ms")
    on[1] = rs[0] - 5
    r["rating_onsets_ms"] = js(on)
    r["rating_rts_ms"] = js([b - a if a is not None and b is not None else None for a, b in zip(on, rs)])
    return f"round {r['trial_index']}: pre-emotion onset set 5 ms before the expectation response"


def f_range(d):
    r = pick(d["rounds.csv"][1], lambda r: r["expectancy"] != "")
    r["expectancy"] = "101"
    return f"round {r['trial_index']}: expectancy 101"


def f_rt_negative(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    on, rs = arr(r, "rating_onsets_ms"), arr(r, "rating_responses_ms")
    rs[1] = on[1] - 3
    r["rating_responses_ms"] = js(rs)
    r["rating_rts_ms"] = js([b - a if a is not None and b is not None else None for a, b in zip(on, rs)])
    return f"round {r['trial_index']}: pre-emotion response 3 ms before its onset (RT updated to match)"


def f_announce(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    r["trial_onset_ms"] = str(float(r["trial_onset_ms"]) - 100)
    return f"round {r['trial_index']}: announcement onset moved 100 ms earlier (1350 ms announcement)"


def f_presented(d):
    r = pick(d["rounds.csv"][1], lambda r: r["presented_help"] != "")
    r["presented_help"] = "1" if r["presented_help"] == "0" else "0"
    return f"round {r['trial_index']}: presented_help differs from planned_help"


def f_hint_late(d):
    r = pick(d["rounds.csv"][1], lambda r: r["hint_onset_ms"] != "")
    r["hint_onset_ms"] = str(float(r["outcome_onset_ms"]) + 1100)
    return f"round {r['trial_index']}: hint shown 1100 ms after outcome onset"


def f_gap(d):
    r = pick(d["rounds.csv"][1], no_help_done)
    s = arr(r, "typing_submit_ms")
    s[5] = s[4] + 200
    r["typing_submit_ms"] = js(s)
    return f"round {r['trial_index']}: typing entry 6 only 200 ms after entry 5"


def f_post_early(d):
    r = pick(d["rounds.csv"][1], no_help_done)
    on, rs = arr(r, "rating_onsets_ms"), arr(r, "rating_responses_ms")
    on[2] = float(r["typing_offset_ms"]) - 10
    r["rating_onsets_ms"] = js(on)
    r["rating_rts_ms"] = js([b - a if a is not None and b is not None else None for a, b in zip(on, rs)])
    return f"round {r['trial_index']}: post-emotion onset 10 ms before typing ended"


def set_col(col, value, cond=lambda r: True, file="rounds.csv"):
    def edit(d):
        r = pick(d[file][1], cond)
        old = r[col]
        r[col] = value
        return f"{file} round {r.get('trial_index')}: {col} {old!r} -> {value!r}"
    return edit


def f_run_id(d):
    rows = d["frames.csv"][1]
    rows[10]["run_id"] = rows[10]["run_id"][:-4] + "beef"
    return "frames.csv row 11: different run_id"


def f_dup_index(d):
    rows = d["rounds.csv"][1]
    rows[1]["trial_index"] = rows[0]["trial_index"]
    return "rounds.csv: second row has the same trial_index as the first"


def f_typing_count(d):
    r = pick(d["rounds.csv"][1], no_help_done)
    r["typing_entries"] = "19"
    return f"round {r['trial_index']}: typing_entries 19 on a completed no-help round"


def f_offset(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    r["trial_offset_ms"] = str(float(r["trial_offset_ms"]) + 7)
    return f"round {r['trial_index']}: trial_offset_ms 7 ms after the post-emotion response"


def f_onsets_len(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    r["rating_onsets_ms"] = js(arr(r, "rating_onsets_ms")[:2])
    return f"round {r['trial_index']}: rating_onsets_ms has 2 entries"


def f_rts(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    rts = arr(r, "rating_rts_ms")
    rts[0] += 1
    r["rating_rts_ms"] = js(rts)
    return f"round {r['trial_index']}: expectation RT 1 ms larger than response minus onset"


def f_outcome_before(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    r["outcome_onset_ms"] = str(arr(r, "rating_responses_ms")[1] - 2)
    return f"round {r['trial_index']}: outcome onset 2 ms before the pre-emotion response"


def f_outcome_resp(d):
    r = pick(d["rounds.csv"][1], lambda r: r["completed"] == "1")
    r["outcome_response_ms"] = str(float(r["outcome_onset_ms"]) - 1)
    return f"round {r['trial_index']}: outcome response 1 ms before outcome onset"


def f_hint_before(d):
    r = pick(d["rounds.csv"][1], lambda r: r["hint_onset_ms"] != "")
    r["hint_onset_ms"] = str(float(r["outcome_onset_ms"]) - 1)
    return f"round {r['trial_index']}: hint onset before outcome onset"


def f_typing_on_help(d):
    r = pick(d["rounds.csv"][1], help_done)
    r["typing_onset_ms"] = str(float(r["outcome_response_ms"]) + 20)
    return f"round {r['trial_index']} (help): typing_onset_ms filled in"


def f_exit_fast(d):
    r = pick(d["rounds.csv"][1], no_help_done)
    r["typing_offset_ms"] = str(arr(r, "typing_submit_ms")[-1] + 20)
    return f"round {r['trial_index']}: typing ends 20 ms after entry 20"


def f_late(d):
    r = pick(d["rounds.csv"][1], lambda r: r["late_frame_intervals"] != "")
    r["late_frame_intervals"] = str(int(r["late_frame_intervals"]) + 3)
    return f"round {r['trial_index']}: late_frame_intervals 3 more than the frame log shows"


def f_frame_index(d):
    rows = d["frames.csv"][1]
    rows[5]["frame_index"] = str(int(rows[5]["frame_index"]) + 1)
    return "frames.csv row 6: frame_index skips a number"


def f_frame_time(d):
    rows = d["frames.csv"][1]
    rows[5]["frame_time_ms"] = rows[4]["frame_time_ms"]
    return "frames.csv row 6: same frame_time_ms as row 5"


def f_subs_len(d):
    r = pick(d["rounds.csv"][1], no_help_done)
    r["typing_submit_ms"] = js(arr(r, "typing_submit_ms")[:-1])
    return f"round {r['trial_index']}: typing_submit_ms has 19 times while typing_entries is 20"


def f_frames_short(d):
    rows = d["frames.csv"][1]
    last = max(i for i, fr in enumerate(rows) if fr["trial_index"] == rows[0]["trial_index"])
    del rows[last]
    return f"frames.csv round {rows[0]['trial_index']}: last callback (the one after submission) deleted"


def f_frames_gap(d):
    rows = d["frames.csv"][1]
    first = rows[0]["trial_index"]
    idx = [k for k, fr in enumerate(rows) if fr["trial_index"] == first]
    for k in idx[len(idx) // 2:]:
        rows[k]["frame_time_ms"] = str(float(rows[k]["frame_time_ms"]) + 40)
    return (f"frames.csv round {first}: frames after the middle shifted 40 ms later "
            "(a late interval the round's late_frame_intervals does not count)")


def f_frames_shift(d):
    rows = d["frames.csv"][1]
    first = rows[0]["trial_index"]
    for fr in rows:
        if fr["trial_index"] == first:
            fr["frame_time_ms"] = str(float(fr["frame_time_ms"]) + 100000)
    return f"frames.csv round {first}: whole frame log 100 s later than the round's events"


def f_half_frames(d):
    rows = d["frames.csv"][1]
    keep, last_round, k = [], None, 0
    for fr in rows:
        if fr["trial_index"] != last_round:
            last_round, k = fr["trial_index"], 0
        if k % 3 == 0:
            fr = dict(fr)
            fr["frame_index"] = str(k // 3)
            keep.append(fr)
        k += 1
    d["frames.csv"] = (d["frames.csv"][0], keep)
    # Every third callback, not every second: halving a 120 Hz log would
    # look exactly like a correct 60 Hz log.
    return "frames.csv: two of every three callbacks removed (frame intervals no longer 1000/60 ms)"


FAULTS_LIST = [
    ("D1", "missing-planned-round", f_drop_trial),
    ("D2", "other-partner", f_partner_trials),
    ("D3", "nineteen-help", f_counts),
    ("D4", "seventeen-help", f_counts_low),
    ("D5", "order-not-from-seed", f_swap_order),
    ("D6", "break-moved", f_break_moved),
    ("Q1", "pre-emotion-too-early", f_order),
    ("Q2", "expectancy-101", f_range),
    ("Q3", "response-before-onset", f_rt_negative),
    ("Q4", "announcement-1350ms", f_announce),
    ("Q5", "hint-1100ms", f_hint_late),
    ("Q6", "typing-gap-200ms", f_gap),
    ("Q7", "post-emotion-before-typing-end", f_post_early),
    ("O1", "participant-changes", set_col("participant_number", "99")),
    ("O2", "run-id-changes", f_run_id),
    ("O3", "seed-changes", set_col("seed", "1")),
    ("O4", "duplicate-round", f_dup_index),
    ("O5", "partner-id-zi", set_col("partner_id", "ZI")),
    ("O6", "planned-help-mismatch", set_col("planned_help", "1", lambda r: r["planned_help"] == "0")),
    ("O7", "break-flag-round-16", set_col("break_after", "1", lambda r: r["trial_index"] == "16")),
    ("O8", "presented-help-flipped", f_presented),
    ("O9", "expectancy-not-integer", set_col("expectancy", "55.5", lambda r: r["expectancy"] != "")),
    ("O10", "emotion-pre-missing", set_col("emotion_pre", "", lambda r: r["completed"] == "1")),
    ("O11", "emotion-post-minus-101", set_col("emotion_post", "-101", lambda r: r["completed"] == "1")),
    ("O12", "typing-entries-19", f_typing_count),
    ("O13", "completed-flag-0", set_col("completed", "0", lambda r: r["completed"] == "1")),
    ("O14", "trial-onset-missing", set_col("trial_onset_ms", "")),
    ("O15", "trial-offset-off", f_offset),
    ("O16", "onsets-two-entries", f_onsets_len),
    ("O17", "responses-not-json", set_col("rating_responses_ms", "abc")),
    ("O18", "rt-off-by-1ms", f_rts),
    ("O19", "outcome-before-pre-emotion", f_outcome_before),
    ("O20", "outcome-response-before-onset", f_outcome_resp),
    ("O21", "hint-before-outcome", f_hint_before),
    ("O22", "typing-on-help-round", f_typing_on_help),
    ("O23", "typing-exit-20ms", f_exit_fast),
    ("O24", "late-count-plus-3", f_late),
    ("O25", "nominal-frame-120hz", set_col("nominal_frame_ms", "8.333333333333334")),
    ("O26", "frame-index-skip", f_frame_index),
    ("O27", "frame-time-repeat", f_frame_time),
    ("O28", "submit-times-19", f_subs_len),
    ("I1", "closing-callback-missing", f_frames_short),
    ("I2", "uncounted-late-interval", f_frames_gap),
    ("I3", "frame-log-other-clock", f_frames_shift),
    ("I4", "frames-at-30hz", f_half_frames),
    ("Q5", "presented-help-flipped", f_presented),
]


def verdicts(folder):
    return {pid: (v, ev) for pid, v, ev in check_a7.check_run(check_a7.Run(folder))}


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    src = Path(sys.argv[1]).resolve()
    base = verdicts(src)
    if FAULTS.exists():
        shutil.rmtree(FAULTS)
    FAULTS.mkdir()
    lines = ["# Fault files", "",
             f"Made by `make_faults.py` from `{src.relative_to(ROOT) if src.is_relative_to(ROOT) else src.name}`. "
             "Each folder is a copy of that run with one deliberate edit. "
             "`python3 check_a7.py faults/*/` should FAIL the listed check on every folder.", "",
             "| Folder | What was changed | Check that must FAIL | Source verdict | Fault verdict |",
             "|---|---|---|---|---|"]
    missing = []
    for pid, name, edit in FAULTS_LIST:
        folder = FAULTS / f"{pid}_{name}"
        shutil.copytree(src, folder, ignore=shutil.ignore_patterns("check_output.txt"))
        files = {}
        for fn in ("trials.csv", "rounds.csv", "frames.csv"):
            if (folder / fn).exists():
                files[fn] = load(folder, fn)
        desc = edit(files)
        for fn, (header, rows) in files.items():
            save(folder, fn, header, rows)
        got = verdicts(folder).get(pid, ("?", ""))[0]
        src_v = base.get(pid, ("?", ""))[0]
        if got != check_a7.FAIL:
            missing.append(f"{folder.name}: {pid} gave {got}")
        lines.append(f"| `{folder.name}` | {desc} | {pid} | {src_v} | {got} |")
    lines += ["", "A check whose source verdict is FAIL cannot show the difference on this source run; "
              "see the report for those."]
    (FAULTS / "README.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {len(FAULTS_LIST)} fault folders to faults/")
    if missing:
        print("faults NOT caught by their target check:")
        for m in missing:
            print("  " + m)
        return 1
    print("every fault FAILs its target check")
    return 0


if __name__ == "__main__":
    sys.exit(main())
