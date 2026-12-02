// Assignment 7: output recorder (spec O1-O28, M4).
//
// Loaded after jsPsych and a7_prng.js, before experiment_fyp.js.
// It writes three files through serve.py:
//   trials.csv  planned list, one row per planned round (O1, O3-O7)
//   rounds.csv  one row per started round, including incomplete rounds
//               (O1-O25, O28)
//   frames.csv  frame callbacks inside each round (O1-O4, O26-O27); filled
//               only when the frame logger (a7_frames.js) is loaded
//
// Clock: every time is performance.now() milliseconds (one monotonic clock
// per page). Screen onsets are the timestamp of the first
// requestAnimationFrame callback after jsPsych has put the screen into the
// page (a callback time, not a measured display change; see spec I3).
// Response times are the performance.now() value at which the accepted Space
// keydown was processed.
(function () {
  const cfg = window.A7_CONFIG;
  if (!cfg) throw new Error('A7_CONFIG missing: start the task from index.html.');

  const NOMINAL_FRAME_MS = 1000 / 60;
  const PARTNER_ID = 'DJ';
  const N_ROUNDS = 60;
  const BREAK_AFTER = new Set([15, 30, 45]);

  const runId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2));

  const A7 = {
    config: cfg,
    runId,
    NOMINAL_FRAME_MS,
    random: window.A7Prng.scheduleStream(cfg.seed, cfg.participant),
    rounds: new Map(),
    current: null,
    lastSpaceDown: null,
    saveErrors: 0,
    saved: false,
  };
  window.A7 = A7;

  // ---------- helpers ----------
  function nextFrame(cb) {
    if (window.A7Frames) window.A7Frames.nextFrame(cb);
    else requestAnimationFrame(cb);
  }

  function csvCell(v) {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(header, rows) {
    return [header.join(',')].concat(rows.map(r => header.map(h => csvCell(r[h])).join(','))).join('\n') + '\n';
  }

  // Saves run one at a time, in order, so an older rounds.csv can never
  // overwrite a newer one.
  let queue = Promise.resolve();
  function post(file, mode, text) {
    queue = queue.then(() => fetch('/a7/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ run_id: runId, participant: cfg.participant, label: cfg.label, file, mode, text })
    }).then(r => { if (!r.ok) throw new Error('save failed: ' + r.status); return r.json(); })
      .then(j => { A7.folder = j.folder; return j; })
      .catch(err => { A7.saveErrors++; console.error(err); }));
    return queue;
  }

  // Capture-phase listener: runs before any task handler, so it marks when the
  // accepting handler is about to process the key.
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat) A7.lastSpaceDown = performance.now();
  }, true);

  function acceptedTime() {
    const now = performance.now();
    return (A7.lastSpaceDown !== null && now - A7.lastSpaceDown < 50) ? A7.lastSpaceDown : now;
  }

  // ---------- planned list ----------
  const TRIALS_HEADER = ['participant_number', 'seed', 'trial_index', 'partner_id', 'planned_help', 'break_after'];
  A7.writeTrials = function (schedule) {
    A7.schedule = schedule.slice();
    const rows = schedule.map((h, i) => ({
      participant_number: cfg.participant, seed: cfg.seed, trial_index: i + 1,
      partner_id: PARTNER_ID, planned_help: h, break_after: BREAK_AFTER.has(i + 1) ? 1 : 0,
    }));
    return post('trials.csv', 'write', toCsv(TRIALS_HEADER, rows));
  };

  // ---------- rounds ----------
  const ROUNDS_HEADER = ['participant_number', 'run_id', 'seed', 'trial_index', 'partner_id', 'planned_help',
    'break_after', 'presented_help', 'expectancy', 'emotion_pre', 'emotion_post', 'typing_entries', 'completed',
    'trial_onset_ms', 'trial_offset_ms', 'rating_onsets_ms', 'rating_responses_ms', 'rating_rts_ms',
    'outcome_onset_ms', 'outcome_response_ms', 'hint_onset_ms', 'typing_onset_ms', 'typing_offset_ms',
    'late_frame_intervals', 'nominal_frame_ms', 'typing_submit_ms'];

  function newRound(i) {
    return {
      participant_number: cfg.participant, run_id: runId, seed: cfg.seed, trial_index: i, partner_id: PARTNER_ID,
      planned_help: A7.schedule[i - 1], break_after: BREAK_AFTER.has(i) ? 1 : 0,
      presented_help: null, expectancy: null, emotion_pre: null, emotion_post: null, typing_entries: 0,
      completed: 0, trial_onset_ms: null, trial_offset_ms: null,
      onsets: [null, null, null], responses: [null, null, null],
      outcome_onset_ms: null, outcome_response_ms: null, hint_onset_ms: null,
      typing_onset_ms: null, typing_offset_ms: null, late_frame_intervals: null,
      nominal_frame_ms: NOMINAL_FRAME_MS, submits: [],
    };
  }

  function roundRow(r) {
    const rts = r.onsets.map((o, k) => (o === null || r.responses[k] === null) ? null : r.responses[k] - o);
    return Object.assign({}, r, {
      rating_onsets_ms: JSON.stringify(r.onsets),
      rating_responses_ms: JSON.stringify(r.responses),
      rating_rts_ms: JSON.stringify(rts),
      typing_submit_ms: JSON.stringify(r.submits),
    });
  }

  function flush() {
    // A round that has not closed yet (still running, or an interrupted run)
    // gets the count from the frames logged so far, so O24 always matches
    // the frames saved with it.
    if (window.A7Frames && A7.current && A7.current.completed !== 1) {
      A7.current.late_frame_intervals = window.A7Frames.lateCount(A7.current.trial_index);
    }
    const rows = Array.from(A7.rounds.values()).map(roundRow);
    const jobs = [post('rounds.csv', 'write', toCsv(ROUNDS_HEADER, rows))];
    if (window.A7Frames) {
      const text = window.A7Frames.drainCsv(cfg.participant, runId, cfg.seed);
      if (text) jobs.push(post('frames.csv', 'append', text));
    }
    return Promise.all(jobs);
  }
  A7.flush = flush;

  function isMain(d) { return d && d.is_practice === false && Number.isInteger(d.trial_number); }

  // ---------- jsPsych hooks ----------
  A7.onTrialStart = function (trial) {
    const d = trial.data || {};
    if (!isMain(d)) return;
    const i = d.trial_number;
    let r = A7.rounds.get(i);
    if (d.event_type === 'fixation') {
      r = newRound(i);
      A7.rounds.set(i, r);
      A7.current = r;
      if (window.A7Frames) window.A7Frames.startRound(i);
    }
    if (!r) return;
    const kind = d.event_type === 'emotion_rating' ? 'emotion_' + d.rating_timing : d.event_type;
    nextFrame(ts => {
      if (kind === 'fixation') r.trial_onset_ms = ts;
      else if (kind === 'expectation') r.onsets[0] = ts;
      else if (kind === 'emotion_pre') r.onsets[1] = ts;
      else if (kind === 'emotion_post') r.onsets[2] = ts;
      else if (kind === 'outcome') r.outcome_onset_ms = ts;
      else if (kind === 'typing_task') r.typing_onset_ms = ts;
    });
  };

  A7.onTrialFinish = function (data) {
    if (!isMain(data)) return;
    const r = A7.rounds.get(data.trial_number);
    if (!r) return;
    const kind = data.event_type === 'emotion_rating' ? 'emotion_' + data.rating_timing : data.event_type;
    if (kind === 'expectation') { r.responses[0] = acceptedTime(); r.expectancy = data.response; }
    else if (kind === 'emotion_pre') { r.responses[1] = acceptedTime(); r.emotion_pre = data.response; }
    else if (kind === 'outcome') { r.outcome_response_ms = acceptedTime(); r.presented_help = data.outcome; }
    else if (kind === 'typing_task') { r.typing_offset_ms = performance.now(); }
    else if (kind === 'emotion_post') {
      r.responses[2] = acceptedTime();
      r.trial_offset_ms = r.responses[2];
      r.emotion_post = data.response;
      r.completed = 1;
      if (window.A7Frames) {
        window.A7Frames.endRoundAfterNextFrame(r.trial_index, count => { r.late_frame_intervals = count; flush(); },
          r.trial_offset_ms);
        return;
      }
    }
    flush();
  };

  // Called from the outcome screen when the hint becomes visible.
  A7.hintShown = function () {
    const r = A7.current;
    if (r) nextFrame(ts => { if (r.hint_onset_ms === null) r.hint_onset_ms = ts; });
  };

  // Called from the typing task for each accepted entry.
  A7.typingSubmit = function (t) {
    const r = A7.current;
    if (r) { r.submits.push(t); r.typing_entries = r.submits.length; }
  };

  A7.writeMeta = function () {
    const meta = {
      participant_number: cfg.participant, seed: cfg.seed, run_label: cfg.label, run_id: runId,
      generator_version: window.A7Prng.GENERATOR_VERSION, started_at: new Date().toISOString(),
      user_agent: navigator.userAgent, screen: { width: screen.width, height: screen.height },
      device_pixel_ratio: window.devicePixelRatio, nominal_frame_ms: NOMINAL_FRAME_MS,
      frame_logger: !!window.A7Frames,
    };
    return post('meta.json', 'write', JSON.stringify(meta, null, 2) + '\n');
  };

  A7.finish = function () {
    const show = (ok) => {
      document.body.innerHTML = '<main style="max-width:760px;margin:3rem auto;font:18px Arial">' +
        '<h1>' + (ok ? 'Run complete' : 'Run finished, but saving had a problem') + '</h1>' +
        '<p>Participant ' + cfg.participant + ', run "' + cfg.label + '".</p>' +
        (ok ? '<p>The files were saved in <code>data/' + (A7.folder || '?') + '</code>.</p>'
            : '<p>Please tell the experimenter. ' + A7.saveErrors + ' save request(s) failed.</p>') +
        '<p>You can close this window.</p></main>';
    };
    flush().then(() => show(A7.saveErrors === 0));
  };
})();
