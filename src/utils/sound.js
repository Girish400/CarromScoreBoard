// Synthesize soft sound effects via Web Audio API — no external files required.

let ctx = null

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
  return ctx
}

function playTone({
  frequency = 440,
  type = 'sine',
  duration = 0.12,
  gain = 0.18,
  rampTo = null,
  delay = 0,
}) {
  try {
    const ac = getCtx()
    if (ac.state === 'suspended') ac.resume().catch(() => {})
    const start = ac.currentTime + delay
    const osc = ac.createOscillator()
    const vol = ac.createGain()
    osc.connect(vol)
    vol.connect(ac.destination)

    osc.type = type
    osc.frequency.setValueAtTime(frequency, start)
    if (rampTo !== null)
      osc.frequency.exponentialRampToValueAtTime(rampTo, start + duration)

    vol.gain.setValueAtTime(gain, start)
    vol.gain.exponentialRampToValueAtTime(0.001, start + duration)

    osc.start(start)
    osc.stop(start + duration)
  } catch {
    // AudioContext blocked (e.g. test env) — silently ignore
  }
}

export const sounds = {
  tap() {
    playTone({
      frequency: 720,
      rampTo: 240,
      type: 'triangle',
      gain: 0.09,
      duration: 0.07,
    })
  },
  board(won) {
    const notes = won ? [523, 659, 784, 1047, 1319] : [523, 784]
    notes.forEach((frequency, i) =>
      playTone({
        frequency,
        delay: i * 0.095,
        gain: 0.09,
        duration: won ? 0.44 : 0.24,
      }),
    )
  },
  plus() {
    playTone({ frequency: 523, rampTo: 659, duration: 0.14, gain: 0.2 })
  },
  minus() {
    playTone({ frequency: 392, rampTo: 294, duration: 0.14, gain: 0.15 })
  },
  add() {
    playTone({ frequency: 880, type: 'sine', duration: 0.18, gain: 0.15 })
  },
  remove() {
    playTone({ frequency: 220, type: 'triangle', duration: 0.2, gain: 0.12 })
  },
  reset() {
    playTone({ frequency: 330, rampTo: 165, duration: 0.25, gain: 0.15 })
  },
}
