# Assignment 7: helping task

PSY 8683, Fall 2026. Hedayatullah Hakimi.

One task from my first-year project: 60 rounds with one simulated partner,
D.J., who helps on exactly 18 rounds. Each round asks for an expected chance
of help and a feeling rating, shows the outcome, requires a short typing task
after no help, and asks for the feeling rating again. `spec.md` is the
specification; the tag `spec-v1` is the frozen version.

## What is here

| Path | What it is |
|---|---|
| `spec.md` | Specification: methods, properties (D, Q, O, I), traceability, revision log |
| `experiment/` | The task (jsPsych 8, plain JavaScript), images and vendored jsPsych |
| `experiment/a7_prng.js` | Seeded generator for the 18/42 outcome schedule (D3-D5) |
| `experiment/a7_recorder.js` | Writes `trials.csv` and `rounds.csv` (O1-O28) |
| `experiment/a7_frames.js` | Frame-interval logger, writes `frames.csv` (I1, I2) |
| `serve.py` | Local server: serves the task and saves each run's files |
| `check_a7.py` | Checker: PASS / FAIL / PILOT / UNDETERMINED for every property |
| `faults/` | Edited copies of run files that specific checks must FAIL |
| `data/` | Every Run-mode run, one folder per run |
| `tests/autopilot.js` | Development autopilot (synthetic key events; never used as data) |
| `a7_report.md` | Verification matrix, fixes, timing audit |
| `build_log.md` | What was done and when, ending with the AI-use note |

## Requirements

- Python 3.9 or newer (standard library only; the course `uv` environment works).
- A desktop browser (Chrome or another Chromium browser was used) and a keyboard.

## Run the task

From a fresh clone, in the repository folder:

```bash
python3 serve.py
```

Open <http://localhost:8683>, enter the participant number, keep seed `8683`
unless there is a reason to change it, pick the run label, and press
**Start task**. The browser switches to full screen. Each run is saved to
`data/p<NN>_<label>_<run>/` as `trials.csv`, `rounds.csv`, `frames.csv` and
`meta.json`. Stop the server with Ctrl+C.

The same participant number and seed always give the same outcome order.

## Check the runs

```bash
python3 check_a7.py data/*/
python3 check_a7.py data/*/ --matrix verification_matrix.csv
python3 check_a7.py faults/*/
```

Every property gets a verdict and the evidence behind it. The exit code is 1
if any property FAILs. Each folder in `faults/` should FAIL the check named in
`faults/README.md`.

## Not included

Questionnaires, recruitment, credit, demographics, debriefing and the
analysis plan belong to the larger study and are outside this assignment
(spec M3). No data from real participants is in this repository.
