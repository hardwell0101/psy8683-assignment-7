// Development autopilot for the Assignment 7 build (not a participant run).
//
// Paste into the browser console on http://localhost:8683 with serve.py
// started as:  python3 serve.py --data-dir tests/dev-runs
// It fills the start form and answers every screen with synthetic events
// (slider pointerdown/input, Space keydown, typing "1" + Space). Response
// delays are random, and about one outcome in three is continued before the
// 1-second hint so both hint branches occur. Synthetic events are not real
// key presses, so these files test the recorder and checker only; they are
// never used as Run-mode data.
(async function autopilot(opts) {
  const o = Object.assign({ participant: 901, seed: 8683, label: 'other', minMs: 250, maxMs: 700 }, opts || {});
  const st = window.__auto = { phase: 'start', screens: 0, rounds: 0, error: null, done: false };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const disp = () => document.querySelector('.jspsych-display-element') || document.body;
  const space = (target) => {
    const t = target || disp();
    t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
    t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
  };
  const html = () => (document.querySelector('#jspsych-content') || document.body).innerHTML;
  try {
    document.getElementById('participant').value = o.participant;
    document.getElementById('seed').value = o.seed;
    document.getElementById('label').value = o.label;
    document.getElementById('run-form').requestSubmit();
    // Each jsPsych screen replaces the content's children, so the first child
    // element identifies a screen; later changes on the same screen (the hint,
    // the typing progress bar) are not treated as new screens.
    const seen = new WeakSet();
    while (!st.done) {
      await sleep(40);
      if (document.querySelector('h1') && /Run complete|saving had a problem/.test(document.body.textContent)) { st.done = true; break; }
      const content = document.querySelector('#jspsych-content');
      if (!content || !content.firstElementChild || seen.has(content.firstElementChild)) continue;
      seen.add(content.firstElementChild);
      const h = content.innerHTML;
      st.screens++;
      if (content.querySelector('.next-trial-message')) { st.phase = 'fixation'; continue; }
      if (/full screen mode/.test(h)) { await sleep(300); const b = content.querySelector('.jspsych-btn'); if (b) b.click(); continue; }
      const slider = content.querySelector('.jspsych-slider');
      if (slider) {
        st.phase = 'slider';
        await sleep(rnd(o.minMs, o.maxMs));
        slider.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        const min = Number(slider.min), max = Number(slider.max);
        slider.value = String(Math.round(rnd(min, max)));
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
        await sleep(rnd(100, 250));
        space();
        continue;
      }
      const box = content.querySelector('#ones-box');
      if (box) {
        st.phase = 'typing';
        for (let k = 0; k < 20; k++) {
          await sleep(k === 0 ? rnd(150, 400) : rnd(270, 380));
          box.value = '1';
          box.dispatchEvent(new Event('input', { bubbles: true }));
          box.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
        }
        continue;
      }
      if (content.querySelector('#continue-message')) {
        st.phase = 'outcome';
        await sleep(Math.random() < 0.33 ? rnd(450, 900) : rnd(1150, 1600));
        space();
        if (/chose to/.test(h)) st.rounds++;
        continue;
      }
      // Instructions, slider examples, block intro/transition screens.
      st.phase = 'space-screen';
      await sleep(rnd(500, 800));
      space();
    }
  } catch (e) { st.error = String(e && e.stack || e); }
})();
