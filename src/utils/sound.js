// Synthesize soft sound effects via Web Audio API — no external files required.

let ctx = null;

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

function playTone({ frequency = 440, type = 'sine', duration = 0.12, gain = 0.18, rampTo = null }) {
  try {
    const ac = getCtx();
    const osc = ac.createOscillator();
    const vol = ac.createGain();
    osc.connect(vol);
    vol.connect(ac.destination);

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ac.currentTime);
    if (rampTo !== null) osc.frequency.exponentialRampToValueAtTime(rampTo, ac.currentTime + duration);

    vol.gain.setValueAtTime(gain, ac.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);

    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + duration);
  } catch {
    // AudioContext blocked (e.g. test env) — silently ignore
  }
}

export const sounds = {
  plus()   { playTone({ frequency: 523, rampTo: 659, duration: 0.14, gain: 0.2 }); },
  minus()  { playTone({ frequency: 392, rampTo: 294, duration: 0.14, gain: 0.15 }); },
  add()    { playTone({ frequency: 880, type: 'sine', duration: 0.18, gain: 0.15 }); },
  remove() { playTone({ frequency: 220, type: 'triangle', duration: 0.2, gain: 0.12 }); },
  reset()  { playTone({ frequency: 330, rampTo: 165, duration: 0.25, gain: 0.15 }); },
};
