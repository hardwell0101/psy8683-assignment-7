// Assignment 7: frame-interval logger (spec I1-I3, O24, O26-O27).
//
// One requestAnimationFrame loop runs for the whole page. Inside a main round
// it logs every callback time, from the first callback after the round's
// "Next trial starting..." screen is put on the page (that callback is also
// the round's onset, O14) through the first callback at or after the accepted
// post-emotion Space press. Practice, instructions and breaks are not logged.
//
// Every recorded time is the timestamp argument of a requestAnimationFrame
// callback: the browser's time for the frame it is about to draw, on the
// performance.now() clock. It is not a measured display change (spec I3).
(function () {
  const NOMINAL_FRAME_MS = 1000 / 60;
  const LATE_FACTOR = 1.5;

  const F = {
    active: null,         // trial_index being logged, or null
    startPending: null,   // trial_index to start on the next callback
    endPending: null,     // { round, after, cb }
    rounds: new Map(),    // trial_index -> [frame times]
    undrained: [],        // [trial_index, frame_index, time] not yet saved
    waiters: [],
  };

  function lateCount(times) {
    let n = 0;
    for (let k = 1; k < times.length; k++) {
      if (times[k] - times[k - 1] > LATE_FACTOR * NOMINAL_FRAME_MS) n++;
    }
    return n;
  }

  function tick(ts) {
    if (F.startPending !== null) {
      F.active = F.startPending;
      F.startPending = null;
      F.rounds.set(F.active, []);
    }
    if (F.active !== null) {
      const list = F.rounds.get(F.active);
      list.push(ts);
      F.undrained.push([F.active, list.length - 1, ts]);
      const end = F.endPending;
      if (end && end.round === F.active && ts >= end.after) {
        F.active = null;
        F.endPending = null;
        end.cb(lateCount(list));
      }
    }
    const waiting = F.waiters;
    F.waiters = [];
    for (const cb of waiting) cb(ts);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  window.A7Frames = {
    NOMINAL_FRAME_MS,
    // Run cb(timestamp) on the next callback (same timestamp the log uses).
    nextFrame(cb) { F.waiters.push(cb); },
    // Start logging round i on the next callback.
    startRound(i) { F.active = null; F.endPending = null; F.startPending = i; },
    // Keep logging until the first callback at or after `after` (the accepted
    // post-emotion Space time), then stop and report the late-interval count.
    endRoundAfterNextFrame(i, cb, after) {
      F.endPending = { round: i, after: (typeof after === 'number') ? after : performance.now(), cb };
    },
    lateCount(i) { return lateCount(F.rounds.get(i) || []); },
    // CSV rows logged since the last call (header included; serve.py drops it
    // when appending to an existing frames.csv).
    drainCsv(participant, runId, seed) {
      if (!F.undrained.length) return '';
      const rows = F.undrained.map(([i, k, t]) => [participant, runId, seed, i, k, t].join(','));
      F.undrained = [];
      return 'participant_number,run_id,seed,trial_index,frame_index,frame_time_ms\n' + rows.join('\n') + '\n';
    },
  };
})();
