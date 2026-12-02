#!/usr/bin/env python3
"""Check Assignment 7 run folders against spec.md.

Usage:
    python3 check_a7.py data/p01_quiet_xxxxxxxx           # one run
    python3 check_a7.py data/*/                           # several runs
    python3 check_a7.py data/*/ --matrix verification_matrix.csv

A run folder holds trials.csv (the planned list), rounds.csv and, when the
frame logger ran, frames.csv and meta.json. Every property gets one of four
verdicts, as in Assignment 6:

    PASS          the file evidence satisfies the property
    FAIL          the file evidence violates it
    PILOT         the property can only be judged by watching a run
                  (the file part, if any, is reported in the evidence)
    UNDETERMINED  the evidence needed is missing

The exit code is 1 when any property FAILs, otherwise 0. Standard library
only (Python 3.9+). The checker never edits the files it reads.
"""
import argparse
import csv
import json
import math
import statistics
import sys
from pathlib import Path

PASS, FAIL, PILOT, UND = "PASS", "FAIL", "PILOT", "UNDETERMINED"
N_ROUNDS, N_HELP = 60, 18
BREAKS = {15, 30, 45}
NOMINAL = 1000 / 60
ARITH_TOL = 0.001          # O18 arithmetic tolerance, ms
CLOCK_TOL = 0.2            # browser clock resolution allowance, ms
GENERATOR_VERSION = "mulberry32-fy-v1"

ROUND_COLS = ["participant_number", "run_id", "seed", "trial_index", "partner_id", "planned_help",
              "break_after", "presented_help", "expectancy", "emotion_pre", "emotion_post",
              "typing_entries", "completed", "trial_onset_ms", "trial_offset_ms", "rating_onsets_ms",
              "rating_responses_ms", "rating_rts_ms", "outcome_onset_ms", "outcome_response_ms",
              "hint_onset_ms", "typing_onset_ms", "typing_offset_ms", "late_frame_intervals",
              "nominal_frame_ms", "typing_submit_ms"]
TRIAL_COLS = ["participant_number", "seed", "trial_index", "partner_id", "planned_help", "break_after"]
FRAME_COLS = ["participant_number", "run_id", "seed", "trial_index", "frame_index", "frame_time_ms"]


# ---------------------------------------------------------------- generator
M32 = 0xFFFFFFFF


def _imul(a, b):
    return (a * b) & M32


def _mix32(seed, participant):
    h = (seed ^ _imul(participant, 0x9E3779B1)) & M32
    h = _imul(h ^ (h >> 16), 0x85EBCA6B)
    h = _imul(h ^ (h >> 13), 0xC2B2AE35)
    return (h ^ (h >> 16)) & M32


def _mulberry32(state):
    a = state & M32

    def rnd():
        nonlocal a
        a = (a + 0x6D2B79F5) & M32
        t = a
        t = _imul(t ^ (t >> 15), t | 1)
        t = (t ^ ((t + _imul(t ^ (t >> 7), t | 61)) & M32)) & M32
        return ((t ^ (t >> 14)) & M32) / 4294967296
    return rnd


def expected_schedule(seed, participant):
    """Python port of experiment/a7_prng.js + createMainOutcomeSchedule."""
    rnd = _mulberry32(_mix32(seed & M32, participant & M32))
    s = [1] * N_HELP + [0] * (N_ROUNDS - N_HELP)
    for i in range(len(s) - 1, 0, -1):
        j = int(rnd() * (i + 1))
        s[i], s[j] = s[j], s[i]
    return s


# ---------------------------------------------------------------- parsing
def read_csv(path):
    if not path.exists():
        return None, f"{path.name} missing"
    try:
        with path.open(newline="", encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
        return rows, None
    except (OSError, csv.Error, UnicodeDecodeError) as e:
        return None, f"{path.name} unreadable: {e}"


def as_int(v):
    try:
        if v is None or str(v).strip() == "":
            return None
        f = float(v)
        return int(f) if f.is_integer() else None
    except (TypeError, ValueError):
        return None


def as_num(v):
    try:
        if v is None or str(v).strip() == "":
            return None
        f = float(v)
        return f if math.isfinite(f) else None
    except (TypeError, ValueError):
        return None


def as_array(v, length=None):
    """JSON array of numbers/nulls; returns None if malformed."""
    try:
        a = json.loads(v) if isinstance(v, str) and v.strip() else None
    except ValueError:
        return None
    if not isinstance(a, list):
        return None
    out = []
    for x in a:
        if x is None:
            out.append(None)
        elif isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x):
            out.append(float(x))
        else:
            return None
    if length is not None and len(out) != length:
        return None
    return out


def blank(v):
    return v is None or str(v).strip() == ""


def short(items, n=5):
    items = list(items)
    s = ", ".join(str(x) for x in items[:n])
    return s + (f" (+{len(items) - n} more)" if len(items) > n else "")


class Run:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.trials, self.trials_err = read_csv(self.folder / "trials.csv")
        self.rounds, self.rounds_err = read_csv(self.folder / "rounds.csv")
        self.frames, self.frames_err = read_csv(self.folder / "frames.csv")
        self.meta = None
        mp = self.folder / "meta.json"
        if mp.exists():
            try:
                self.meta = json.loads(mp.read_text(encoding="utf-8"))
            except ValueError:
                self.meta = None
        self.parsed = []
        for r in self.rounds or []:
            p = {
                "i": as_int(r.get("trial_index")),
                "planned": as_int(r.get("planned_help")),
                "presented": as_int(r.get("presented_help")),
                "completed": as_int(r.get("completed")),
                "t14": as_num(r.get("trial_onset_ms")),
                "t15": as_num(r.get("trial_offset_ms")),
                "on": as_array(r.get("rating_onsets_ms"), 3),
                "resp": as_array(r.get("rating_responses_ms"), 3),
                "rts": as_array(r.get("rating_rts_ms"), 3),
                "t19": as_num(r.get("outcome_onset_ms")),
                "t20": as_num(r.get("outcome_response_ms")),
                "t21": as_num(r.get("hint_onset_ms")),
                "t22": as_num(r.get("typing_onset_ms")),
                "t23": as_num(r.get("typing_offset_ms")),
                "n_typ": as_int(r.get("typing_entries")),
                "subs": as_array(r.get("typing_submit_ms")),
                "late": as_int(r.get("late_frame_intervals")),
                "raw": r,
            }
            self.parsed.append(p)
        self.frames_by_round = {}
        for fr in self.frames or []:
            i = as_int(fr.get("trial_index"))
            self.frames_by_round.setdefault(i, []).append(
                (as_int(fr.get("frame_index")), as_num(fr.get("frame_time_ms"))))

    def completed_rounds(self):
        return [p for p in self.parsed if p["completed"] == 1]


# ---------------------------------------------------------------- checks
def check_run(run):
    """Return list of (property, verdict, evidence)."""
    out = []

    def add(pid, verdict, evidence):
        out.append((pid, verdict, evidence))

    t, rows = run.trials, run.parsed
    if t is None:
        for pid in ["D1", "D2", "D3", "D4", "D5", "D6"]:
            add(pid, UND, run.trials_err)
    else:
        idx = [as_int(r.get("trial_index")) for r in t]
        ok = len(t) == N_ROUNDS and sorted(i for i in idx if i is not None) == list(range(1, N_ROUNDS + 1))
        add("D1", PASS if ok else FAIL, f"trials.csv has {len(t)} rows; indices 1-60 unique: {ok}")
        partners = {r.get("partner_id") for r in t}
        add("D2", PASS if partners == {"DJ"} else FAIL, f"partner_id values in trials.csv: {sorted(map(str, partners))}")
        helps = [as_int(r.get("planned_help")) for r in t]
        n1, n0 = helps.count(1), helps.count(0)
        ok3 = n1 == N_HELP and n0 == N_ROUNDS - N_HELP and len(helps) == N_ROUNDS
        add("D3", PASS if ok3 else FAIL, f"planned_help: {n1} help, {n0} no help, {len(helps) - n1 - n0} other")
        add("D4", PASS if ok3 else FAIL,
            f"counts {n1}/{n0} (file part); one Fisher-Yates shuffle over all 60, no quotas or run limits, "
            "checked by reading createMainOutcomeSchedule (build)")
        seeds = {as_int(r.get("seed")) for r in t}
        parts = {as_int(r.get("participant_number")) for r in t}
        gen = (run.meta or {}).get("generator_version")
        if len(seeds) != 1 or len(parts) != 1 or None in seeds or None in parts:
            add("D5", FAIL, f"seed/participant not constant in trials.csv: seeds {seeds}, participants {parts}")
        elif gen is not None and gen != GENERATOR_VERSION:
            add("D5", UND, f"generator {gen} differs from the checker's {GENERATOR_VERSION}")
        else:
            seed, part = seeds.pop(), parts.pop()
            ordered = [as_int(r.get("planned_help")) for r in sorted(t, key=lambda r: as_int(r.get("trial_index")) or 0)]
            exp = expected_schedule(seed, part)
            diff = [k + 1 for k, (a, b) in enumerate(zip(exp, ordered)) if a != b]
            ok5 = ordered == exp
            add("D5", PASS if ok5 else FAIL,
                f"regenerated seed {seed}, participant {part}: "
                + ("identical list" if ok5 else f"differs at rounds {short(diff)}"))
        brk = {as_int(r.get("trial_index")) for r in t if as_int(r.get("break_after")) == 1}
        other = {as_int(r.get("break_after")) for r in t} - {0, 1}
        add("D6", PASS if brk == BREAKS and not other else FAIL,
            f"break_after=1 at rounds {sorted(i for i in brk if i is not None)}")

    if run.rounds is None:
        for pid in ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7"] + [f"O{k}" for k in range(1, 29)] + ["I1", "I2", "I3", "I4"]:
            add(pid, UND, run.rounds_err)
        add("Q8", PILOT, "self-paced break and retained partner: watch a run; rounds.csv missing")
        add("Q9", PILOT, "materials and absence of extra elements: watch a run")
        return out

    comp = run.completed_rounds()
    nores = [p for p in rows if p["on"] is None or p["resp"] is None]

    # Q1: order of events inside each completed round.
    bad = []
    for p in comp:
        on, rs = p["on"], p["resp"]
        if on is None or rs is None or None in on or None in rs or None in (p["t14"], p["t19"], p["t20"]):
            bad.append(p["i"])
            continue
        seq = [p["t14"], on[0], rs[0], on[1], rs[1], p["t19"], p["t20"]]
        if p["planned"] == 0:
            if None in (p["t22"], p["t23"]) or not p["subs"]:
                bad.append(p["i"])
                continue
            seq += [p["t22"]] + p["subs"] + [p["t23"]]
        seq += [on[2], rs[2]]
        if any(b < a for a, b in zip(seq, seq[1:])) or not seq[0] < seq[1]:
            bad.append(p["i"])
    add("Q1", (FAIL if bad else PASS) if comp else UND,
        f"{len(comp)} completed rounds; order fixation < expectation < pre-emotion < outcome "
        f"< typing < post-emotion broken in: {short(bad) or 'none'}")

    # Q2: scales (file part); wording is a pilot/build check.
    bad = []
    for p in rows:
        r = p["raw"]
        for col, lo, hi in (("expectancy", 0, 100), ("emotion_pre", -100, 100), ("emotion_post", -100, 100)):
            if blank(r.get(col)):
                continue
            v = as_int(r.get(col))
            if v is None or not lo <= v <= hi:
                bad.append(f"{p['i']}:{col}")
    add("Q2", FAIL if bad else PASS,
        f"integer ranges expectancy 0-100, emotions -100..100; violations: {short(bad) or 'none'}; "
        "prompt wording checked by pilot and build")

    # Q3: rating windows (times), controls are pilot/build.
    bad = []
    for p in rows:
        if p["on"] is None or p["resp"] is None:
            bad.append(p["i"])
            continue
        for o, r in zip(p["on"], p["resp"]):
            if r is not None and (o is None or r < o):
                bad.append(p["i"])
    add("Q3", FAIL if bad else PASS,
        f"every submitted rating has onset <= response on one clock; problems: {short(bad) or 'none'}; "
        "deliberate selection and held-Space controls checked by pilot")

    # Q4: announcement 1250 ms.
    devs, bad = [], []
    for p in rows:
        if p["t14"] is None or p["on"] is None or p["on"][0] is None:
            continue
        d = p["on"][0] - p["t14"] - 1250
        devs.append(d)
        if abs(d) > NOMINAL:
            bad.append(f"{p['i']}({d:+.1f})")
    if not devs:
        add("Q4", UND, "no round with both announcement and expectation onsets")
    else:
        add("Q4", FAIL if bad else PASS,
            f"announcement duration minus 1250 ms over {len(devs)} rounds: min {min(devs):+.1f}, "
            f"median {statistics.median(devs):+.1f}, max {max(devs):+.1f} ms; "
            f"rounds beyond one nominal frame: {short(bad) or 'none'}")

    # Q5: outcome matches plan; hint after 1000 ms if still on screen.
    mism = [p["i"] for p in rows if p["presented"] is not None and p["presented"] != p["planned"]]
    hint_bad, hint_delays = [], []
    for p in rows:
        if p["t19"] is None or p["t20"] is None:
            continue
        dwell = p["t20"] - p["t19"]
        if p["t21"] is not None:
            delay = p["t21"] - p["t19"]
            hint_delays.append(delay)
            if abs(delay - 1000) > NOMINAL or p["t21"] > p["t20"] + NOMINAL:
                hint_bad.append(f"{p['i']}(delay {delay:.1f})")
        elif dwell > 1000 + NOMINAL:
            hint_bad.append(f"{p['i']}(no hint, on screen {dwell:.0f} ms)")
    verdict = FAIL if (mism or hint_bad) else PASS
    hs = (f"hint delay min {min(hint_delays):.1f}, max {max(hint_delays):.1f} ms over {len(hint_delays)} rounds"
          if hint_delays else "no hint shown")
    add("Q5", verdict, f"presented != planned in: {short(mism) or 'none'}; {hs}; hint problems: "
        f"{short(hint_bad) or 'none'}; image and wording checked by pilot")

    # Q6: typing.
    bad, gaps, finals = [], [], []
    for p in rows:
        subs = p["subs"]
        if subs is None or p["n_typ"] is None:
            bad.append(f"{p['i']}(typing fields unreadable)")
            continue
        if p["planned"] == 1:
            if subs or p["n_typ"] != 0 or p["t22"] is not None or p["t23"] is not None:
                bad.append(f"{p['i']}(help round has typing)")
            continue
        if len(subs) != p["n_typ"]:
            bad.append(f"{p['i']}(count {p['n_typ']} vs {len(subs)} times)")
        g = [b - a for a, b in zip(subs, subs[1:])]
        gaps += g
        if any(x < 250 - CLOCK_TOL for x in g):
            bad.append(f"{p['i']}(gap {min(g):.1f} ms)")
        if p["completed"] == 1 and p["n_typ"] != 20:
            bad.append(f"{p['i']}(completed with {p['n_typ']} entries)")
        if p["t23"] is not None and subs:
            fin = p["t23"] - subs[-1]
            finals.append(fin)
            if fin < 50 - CLOCK_TOL:
                bad.append(f"{p['i']}(exit {fin:.1f} ms after entry 20)")
    gs = f"min gap {min(gaps):.1f} ms" if gaps else "no gaps"
    fs = f"exit after last entry {min(finals):.1f}-{max(finals):.1f} ms" if finals else "no typing exits"
    add("Q6", FAIL if bad else PASS, f"{gs}; {fs}; problems: {short(bad) or 'none'}; "
        "wrong-text, paste and held-key handling checked by pilot and build")

    # Q7: post-emotion after outcome continuation (help) or typing exit (no help).
    bad = []
    for p in comp:
        on2 = p["on"][2] if p["on"] else None
        ref = p["t20"] if p["planned"] == 1 else p["t23"]
        if on2 is None or ref is None or on2 < ref:
            bad.append(p["i"])
    add("Q7", (FAIL if bad else PASS) if comp else UND,
        f"post-emotion onset after the preceding screen ended; violations: {short(bad) or 'none'}")

    add("Q8", PILOT, "break markers are checked in D6/O7; self-paced break, new Space press and retained partner "
        "need a watched run")
    add("Q9", PILOT, "same images and partner-focused instructions, no second partner or extra questions: watched run")

    out += check_output(run)
    out += check_instrumentation(run)
    return out


def check_output(run):
    out = []
    rows, raw = run.parsed, run.rounds

    def add(pid, verdict, evidence):
        out.append((pid, verdict, evidence))

    header = list(raw[0].keys()) if raw else []
    missing_cols = [c for c in ROUND_COLS if c not in header]
    if not raw:
        for k in range(1, 29):
            add(f"O{k}", UND, "rounds.csv has no rows")
        return out
    if missing_cols:
        add("O*", FAIL, f"rounds.csv lacks columns: {short(missing_cols, 8)}")

    t = run.trials or []
    meta = run.meta or {}

    def col_check(pid, col, test, what):
        bad = [p["i"] for p in rows if not test(p, p["raw"].get(col))]
        add(pid, FAIL if bad else PASS, f"{what}; failing rounds: {short(bad) or 'none'}")

    parts = {as_int(r.get("participant_number")) for r in list(raw) + list(t) + list(run.frames or [])}
    ok = len(parts) == 1 and None not in parts and min(parts) >= 1
    if ok and meta.get("participant_number") is not None:
        ok = parts == {meta.get("participant_number")}
    add("O1", PASS if ok else FAIL, f"participant_number values: {sorted(map(str, parts))}")

    ids = {r.get("run_id") for r in list(raw) + list(run.frames or [])}
    ok = len(ids) == 1 and "" not in ids and None not in ids
    add("O2", PASS if ok else FAIL, f"{len(ids)} distinct run_id value(s) across round and frame rows")

    seeds = {as_int(r.get("seed")) for r in list(raw) + list(t) + list(run.frames or [])}
    ok = len(seeds) == 1 and None not in seeds and 0 <= min(seeds) <= M32
    add("O3", PASS if ok else FAIL, f"seed values: {sorted(map(str, seeds))}")

    idx = [p["i"] for p in rows]
    fr_idx = set(run.frames_by_round)
    ok = all(i is not None and 1 <= i <= N_ROUNDS for i in idx) and len(idx) == len(set(idx)) \
        and fr_idx <= set(idx)
    add("O4", PASS if ok else FAIL, f"{len(idx)} round rows, unique 1-60: {len(idx) == len(set(idx))}; "
        f"frame rows only for started rounds: {fr_idx <= set(idx)}")

    col_check("O5", "partner_id", lambda p, v: v == "DJ", "partner_id is DJ")
    plan = {as_int(r.get("trial_index")): as_int(r.get("planned_help")) for r in t}
    col_check("O6", "planned_help", lambda p, v: as_int(v) in (0, 1) and (not plan or plan.get(p["i"]) == as_int(v)),
              "planned_help is 0/1 and equals trials.csv")
    col_check("O7", "break_after", lambda p, v: as_int(v) == (1 if p["i"] in BREAKS else 0),
              "break_after is 1 after rounds 15/30/45, else 0")
    col_check("O8", "presented_help",
              lambda p, v: (blank(v) and p["t19"] is None) or (as_int(v) == p["planned"] and p["t19"] is not None),
              "presented_help blank until the outcome is shown, then equals planned_help")

    def rating(k, col, lo, hi):
        def test(p, v):
            sub = p["resp"] is not None and p["resp"][k] is not None
            if not sub:
                return blank(v)
            iv = as_int(v)
            return iv is not None and lo <= iv <= hi
        return test
    col_check("O9", "expectancy", rating(0, "expectancy", 0, 100), "integer 0-100 when submitted, else blank")
    col_check("O10", "emotion_pre", rating(1, "emotion_pre", -100, 100), "integer -100..100 when submitted, else blank")
    col_check("O11", "emotion_post", rating(2, "emotion_post", -100, 100), "integer -100..100 when submitted, else blank")
    col_check("O12", "typing_entries",
              lambda p, v: as_int(v) is not None and 0 <= as_int(v) <= 20 and p["subs"] is not None
              and as_int(v) == len(p["subs"]) and not (p["planned"] == 1 and as_int(v) != 0)
              and not (p["planned"] == 0 and p["completed"] == 1 and as_int(v) != 20),
              "0-20, equals the number of submit times; 20 on completed no-help rounds, 0 on help rounds")
    col_check("O13", "completed",
              lambda p, v: as_int(v) in (0, 1) and (as_int(v) == 1) == (p["resp"] is not None and p["resp"][2] is not None),
              "1 exactly when the post-emotion rating was submitted")
    col_check("O14", "trial_onset_ms", lambda p, v: p["t14"] is not None and p["t14"] >= 0, "finite, nonnegative on every round")
    col_check("O15", "trial_offset_ms",
              lambda p, v: (p["completed"] != 1 and blank(v)) or (p["completed"] == 1 and p["t15"] is not None
                                                                   and p["resp"] is not None and p["t15"] == p["resp"][2]),
              "equals the post-emotion response time on completed rounds, blank otherwise")
    col_check("O16", "rating_onsets_ms", lambda p, v: p["on"] is not None and all(x is None or x >= 0 for x in p["on"]),
              "JSON array of 3 onset times or nulls")
    col_check("O17", "rating_responses_ms",
              lambda p, v: p["resp"] is not None and all(x is None or x >= 0 for x in p["resp"]),
              "JSON array of 3 response times or nulls")

    def rts_ok(p, v):
        if p["rts"] is None or p["on"] is None or p["resp"] is None:
            return False
        for o, r, rt in zip(p["on"], p["resp"], p["rts"]):
            if o is None or r is None:
                if rt is not None:
                    return False
            elif rt is None or abs((r - o) - rt) > ARITH_TOL:
                return False
        return True
    col_check("O18", "rating_rts_ms", rts_ok, f"each RT equals response minus onset within {ARITH_TOL} ms, null if unsubmitted")
    col_check("O19", "outcome_onset_ms",
              lambda p, v: p["t19"] is None or (p["resp"] is not None and p["resp"][1] is not None and p["t19"] >= p["resp"][1]),
              "blank or after the pre-emotion response")
    col_check("O20", "outcome_response_ms",
              lambda p, v: (p["t20"] is None) or (p["t19"] is not None and p["t20"] >= p["t19"]),
              "blank or after outcome onset")
    col_check("O21", "hint_onset_ms", lambda p, v: p["t21"] is None or (p["t19"] is not None and p["t21"] >= p["t19"]),
              "blank or after outcome onset (timing in Q5)")
    col_check("O22", "typing_onset_ms",
              lambda p, v: (p["planned"] == 1 and p["t22"] is None) or (p["planned"] == 0 and
                                                                       (p["t22"] is None or (p["t20"] is not None and p["t22"] >= p["t20"]))),
              "blank on help rounds; on no-help rounds blank or after outcome continuation")

    def t23_ok(p, v):
        if p["t23"] is None:
            return p["planned"] == 1 or p["n_typ"] != 20 or p["completed"] != 1
        return p["planned"] == 0 and bool(p["subs"]) and p["t23"] - p["subs"][-1] >= 50 - CLOCK_TOL
    col_check("O23", "typing_offset_ms", t23_ok, "present after a finished typing routine, at least 50 ms after entry 20")

    if not run.frames_by_round:
        add("O24", UND, "no frames.csv, so late intervals cannot be counted")
    else:
        col_check("O24", "late_frame_intervals",
                  lambda p, v: as_int(v) is not None and as_int(v) >= 0 and as_int(v) == late_count(run, p["i"]),
                  "nonnegative and equal to the recount from frames.csv (I2)")
    col_check("O25", "nominal_frame_ms", lambda p, v: as_num(v) is not None and abs(as_num(v) - NOMINAL) < 1e-6,
              "1000/60 ms on every round")
    if not run.frames_by_round:
        add("O26", UND, "no frames.csv")
        add("O27", UND, "no frames.csv")
    else:
        bad26 = [i for i, fr in run.frames_by_round.items() if [k for k, _ in fr] != list(range(len(fr)))]
        add("O26", FAIL if bad26 else PASS, f"frame_index runs 0,1,2,... per round; broken in rounds: {short(bad26) or 'none'}")
        bad27 = [i for i, fr in run.frames_by_round.items()
                 if any(x is None for _, x in fr) or any(b <= a for (_, a), (_, b) in zip(fr, fr[1:]))]
        add("O27", FAIL if bad27 else PASS, f"frame_time_ms strictly increasing per round; broken in: {short(bad27) or 'none'}")

    def subs_ok(p, v):
        s = p["subs"]
        if s is None or p["n_typ"] is None or len(s) != p["n_typ"]:
            return False
        if not s:
            return True
        if p["t22"] is None or s[0] < p["t22"] or any(b - a < 250 - CLOCK_TOL for a, b in zip(s, s[1:])):
            return False
        return p["t23"] is None or s[-1] <= p["t23"]
    col_check("O28", "typing_submit_ms", subs_ok,
              "JSON array, length typing_entries, inside the typing window, gaps >= 250 ms")
    return out


def frame_times(run, i):
    return [x for _, x in run.frames_by_round.get(i, []) if x is not None]


def late_count(run, i):
    ts = frame_times(run, i)
    return sum(1 for a, b in zip(ts, ts[1:]) if b - a > 1.5 * NOMINAL)


def check_instrumentation(run):
    out = []

    def add(pid, verdict, evidence):
        out.append((pid, verdict, evidence))

    rows = run.parsed
    if not run.frames_by_round:
        add("I1", UND, run.frames_err or "frames.csv has no rows")
        add("I2", UND, "no frame log to count")
    else:
        bad = []
        for p in rows:
            ts = frame_times(run, p["i"])
            if not ts:
                bad.append(f"{p['i']}(no frames)")
                continue
            if p["t14"] is not None and abs(ts[0] - p["t14"]) > CLOCK_TOL:
                bad.append(f"{p['i']}(first frame {ts[0] - p['t14']:+.1f} ms from onset)")
            if p["completed"] == 1 and p["t15"] is not None and ts[-1] < p["t15"]:
                bad.append(f"{p['i']}(log ends before submission)")
            # The log must end on the first callback after submission: every
            # earlier callback is at or before it. A callback that ran just
            # before the key press can share its time, because the browser
            # clock counts in 0.1 ms steps, so ties count as "before".
            if p["completed"] == 1 and p["t15"] is not None and len(ts) > 1 and ts[-2] > p["t15"]:
                bad.append(f"{p['i']}(log continues past the first callback after submission)")
        add("I1", FAIL if bad else PASS,
            f"frames from the round's first screen to the first callback at/after post-emotion submission, "
            f"{sum(len(v) for v in run.frames_by_round.values())} callbacks; problems: {short(bad) or 'none'}")
        mism = [p["i"] for p in rows if p["late"] is None or p["late"] != late_count(run, p["i"])]
        total_csv = sum(p["late"] or 0 for p in rows)
        total_log = sum(late_count(run, i) for i in run.frames_by_round)
        ok = not mism and total_csv == total_log
        add("I2", PASS if ok else FAIL,
            f"intervals > 1.5 x {NOMINAL:.3f} ms: rounds.csv total {total_csv}, frame log recount {total_log}; "
            f"per-round mismatches: {short(mism) or 'none'}")

    # I3: what the timestamps mean is documented (build); the file part is one clock.
    bad = []
    for p in rows:
        ts = frame_times(run, p["i"])
        if ts and p["t15"] is not None and not ts[0] <= p["t15"] <= ts[-1]:
            bad.append(p["i"])
    add("I3", FAIL if bad else PASS,
        "onsets are requestAnimationFrame callback times and responses are keydown-processing times on "
        "performance.now() (build, see a7_report.md); file part: responses fall inside the same-clock frame log; "
        f"violations: {short(bad) or 'none'}")

    # I4: achieved timing summary for this run.
    ts_all = []
    for fr in run.frames_by_round.values():
        t = [x for _, x in fr if x is not None]
        ts_all += [b - a for a, b in zip(t, t[1:])]
    ann = [p["on"][0] - p["t14"] for p in rows if p["on"] and p["on"][0] is not None and p["t14"] is not None]
    hint = [p["t21"] - p["t19"] for p in rows if p["t21"] is not None and p["t19"] is not None]
    fin = [p["t23"] - p["subs"][-1] for p in rows if p["t23"] is not None and p["subs"]]

    def summ(name, xs, target):
        if not xs:
            return f"{name}: none"
        flagged = sum(1 for x in xs if abs(x - target) > NOMINAL)
        return (f"{name} {min(xs):.1f}/{statistics.median(xs):.1f}/{max(xs):.1f} ms "
                f"(min/median/max, target {target}), {flagged} beyond one frame")
    parts = [summ("announcement", ann, 1250), summ("hint", hint, 1000), summ("final typing delay", fin, 50)]
    if not ts_all:
        add("I4", UND, "; ".join(parts) + "; no frame intervals, so the display rate is unknown")
    else:
        med = statistics.median(ts_all)
        rate_ok = abs(med - NOMINAL) <= 0.1 * NOMINAL
        flagged = any(abs(x - tg) > NOMINAL for xs, tg in ((ann, 1250), (hint, 1000), (fin, 50)) for x in xs)
        label = (run.meta or {}).get("run_label", "?")
        add("I4", PASS if (rate_ok and not flagged) else FAIL,
            f"run '{label}': median frame interval {med:.2f} ms "
            f"({'matches' if rate_ok else 'does not match'} the 60 Hz nominal {NOMINAL:.2f}); " + "; ".join(parts))
    return out


# ---------------------------------------------------------------- main
ORDER = ([f"D{k}" for k in range(1, 7)] + [f"Q{k}" for k in range(1, 10)] + [f"O{k}" for k in range(1, 29)]
         + ["O*"] + [f"I{k}" for k in range(1, 5)])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("runs", nargs="+", help="run folders (each with trials.csv, rounds.csv, ...)")
    ap.add_argument("--matrix", help="write a property x run verdict matrix CSV here")
    ap.add_argument("--quiet", action="store_true", help="print only the summary line per run")
    args = ap.parse_args(argv)

    any_fail = False
    matrix = {}
    for folder in args.runs:
        run = Run(folder)
        results = sorted(check_run(run), key=lambda x: ORDER.index(x[0]) if x[0] in ORDER else 999)
        name = run.folder.name
        counts = {v: sum(1 for _, vv, _ in results if vv == v) for v in (PASS, FAIL, PILOT, UND)}
        any_fail |= counts[FAIL] > 0
        print(f"== {name}: {counts[PASS]} PASS, {counts[FAIL]} FAIL, {counts[PILOT]} PILOT, {counts[UND]} UNDETERMINED")
        if not args.quiet:
            for pid, verdict, ev in results:
                print(f"{pid:4} {verdict:12} {ev}")
        for pid, verdict, ev in results:
            matrix.setdefault(pid, {})[name] = (verdict, ev)
    if args.matrix:
        names = [Path(f).name for f in args.runs]
        with open(args.matrix, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["property"] + names + ["evidence (" + names[0] + ")"])
            for pid in sorted(matrix, key=lambda x: ORDER.index(x) if x in ORDER else 999):
                row = matrix[pid]
                w.writerow([pid] + [row.get(n, ("", ""))[0] for n in names] + [row.get(names[0], ("", ""))[1]])
    return 1 if any_fail else 0


if __name__ == "__main__":
    sys.exit(main())
