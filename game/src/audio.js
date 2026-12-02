// Verdant Garden — tiny WebAudio synth. No audio files: every sound is a
// few oscillators, made on the first user gesture and silent until then.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* audio is decoration, never fatal */ }
  }

  return {
    unlock() { ensure(); },
    setMuted(m) { muted = m; },
    isMuted() { return muted; },
    plant() { tone(320, 0.12, 'sine', 0.12, 0, 180); tone(520, 0.1, 'triangle', 0.08, 0.05); },
    water() { tone(700, 0.28, 'sine', 0.07, 0, 240); tone(900, 0.2, 'sine', 0.05, 0.08, 500); },
    harvest() { tone(660, 0.1, 'triangle', 0.12); tone(880, 0.14, 'triangle', 0.12, 0.08); },
    coin() { tone(1320, 0.16, 'sine', 0.1, 0, 1760); },
    buy() { tone(440, 0.08, 'square', 0.05); tone(660, 0.1, 'square', 0.05, 0.06); },
    error() { tone(140, 0.18, 'sawtooth', 0.06, 0, 90); },
    day() { tone(523, 0.12, 'triangle', 0.09); tone(659, 0.12, 'triangle', 0.09, 0.1); tone(784, 0.18, 'triangle', 0.09, 0.2); },
    quest() { tone(523, 0.12, 'triangle', 0.1); tone(659, 0.12, 'triangle', 0.1, 0.1); tone(784, 0.12, 'triangle', 0.1, 0.2); tone(1046, 0.22, 'triangle', 0.1, 0.3); },
  };
}
