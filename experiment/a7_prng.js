// Assignment 7: seeded outcome schedule (spec D3-D5).
//
// The schedule depends only on (seed, participant_number) and on this
// generator version. Practice trials never draw from this stream.
// check_a7.py contains a line-for-line Python port used to regenerate the
// list and compare it with trials.csv (D5).
(function () {
  const GENERATOR_VERSION = 'mulberry32-fy-v1';

  // Mix two 32-bit integers into one 32-bit stream seed.
  function mix32(seed, participant) {
    let h = (seed ^ Math.imul(participant, 0x9E3779B1)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }

  // mulberry32: returns a function giving floats in [0, 1).
  function mulberry32(state) {
    let a = state >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function scheduleStream(seed, participant) {
    return mulberry32(mix32(seed >>> 0, participant >>> 0));
  }

  window.A7Prng = { GENERATOR_VERSION, mix32, mulberry32, scheduleStream };
})();
