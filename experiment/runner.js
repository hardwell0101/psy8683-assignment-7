document.getElementById('start-review').addEventListener('click', () => {
  document.getElementById('review-start').remove();
  jsPsych.run(timeline);
});
document.getElementById('review-debrief').addEventListener('click', () => {
  document.getElementById('review-start').remove();
  jsPsych.run([debriefing_screen]);
});
