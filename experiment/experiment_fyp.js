// Get SONA ID from URL
const urlParams = new URLSearchParams(window.location.search);
const sona_id = urlParams.get('sona_id');

// Review-only: no SONA requests and no hosted collection.
const jsPsych = initJsPsych({
  // Assignment 7 recorder hooks (a7_recorder.js). No effect without window.A7.
  on_trial_start: (trial) => { if (window.A7) A7.onTrialStart(trial); },
  on_trial_finish: (data) => { if (window.A7) A7.onTrialFinish(data); },
  on_finish: () => {
    if (window.A7) { A7.finish(); return; }
    document.body.innerHTML = '<main style="max-width:760px;margin:3rem auto;font:18px Arial"><h1>Review completed</h1><p>This local review has not issued course credit or submitted study data.</p><button id="download-review">Download test responses</button></main>';
    document.getElementById('download-review').onclick = () => jsPsych.data.get().localSave('json', 'fyp-source-review.json');
  }
});
jsPsych.data.addProperties({ sona_id: sona_id, study_version: 'fyp-person-review-2026-10-27', review_only: true, outcome_schedule: 'fixed_18_of_60_shuffled_per_run', target_help_count: 18, target_trial_count: 60 });

// Preload all images
const preload = {
  type: jsPsychPreload,
  images: [
    'Benefactor A.png',
    'Benefactor B.png',
    'HELP.png',
    'NO HELP.png',
    'emotion_rating_person_example_light.png'
  ]
};

// Fullscreen trial
let removeFullscreenSpace = null;
const fullscreen_trial = {
  type: jsPsychFullscreen,
  fullscreen_mode: true,
  message: '<p>The experiment will switch to full screen mode when you press SPACEBAR or the button below.</p>',
  button_label: 'Press SPACEBAR or click here to begin',
  on_load: function () {
    function spaceHandler(e) {
      if (e.code === 'Space') {
        e.preventDefault();
        const btn = document.querySelector('.jspsych-btn');
        if (btn) {
          btn.click();
          document.removeEventListener('keydown', spaceHandler);
        }
      }
    }
    document.addEventListener('keydown', spaceHandler);
    removeFullscreenSpace = () => document.removeEventListener('keydown', spaceHandler);
  },
  on_finish: function () { if (removeFullscreenSpace) removeFullscreenSpace(); }
};

// ============ CONFIGURATION ============

const TRIALS_PER_BLOCK = 15;

const selected_benefactor = { id: 1, name: "D.J.", help_prob: 0.30, image: "Benefactor B.png" };
const practice_benefactor = { id: 0, name: "Z.I.", help_prob: 0.50, image: "Benefactor A.png" };
const block_rating_types = ['emotion', 'emotion', 'emotion', 'emotion'];

// Exactly 18 helpful and 42 unhelpful outcomes, shuffled once for each run.
// This fixes the total without imposing a common order across participants.
function createMainOutcomeSchedule(random = Math.random) {
  const schedule = Array(18).fill(1).concat(Array(42).fill(0));
  for (let i = schedule.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [schedule[i], schedule[j]] = [schedule[j], schedule[i]];
  }
  return schedule;
}
// Assignment 7 (spec D5): draw from the seeded stream for this participant
// number and seed, so the same inputs reproduce the same list.
const main_outcome_schedule = createMainOutcomeSchedule(window.A7 ? A7.random : Math.random);

// Helper variables for demographics
let lastGenderSelfDescribe = '';
let lastRaceOtherText = '';

// ============ CORE TRIAL FUNCTIONS ============

// Fixation screen
// Assignment 7 fix (Q4): a 1250 ms timer started before the screen is drawn
// sometimes ends just after a frame edge, so the next screen waits one more
// frame (76 instead of 75 at 60 Hz). With the frame logger loaded, the 1250 ms
// is counted from the screen's onset frame and the timer ends half a frame
// early, so the next screen is drawn on the frame at 1250 ms. Without the
// logger the original 1250 ms timer is kept.
function fixation_screen() {
  const stimulus = '<div class="next-trial-message">Next trial starting...</div>';
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: stimulus,
    choices: "NO_KEYS",
    trial_duration: () => (window.A7Frames ? null : 1250),
    data: { event_type: 'fixation' },
    on_load: function () {
      if (!window.A7Frames) return;
      window.A7Frames.nextFrame(t0 => window.A7Frames.nextFrame(t1 => {
        const wait = t0 + 1250 - (t1 - t0) / 2 - performance.now();
        jsPsych.pluginAPI.setTimeout(
          () => jsPsych.finishTrial({ rt: null, stimulus: stimulus, response: null }),
          Math.max(0, wait));
      }));
    }
  };
}

// Expectation rating — uses Study 1 wording (no coin flips)
function expectation_trial(benefactor, trial_num, is_practice = false) {
  return {
    type: jsPsychHtmlSliderResponse,
    stimulus: `
      <div class="expectation-container">
        <h2>${benefactor.name}</h2>
        <img src="${benefactor.image}" class="benefactor-image" alt="${benefactor.name}">
        <p class="slider-question-title">How likely is ${benefactor.name} to help you on this trial?</p>
      </div>
      <div class="spacebar-instruction">Press SPACEBAR to continue</div>`,
    labels: [
      '<span style="font-size:18px;">0%</span><br><span style="font-size:16px;">Definitely will not help</span>',
      '<span style="font-size:18px;">10%</span>',
      '<span style="font-size:18px;">20%</span>',
      '<span style="font-size:18px;">30%</span>',
      '<span style="font-size:18px;">40%</span>',
      '<span style="font-size:18px;">50%</span>',
      '<span style="font-size:18px;">60%</span>',
      '<span style="font-size:18px;">70%</span>',
      '<span style="font-size:18px;">80%</span>',
      '<span style="font-size:18px;">90%</span>',
      '<span style="font-size:18px;">100%</span><br><span style="font-size:16px;">Definitely will help</span>'
    ],
    min: 0,
    max: 100,
    slider_start: 50,
    slider_width: 800,
    require_movement: true,
    button_label: 'Continue',
    prompt: '<br><br><br><p class="slider-instruction">Click on the bar to move the slider. You must click somewhere to register a response.</p>',
    data: {
      event_type: 'expectation',
      benefactor_id: benefactor.id,
      benefactor_name: benefactor.name,
      help_probability: benefactor.help_prob,
      trial_number: trial_num,
      is_practice
    },
    on_load: function () {
      const continueBtn = document.querySelector('.jspsych-btn');
      if (continueBtn) {
        continueBtn.style.display = 'none';
        continueBtn.style.visibility = 'hidden';
        continueBtn.style.opacity = '0';
        continueBtn.style.position = 'absolute';
        continueBtn.style.left = '-9999px';
      }
      const sliderContainer = document.querySelector('.jspsych-html-slider-response-container');
      if (sliderContainer) {
        const wrapper = document.createElement('div');
        wrapper.className = 'slider-container-wrapper';
        sliderContainer.parentNode.insertBefore(wrapper, sliderContainer);
        wrapper.appendChild(sliderContainer);
      }
      const slider = document.querySelector('.jspsych-slider');
      if (!slider) return;
      const start = Number(slider.value);
      let moved = false;
      const markMoved = () => { moved = true; };
      slider.addEventListener('pointerdown', markMoved);
      slider.addEventListener('input', markMoved);
      slider.addEventListener('change', markMoved);
      document.addEventListener('keydown', function spaceHandler(e) {
        if (e.code === 'Space') {
          if (!moved) { e.preventDefault(); return; }
          e.preventDefault();
          const btn = document.querySelector('.jspsych-btn');
          if (btn && !btn.disabled) { btn.click(); document.removeEventListener('keydown', spaceHandler); }
        }
      });
    }
  };
}

// Outcome screen
function outcome_screen(benefactor, outcome01, is_practice = false) {
  const helped = outcome01 === 1;
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div style="min-height: 500px; display: flex; flex-direction: column; justify-content: center; align-items: center;">
        <img src="${helped ? 'HELP.png' : 'NO HELP.png'}" class="outcome-image" alt="${helped ? 'Help' : 'No Help'}">
        <div class="outcome-box ${helped ? 'help-outcome' : 'no-help-outcome'}">
          <p>${benefactor.name} chose to ${helped ? 'HELP' : 'NOT HELP'} you.</p>
          ${helped
            ? '<p>They completed the typing task for you.</p>'
            : '<p>You will need to complete the typing task yourself next.</p>'}
        </div>
        <p class="slider-instruction" id="continue-message" style="visibility:hidden; margin-top:20px;">Press SPACEBAR to continue</p>
      </div>
    `,
    choices: [' '],
    trial_duration: null,
    data: {
      event_type: 'outcome',
      benefactor_id: benefactor.id,
      benefactor_name: benefactor.name,
      help_probability: benefactor.help_prob,
      outcome: outcome01,
      is_practice
    },
    on_load: function () {
      setTimeout(() => {
        const msg = document.getElementById('continue-message');
        if (msg) {
          msg.style.visibility = 'visible';
          if (window.A7 && !is_practice) A7.hintShown();
        }
      }, 1000);
    },
    on_finish: function (data) {
      const prev = jsPsych.data.get().filter({ event_type: 'expectation' }).last(1).values()[0];
      if (prev) data.expectation = prev.response;
    }
  };
}

// Typing task
function typing_task(is_practice = false) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div class="typing-task center">
        <h2>Typing Task</h2>
        <p>Type <strong>1</strong> and press <strong>SPACEBAR</strong> to submit.</p>
        <p class="muted">Repeat 20 times.</p>
        <div class="input-wrap">
          <input type="text" class="ones-box" id="ones-box" maxlength="1"
                 autocomplete="off" autocapitalize="off" spellcheck="false" />
        </div>
        <div class="progress-bar-container">
          <div class="progress-bar-fill" id="progress-fill" style="width:0%"></div>
        </div>
        <div class="progress-text" id="progress-text">Progress: 0 / 20</div>
      </div>
    `,
    choices: "NO_KEYS",
    data: { event_type: 'typing_task', is_practice },
    on_load: () => {
      const input = document.getElementById('ones-box');
      const progressFill = document.getElementById('progress-fill');
      const progressText = document.getElementById('progress-text');
      let count = 0;
      const target = 20;
      let canSubmit = true;
      input.focus();
      input.addEventListener('paste', e => e.preventDefault());
      const handleKey = (e) => {
        if (e.key === ' ' && input.value === '1' && canSubmit) {
          e.preventDefault();
          if (window.A7 && !is_practice) A7.typingSubmit(performance.now());
          canSubmit = false;
          count++;
          const percent = (count / target) * 100;
          progressFill.style.width = percent + '%';
          progressText.textContent = `Progress: ${count} / ${target}`;
          input.value = '';
          if (count >= target) {
            input.removeEventListener('keydown', handleKey);
            input.blur();
            setTimeout(() => { jsPsych.finishTrial({ typing_completed: true, typing_count: count }); }, 50);
          } else {
            setTimeout(() => { canSubmit = true; input.focus(); }, 250);
          }
        }
      };
      input.addEventListener('keydown', handleKey);
      input.addEventListener('input', () => { if (input.value !== '1' && input.value !== '') input.value = ''; });
    }
  };
}

// Shared slider on_load logic
function addSliderDelay(onLoadFunction) {
  return function () { onLoadFunction(); };
}

function makeSliderOnLoad() {
  const continueBtn = document.querySelector('.jspsych-btn');
  if (continueBtn) {
    continueBtn.style.display = 'none';
    continueBtn.style.visibility = 'hidden';
    continueBtn.style.opacity = '0';
    continueBtn.style.position = 'absolute';
    continueBtn.style.left = '-9999px';
  }
  const sliderContainer = document.querySelector('.jspsych-html-slider-response-container');
  if (sliderContainer) {
    const wrapper = document.createElement('div');
    wrapper.className = 'slider-container-wrapper';
    sliderContainer.parentNode.insertBefore(wrapper, sliderContainer);
    wrapper.appendChild(sliderContainer);
  }
  const slider = document.querySelector('.jspsych-slider');
  if (!slider) return;
  const start = Number(slider.value);
  let moved = false;
  const markMoved = () => { moved = true; };
      slider.addEventListener('pointerdown', markMoved);
  slider.addEventListener('input', markMoved);
  slider.addEventListener('change', markMoved);
  document.addEventListener('keydown', function spaceHandler(e) {
    if (e.code === 'Space') {
      if (!moved) { e.preventDefault(); return; }
      e.preventDefault();
      const btn = document.querySelector('.jspsych-btn');
      if (btn && !btn.disabled) { btn.click(); document.removeEventListener('keydown', spaceHandler); }
    }
  });
}

// ============ RATING FUNCTIONS ============
// Labels use Study 2 wording from docx

// Emotion rating — Study 2 wording
function emotion_rating(is_practice, received_help, timing, benefactor_name) {
  is_practice = (typeof is_practice !== 'undefined') ? is_practice : false;
  received_help = (typeof received_help !== 'undefined') ? received_help : null;
  timing = (typeof timing !== 'undefined') ? timing : 'post';
  benefactor_name = (typeof benefactor_name !== 'undefined') ? benefactor_name : null;

  const questionText = 'Please rate your EMOTIONS about this person right now.<br><span style="font-size:18px;">(i.e., how much you actively feel positive or negative emotions toward them)</span>';

  let headerContent;
  if (received_help === null) {
    headerContent = `
      <div class="header-placeholder">
        <div style="height:100px; width:520px;"></div>
        <p class="slider-question-title">${questionText}</p>
      </div>`;
  } else if (received_help) {
    headerContent = `
      <div class="header-placeholder">
        <div class="outcome-reminder-wrapper">
          <div class="outcome-reminder help-border">
            <span>${benefactor_name ? benefactor_name + ' ' : ''}chose to HELP you.</span>
            <img src="HELP.png" alt="Help">
          </div>
        </div>
        <p class="slider-question-title">${questionText}</p>
      </div>`;
  } else {
    headerContent = `
      <div class="header-placeholder">
        <div class="outcome-reminder-wrapper">
          <div class="outcome-reminder no-help-border">
            <span>${benefactor_name ? benefactor_name + ' ' : ''}chose to NOT HELP you.</span>
            <img src="NO HELP.png" alt="No Help">
          </div>
        </div>
        <p class="slider-question-title">${questionText}</p>
      </div>`;
  }

  return {
    type: jsPsychHtmlSliderResponse,
    stimulus: headerContent + `<div class="spacebar-instruction">Press SPACEBAR to continue</div>`,
    // Slider labels matching Study 2 image: sad, worried, frustrated, annoyed / happy, joyful, grateful, relieved
    labels: [
      '<span style="font-size:22px;">Very Negative</span><br><span style="font-size:14px;">(e.g., sad, worried, frustrated, annoyed)</span>',
      '<span style="font-size:22px;">Neutral</span>',
      '<span style="font-size:22px;">Very Positive</span><br><span style="font-size:14px;">(e.g., happy, joyful, grateful, relieved)</span>'
    ],
    min: -100,
    max: 100,
    slider_start: 0,
    slider_width: 800,
    require_movement: true,
    button_label: 'Continue',
    prompt: '<br><br><br><p class="slider-instruction">Click on the bar to move the slider. You must click somewhere to register a response.</p>',
    data: { event_type: 'emotion_rating', is_practice, received_help, rating_timing: timing },
    on_load: addSliderDelay(makeSliderOnLoad)
  };
}

// ============ ROUND BUILDER ============
// All trials include pre-rating (before outcome) and post-rating (after outcome)
function build_round(benefactor, trial_num, is_practice = false, forced_outcome = null, rating_type = 'emotion') {
  if (!is_practice && forced_outcome === null) {
    throw new Error('Main trials require an outcome from the fixed-count schedule.');
  }
  const outcome = forced_outcome !== null
    ? forced_outcome
    : (Math.random() < benefactor.help_prob ? 1 : 0);

  const seq = [];

  if (!is_practice) seq.push(fixation_screen());

  // 1. Expectation rating
  seq.push(expectation_trial(benefactor, trial_num, is_practice));

  // 2. Pre-outcome rating (always)
  if (rating_type === 'emotion') {
    seq.push(emotion_rating(is_practice, null, 'pre'));
  } else {
    throw new Error('This FYP draft only supports emotion ratings.');
  }

  // 3. Outcome
  seq.push(outcome_screen(benefactor, outcome, is_practice));

  // 4. Typing task if not helped
  if (outcome === 0) seq.push(typing_task(is_practice));

  // 5. Post-outcome rating (always)
  if (rating_type === 'emotion') {
    seq.push(emotion_rating(is_practice, outcome === 1, 'post', benefactor.name));
  } else {
    throw new Error('This FYP draft only supports emotion ratings.');
  }

  // Explicit identifiers on every event, without changing the trial sequence.
  seq.forEach(event => {
    event.data = { ...event.data, benefactor_id: benefactor.id,
      benefactor_name: benefactor.name, help_probability: benefactor.help_prob,
      help_probability_type: is_practice ? 'practice_setting' : 'marginal_before_sequence_draw',
      trial_number: trial_num, block_number: is_practice ? null : Math.ceil(trial_num / TRIALS_PER_BLOCK),
      is_practice };
  });
  return seq;
}

// ============ BLOCK INTRO / TRANSITION SCREENS ============

function build_block_screens(block_num, benefactor, rating_type) {
  const content = block_num === 1
    ? `<div class="benefactor-intro-container">
        <h2>You are about to start interacting with ${benefactor.name}.</h2>
        <img src="${benefactor.image}" class="benefactor-image" alt="${benefactor.name}">
        <p>You will interact with this same person for the whole task.</p>
        <p>When you are ready, press the SPACEBAR to begin.</p>
      </div>`
    : `<div class="block-transition-container">
        <p>You have completed section ${block_num - 1} of 4.</p>
        <p>You may take a short break here if needed.</p>
        <p>For the next section, you will continue interacting with the same partner as before.</p>
        <p>Press SPACEBAR to begin the next section.</p>
      </div>`;
  return [{
    type: jsPsychHtmlKeyboardResponse,
    stimulus: content + '<div class="spacebar-instruction">Press SPACEBAR to continue</div>',
    choices: [' '],
    data: { event_type: block_num === 1 ? 'block_intro' : 'block_transition',
      block_number: block_num, block_rating_type: rating_type }
  }];
}

// ============ INSTRUCTION SCREEN HELPER ============

function instruction_screen(content) {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div class="instruction-text">
        ${content}
      </div>
      <div class="spacebar-instruction">Press SPACEBAR to continue</div>
    `,
    choices: "NO_KEYS",
    data: { event_type: 'instruction' },
    on_load: function () {
      // Clean up any survey overlay that may have persisted from a previous screen
      const ov = document.getElementById('survey-fixed-overlay');
      if (ov) ov.remove();
      const guardMs = 400;
      const t0 = performance.now();
      function spaceHandler(e) {
        if (e.code === 'Space') {
          e.preventDefault();
          if (performance.now() - t0 < guardMs) return;
          document.removeEventListener('keydown', spaceHandler);
          jsPsych.finishTrial();
        }
      }
      document.addEventListener('keydown', spaceHandler);
    }
  };
}

// ============ INSTRUCTION SCREENS ============

// === SECTION 1: SETUP & INTRODUCTION ===

const welcome_screen = instruction_screen(`
  <div class="welcome-container">
    <h1>Welcome</h1>
    <p>Thank you for participating in this study.</p>
  </div>
`);

const introduction_screen = instruction_screen(`
  <p>Welcome to the second part of this study. This task is designed to explore people's impressions, feelings, and judgments when interacting with other people. There are no right or wrong answers at any point. We are interested only in your honest impressions and reactions throughout the task.</p>
  <p>This section of the study will take about 25-30 minutes.</p>
`);

const overview_screen = instruction_screen(`
  <h2>Overview of the Study</h2>
  <p>During this study you will complete a series of trials that involve interacting with another person. On each trial, the person could choose to help you or not to help you.</p>
  <p>The person's choices reflect the responses of a real participant who completed a previous version of this study.</p>
  <p>On a given trial, if the person chose to help you, that means they completed a small typing task for you (typing the number 1 twenty times), so that you do not have to do it.</p>
  <p>If they did not choose to help you, you will need to complete that typing task yourself for that trial.</p>
  <p>Your goal in this task is to form impressions of the person you interact with, based on their choices of whether to help you or not.</p>
`);

const how_each_trial_works = instruction_screen(`
  <h2>How Each Trial Works</h2>
  <ol style="margin-bottom: 20px;">
    <li style="margin-bottom: 18px;"><strong>Expectation Rating:</strong> You will estimate how likely the person is to help you using a slider.</li>
    <li><strong>Outcome:</strong> You will then see what they decided. If they help, that means they completed a typing task for you. If they do not help, you will complete that typing task yourself.</li>
  </ol>
  <p>Let's try two short practice trials so you know what to expect.</p>
`);

// === SECTION 2: INITIAL PRACTICE TRIALS ===

const practice_help_intro = instruction_screen(`
  <h2>Practice Example: Help</h2>
  <p>For these practice trials, you will interact with Z.I.</p>
  <p>Each person you interact with will be identified by their initials throughout the study.</p>
  <p>First, try a practice trial where Z.I. helps you.</p>
`);

const practice_nohelp_intro = instruction_screen(`
  <h2>Practice Example: No Help</h2>
  <p>Next, try a practice trial where Z.I. does not help.</p>
`);

// === SECTION 3: EMOTION & EVALUATION INSTRUCTIONS ===
// Split across 5 screens to avoid crowding

// Page 1: Definitions
const emotion_eval_intro_p1 = instruction_screen(`
  <h2>Emotion Ratings</h2>
  <p>In addition, you will also be asked to rate your emotions throughout the task. These emotion ratings will ask you how much you actively feel positive or negative emotions towards your partner, at that moment.</p>
  <p>Positive emotions include things like happiness, joy, gratitude, and relief. Negative emotions include things like sadness, worry, frustration, and annoyance.</p>
`);

// Page 2: Slider example images (separate screen to avoid crowding)
const emotion_eval_slider_examples = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div class="slider-examples-container">
      <p>Below is an example of the slider you will use for these ratings. You do not need to click on it; this is just for illustration.</p>
      <div class="slider-examples-wrapper">
        <div class="slider-example-item">
          <h3>Emotion Rating (example)</h3>
          <img src="emotion_rating_person_example_light.png" alt="Emotion Rating Example" class="slider-example-img">
        </div>
      </div>
    </div>
    <div class="spacebar-instruction">Press SPACEBAR to continue</div>
  `,
  choices: [' '],
  data: { event_type: 'slider_examples' }
};

// Page 3: Main distinction + ice cream examples
const emotion_eval_intro_p3 = instruction_screen(`
  <p>Importantly, for this task, we want you to rate your <strong>emotions</strong> about the person, and not your <strong>evaluations</strong> of them.</p>
  <p>Though emotions and evaluations may seem similar, there are important differences between them.</p>
  <p>When rating one's emotions, this is a rating of the <strong>emotions one is actively feeling in the moment</strong>, and how positive or negative they are. On the other hand, evaluations are judgments of how much you <strong>view the situation</strong> as positive or negative.</p>
  <p>To make sure the distinction between these is clear, let's go through a few examples that will show how they can sometimes come apart.</p>
  <p>For instance, sometimes people may have positive or negative evaluations of the situation, without any emotions.</p>
  <p>For example, suppose someone is eating ice cream or some other pleasant-tasting food. They might evaluate the taste as positive or pleasant, without feeling any emotion in the moment.</p>
  <p>Similarly, someone might say 'I like ice cream' in conversation. Here, they are evaluating ice cream as positive in the abstract, based on their knowledge of how it usually tastes, but they still might not be feeling any emotion in the moment as they evaluate this.</p>
`);

// Page 4: Gift examples
const emotion_eval_intro_p4 = instruction_screen(`
  <p>On the other hand, imagine a case where someone receives a really thoughtful gift from a friend, and they are actively feeling emotions like happiness, joy, love or gratitude. For example, the person might feel a rush of warmth and positivity in their heart, and they might spontaneously break out into a joyful smile. In this case, the person is actively feeling positive emotions in the moment, not merely evaluating the situation as positive.</p>
  <p>Of course, in other cases, someone might receive a gift and evaluate this as positive, without actively feeling any emotions in the moment. For example, someone might like the gift, or value that the friend gave it to them, yet not be feeling any active positive emotions in the moment.</p>
  <p>And, of course, sometimes gifts could lead to negative evaluations (e.g., if you didn't like the gift) and/or negative emotions (e.g., sadness, disappointment, envy, etc.).</p>
`);

// Page 5: Car crash example
const emotion_eval_intro_p5 = instruction_screen(`
  <p>Consider one more example of this distinction. Suppose you were watching the local news and it showed a video clip of a car crash on the highway.</p>
  <p>If you see this video, you might evaluate the car crash as negative because you know car crashes are a bad thing, but you might not be actively feeling any emotions in the moment.</p>
  <p>On the other hand, suppose you saw this same video but learned that someone you loved was in the car crash. In this case, you likely would feel some negative emotions, most likely fear or anxiety. This could manifest as your mind being filled with worried thoughts and anxious feelings, and perhaps you might feel a tightness in your belly, or some other feeling in your body. This is another case of actively feeling negative emotions, and not merely evaluating the situation as negative.</p>
`);

// Page 6: Recap
const emotion_eval_intro_p6 = instruction_screen(`
  <p>Therefore, when rating your emotions in this task, please rate how much you are actively feeling positive or negative emotions towards your partner at that moment. Make sure your answer is based on your emotions, and not simply your evaluation of your partner or of what happened in the task.</p>
`);

// Page 7: Pre+post rating explanation (Study 3: all trials have both)
const prepost_explanation = instruction_screen(`
  <p>On every trial, you will be asked to rate your emotions <strong>twice</strong>, once before you learn whether the person helped you or not, and once after.</p>
  <p>In each case, please rate how much you are actively feeling positive or negative emotions toward the person right now, at that moment in the trial.</p>
`);

// === SECTION 4: RATING PRACTICE TRIALS ===

const practice_emotion_intro = instruction_screen(`
  <h2>Practice: Emotion Rating</h2>
  <p>Let's do a practice trial so you know what this would look like in the task.</p>
`);

// === SECTION 5: FINAL INSTRUCTIONS BEFORE MAIN TASK ===
// Updated to reflect new structure: 1 benefactor, 4 blocks of 15, no coin flips

const important_notes = instruction_screen(`
  <p>You have completed the practice and are almost ready to begin the main task.</p>
  <p>Remember, your goal in this task is to form impressions of the person you interact with.</p>
  <p>You will interact with <strong>one person</strong> for 60 trials total, split into <strong>four sections of 15 trials each</strong>. Feel free to take a short break between sections if needed.</p>
  <p style="margin-top:32px;">When you are ready, press the SPACEBAR to begin the main task.</p>
`);

// ============ DEMOGRAPHICS & MANIPULATION CHECKS ============

const demographics_intro = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div class="instruction-text" style="text-align:center; max-width:800px; margin:0 auto;">
      <p style="font-size:18px; line-height:1.6;">You are almost done with the task. Before you finish, please just answer a few brief questions about yourself and your experience in the task.</p>
    </div>
    <div class="spacebar-instruction">Press SPACEBAR to continue</div>
  `,
  choices: [' '],
  data: { event_type: 'demographics_intro' },
  on_load: function () {
    const ov = document.getElementById('survey-fixed-overlay');
    if (ov) ov.remove();
  }
};

// ============ SPACEBAR HELPER ============
// Spacebar clicks the Continue button.
// Only blocked when a text-type input or textarea actually has keyboard focus.
function addFreshSpaceListener(handler) {
  let ready = false;
  const armTimer = setTimeout(() => { ready = true; }, 0);
  function guarded(e) {
    if (e.code !== 'Space' || !ready || e.repeat) return;
    handler(e);
  }
  document.addEventListener('keydown', guarded);
  return function () {
    clearTimeout(armTimer);
    document.removeEventListener('keydown', guarded);
  };
}

function addSpacebarToButton(selector) {
  selector = selector || '.jspsych-btn';
  function handler(e) {
    if (e.code !== 'Space') return;
    const active = document.activeElement;
    if (active) {
      const tag = active.tagName;
      const type = (active.type || '').toLowerCase();
      // Block only when user is typing in a text/number/email/textarea field
      if (tag === 'TEXTAREA' || type === 'radio' || type === 'checkbox' || tag === 'BUTTON') return;
      if (tag === 'INPUT' && (type === 'text' || type === 'number' || type === 'email' || type === '')) return;
    }
    e.preventDefault();
    const btn = document.querySelector(selector);
    if (btn) btn.click();
  }
  return addFreshSpaceListener(handler);
}

// Add a "Press SPACEBAR to continue" hint directly below the jsPsych button.
// Does NOT move the button — keeps it exactly where jsPsych rendered it.
function injectSpacebarHint() {
  // Hide the real jsPsych button off-screen — keeps it in the form so validation works,
  // but don't move or restyle its parent (that breaks jsPsych layout).
  const jsBtn = document.querySelector('.jspsych-btn');
  if (jsBtn) {
    jsBtn.style.position = 'absolute';
    jsBtn.style.left = '-9999px';
    jsBtn.style.top = '-9999px';
  }

  // Remove any existing overlay to avoid duplicates
  const existing = document.getElementById('survey-fixed-overlay');
  if (existing) existing.remove();

  // Fixed overlay with a visible proxy button + spacebar hint
  const overlay = document.createElement('div');
  overlay.id = 'survey-fixed-overlay';
  overlay.style.cssText = 'position:fixed; bottom:80px; left:0; right:0; text-align:center; z-index:9999;';

  const visBtn = document.createElement('button');
  visBtn.textContent = 'Continue';
  visBtn.className = 'jspsych-btn';
  visBtn.id = 'survey-proxy-btn';
  visBtn.addEventListener('click', function () {
    // Trigger the real hidden jsPsych button so it handles validation
    const real = document.querySelector('.jspsych-btn:not(#survey-proxy-btn)');
    if (real) real.click();
  });

  const hint = document.createElement('p');
  hint.style.cssText = 'color:#999; font-size:14px; margin:6px 0 0 0;';
  hint.textContent = 'Press SPACEBAR to continue';

  overlay.appendChild(visBtn);
  overlay.appendChild(hint);
  document.body.appendChild(overlay);
}

// ============ MANIPULATION CHECK — OPEN-ENDED ============
const manipulation_check_text = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div style="max-width:780px; margin:0 auto; padding-top:40px; padding-bottom:140px;">
      <div style="margin-bottom:32px;">
        <label for="emotion-basis" style="font-size:17px; color:#333; display:block; margin-bottom:10px; line-height:1.5;">
          When you were rating your emotions on each trial, what were you basing these judgments on?
        </label>
        <textarea id="emotion-basis" rows="4" style="width:100%; font-size:16px; padding:12px; border:1.5px solid #ccc; border-radius:8px; resize:vertical; box-sizing:border-box; font-family:inherit; color:#222; background:#fafafa;"></textarea>
      </div>
      <div style="text-align:center; margin-top:20px;">
        <button id="text-continue-btn" class="jspsych-btn">Continue</button>
        <p style="color:#999; font-size:14px; margin-top:6px;">Press SPACEBAR to continue</p>
      </div>
    </div>
  `,
  choices: 'NO_KEYS',
  data: { event_type: 'manipulation_check_text' },
  on_load: function () {
    const ov = document.getElementById('survey-fixed-overlay');
    if (ov) ov.remove();
    const btn = document.getElementById('text-continue-btn');

    function submit() {
      const emotionBasis = document.getElementById('emotion-basis');
      cleanup();
      jsPsych.finishTrial({
        emotion_basis: emotionBasis && emotionBasis.value.trim() ? emotionBasis.value : null
      });
    }
    let removeClosingSpace;
    function handleSpace(e) {
      if (e.code !== 'Space') return;
      const active = document.activeElement;
      if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'BUTTON')) return;
      e.preventDefault();
      btn.click();
    }
    function cleanup() {
      if (removeClosingSpace) removeClosingSpace();
      btn.removeEventListener('click', submit);
    }
    btn.addEventListener('click', submit);
    removeClosingSpace = addFreshSpaceListener(handleSpace);
  }
};

// ============ AGE ============
// NOTE: input is NOT auto-focused so spacebar works immediately.
// Participant clicks the text box to type, clicks elsewhere (or tabs out), then presses spacebar.
const demographics_age = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div style="text-align:center; max-width:800px; margin:0 auto; padding-top:80px;">
      <label style="font-size:20px; display:block; margin-bottom:14px;">
        What is your age?<br>
        <span style="font-size:16px; color:#555;">Enter your age in the text box, then click Continue or press SPACEBAR</span>
      </label>
      <input id="age-input" type="text"
        style="margin-top:14px; padding:8px 12px; font-size:18px; width:160px; text-align:center; border:1.5px solid #bbb; border-radius:6px; outline:none;">
      <div style="margin-top:30px;">
        <button id="age-continue-btn" class="jspsych-btn">Continue</button>
        <p style="color:#999; font-size:14px; margin-top:6px;">Press SPACEBAR to continue</p>
      </div>
    </div>
  `,
  choices: 'NO_KEYS',
  data: { event_type: 'demographics_age' },
  on_load: function () {
    const ov = document.getElementById('survey-fixed-overlay');
    if (ov) ov.remove();
    const input = document.getElementById('age-input');
    const btn = document.getElementById('age-continue-btn');
    // Do NOT auto-focus the input — keeps spacebar working immediately
    function submit() {
      const ageVal = input ? input.value.trim() : '';
      cleanup();
      jsPsych.finishTrial({ age: ageVal || null });
    }
    let removeClosingSpace;
    function handleSpace(e) {
      if (e.code !== 'Space') return;
      const active = document.activeElement;
      // Only block if the age text input is focused (user is typing their age)
      if (active && (active.id === 'age-input' || active.tagName === 'BUTTON')) return;
      e.preventDefault();
      btn.click();
    }
    function cleanup() {
      if (removeClosingSpace) removeClosingSpace();
      btn.removeEventListener('click', submit);
    }
    btn.addEventListener('click', submit);
    removeClosingSpace = addFreshSpaceListener(handleSpace);
  }
};

// ============ GENDER ============
const demographics_gender = (function () {
  let removeSpace = null;
  return {
    type: jsPsychSurveyMultiChoice,
    button_label: 'Continue',
    preamble: '<div style="margin-top:40px;"></div>',
    questions: [
      {
        prompt: 'What is your gender?<br><span style="font-size:14px; color:#666;">Please select one option. If you choose "Self-describe", please type in the text box next to that option.</span>',
        name: 'gender',
        options: ['Woman', 'Man', 'Non-binary', 'Prefer not to say', 'Self-describe'],
        required: false
      }
    ],
    data: { event_type: 'demographics_gender' },
    on_load: function () {
      const labels = document.querySelectorAll('.jspsych-survey-multi-choice-text');
      labels.forEach(function (l) {
        if (l.textContent.trim().startsWith('Self-describe')) {
          const inp = document.createElement('input');
          inp.type = 'text'; inp.id = 'gender_self_describe';
          lastGenderSelfDescribe = '';
          inp.addEventListener('input', () => { lastGenderSelfDescribe = inp.value; });
          inp.placeholder = 'Please describe';
          inp.style.cssText = 'margin-left:8px; width:220px; font-size:15px; padding:4px 8px; border:1px solid #ccc; border-radius:4px;';
          l.appendChild(inp);
        }
      });
      injectSpacebarHint();
      removeSpace = addSpacebarToButton('.jspsych-btn');
    },
    on_finish: function (data) {
      if (removeSpace) { removeSpace(); removeSpace = null; }
      const ov = document.getElementById('survey-fixed-overlay');
      if (ov) ov.remove();
      data.gender_self_describe = lastGenderSelfDescribe;
    }
  };
})();

// ============ RACE ============
const demographics_race = (function () {
  let removeSpace = null;
  return {
    type: jsPsychSurveyMultiChoice,
    button_label: 'Continue',
    preamble: '<div style="margin-top:40px;"></div>',
    questions: [
      {
        prompt: 'How would you describe your race or ethnicity?<br><span style="font-size:14px; color:#666;">Please select one option. If you choose "Other", please type in the text box next to that option.</span>',
        name: 'race_ethnicity',
        options: [
          'White / Caucasian', 'Black or African American', 'Hispanic or Latino/a/x',
          'Asian / Asian American', 'Native American / Alaska Native',
          'Native Hawaiian or Pacific Islander', 'Middle Eastern or North African',
          'Prefer not to say', 'Other'
        ],
        required: false
      }
    ],
    data: { event_type: 'demographics_race' },
    on_load: function () {
      const labels = document.querySelectorAll('.jspsych-survey-multi-choice-text');
      labels.forEach(function (l) {
        if (l.textContent.trim().startsWith('Other')) {
          const inp = document.createElement('input');
          inp.type = 'text'; inp.id = 'race_other_text';
          lastRaceOtherText = '';
          inp.addEventListener('input', () => { lastRaceOtherText = inp.value; });
          inp.placeholder = 'Please describe';
          inp.style.cssText = 'margin-left:8px; width:220px; font-size:15px; padding:4px 8px; border:1px solid #ccc; border-radius:4px;';
          l.appendChild(inp);
        }
      });
      injectSpacebarHint();
      removeSpace = addSpacebarToButton('.jspsych-btn');
    },
    on_finish: function (data) {
      if (removeSpace) { removeSpace(); removeSpace = null; }
      const ov = document.getElementById('survey-fixed-overlay');
      if (ov) ov.remove();
      data.race_other_text = lastRaceOtherText;
    }
  };
})();

const debriefing_screen = instruction_screen(`
<p>IRB Approval Number: 2026-266</p>
<p>Debriefing Form</p>
<p>Thank you for participating in this study!</p>
<p>The study you just completed investigates how people&#x27;s emotions and evaluations are shaped by their experiences with others, specifically, how we respond when outcomes meet or violate our expectations. We were interested in whether emotions track whether outcomes were better or worse than expected, and whether people’s emotional responses in this task will be related to people’s everyday emotional experiences and mental health.</p>
<p>Please note that this study used deception. The partners you interacted with were not in fact based on real people&#x27;s responses. Instead, all of these responses were fully computer generated.</p>
<p>Thank you for taking the time to complete this survey. If you are feeling upset, overwhelmed, unsafe, or in distress, please know that support is available. You can reach out to Student Counseling Services for support (<a href="https://www.counseling.msstate.edu/" target="_blank" rel="noopener">https://www.counseling.msstate.edu/</a>), call or text 988 to reach the Suicide &amp; Crisis Lifeline, or call 911 immediately if you are facing an emergency. </p>
<p>Please contact Dr. Thalia Vrantsidis if you have any questions about this research or your participation.</p>
<p>Email: <a href="mailto:tv285@msstate.edu">tv285@msstate.edu</a></p>
<p>You should automatically receive credit upon exiting the task. If there are any issues with that, please contact Dr. Vrantsidis.</p>
<p>Press SPACEBAR to exit the task and receive your credit.</p>
`);

// ============ BUILD TIMELINE ============

const timeline = [];

timeline.push(preload);
timeline.push(fullscreen_trial);
timeline.push(welcome_screen);
timeline.push(introduction_screen);
timeline.push(overview_screen);
timeline.push(how_each_trial_works);

// Initial practice trials — basic mechanic only (no ratings yet)
timeline.push(practice_help_intro);
timeline.push(expectation_trial(practice_benefactor, 1, true));
timeline.push(outcome_screen(practice_benefactor, 1, true));

timeline.push(practice_nohelp_intro);
timeline.push(expectation_trial(practice_benefactor, 2, true));
timeline.push(outcome_screen(practice_benefactor, 0, true));
timeline.push(typing_task(true));

// Emotion instruction pages, preserving original explanatory examples
timeline.push(emotion_eval_intro_p1);
timeline.push(emotion_eval_slider_examples);
timeline.push(emotion_eval_intro_p3);
timeline.push(emotion_eval_intro_p4);
timeline.push(emotion_eval_intro_p5);
timeline.push(emotion_eval_intro_p6);
timeline.push(prepost_explanation);

// Rating practice: Emotion (pre + post)
timeline.push(practice_emotion_intro);
timeline.push(...build_round(practice_benefactor, 3, true, 1, 'emotion'));


// Final instructions before main task
timeline.push(important_notes);

// Main task: 4 blocks × 15 trials, emotion throughout
block_rating_types.forEach((rating_type, idx) => {
  const block_num = idx + 1;

  // Block intro (block 1) or transition (blocks 2–4)
  timeline.push(...build_block_screens(block_num, selected_benefactor, rating_type));

  // 15 trials, all with pre + post ratings
  for (let i = 0; i < TRIALS_PER_BLOCK; i++) {
    const trial_num = i + 1 + (idx * TRIALS_PER_BLOCK);
    timeline.push(...build_round(selected_benefactor, trial_num, false, main_outcome_schedule[trial_num - 1], rating_type));
  }
});

// Post-task: remaining emotion-basis question + original demographics + new debriefing
// Assignment 7 runs stop after round 60: closing questions are outside the
// specification (M3), and skipping them keeps testers' personal answers out
// of the course repository.
if (!window.A7) {
  timeline.push(demographics_intro);
  timeline.push(manipulation_check_text);
  timeline.push(demographics_age);
  timeline.push(demographics_gender);
  timeline.push(demographics_race);
  timeline.push(debriefing_screen);
}

// Local runner calls jsPsych.run(timeline). Hosted startup and saving must be verified before deployment.
