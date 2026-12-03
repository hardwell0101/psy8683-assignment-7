// Assignment 7 start form: reads participant number, seed and run label,
// then loads the recorder and the experiment (in that order, so the seeded
// schedule exists before the timeline is built) and runs it.
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('could not load ' + src));
    document.body.appendChild(s);
  });
}

// Scripts loaded after the start form, in order. a7_frames.js is optional.
const A7_SCRIPTS = ['a7_frames.js', 'a7_recorder.js', 'experiment_fyp.js'];

document.getElementById('run-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const participant = Number(document.getElementById('participant').value);
  const seed = Number(document.getElementById('seed').value);
  const label = document.getElementById('label').value;
  const err = document.getElementById('start-error');
  if (!Number.isInteger(participant) || participant < 1 || participant > 999) { err.textContent = 'Participant number must be a whole number from 1 to 999.'; return; }
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) { err.textContent = 'Seed must be a whole number from 0 to 4294967295.'; return; }
  if (!label) { err.textContent = 'Choose a run label.'; return; }
  window.A7_CONFIG = { participant, seed, label };
  try {
    for (const src of A7_SCRIPTS) {
      try { await loadScript(src); }
      catch (loadErr) { if (src !== 'a7_frames.js') throw loadErr; }
    }
    await Promise.all([A7.writeMeta(), A7.writeTrials(main_outcome_schedule)]);
    if (A7.saveErrors > 0) { err.textContent = 'Could not save to this computer. Start the task with "python3 serve.py".'; return; }
  } catch (loadErr) {
    err.textContent = String(loadErr);
    return;
  }
  document.getElementById('review-start').remove();
  jsPsych.run(timeline);
});
