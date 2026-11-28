// Procedural WebAudio bleeps — no audio files, no network. The context is created only
// after the first user gesture, and every call is wrapped so an audio failure can
// never break the game.

export function createAudio() {
  let ctx = null;

  function ensure() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is decoration; silence is always acceptable.
    }
  }

  return {
    unlock() { ensure(); },
    peck() { tone(700, 0.06, 'square', 0.05, 0, 300); },
    pickup() { tone(880, 0.08, 'sine', 0.12); tone(1320, 0.1, 'sine', 0.12, 0.07); },
    toss() { tone(400, 0.12, 'sine', 0.08, 0, 900); },
    rescue() { tone(660, 0.09, 'triangle', 0.14); tone(880, 0.09, 'triangle', 0.14, 0.08); tone(1174, 0.14, 'triangle', 0.14, 0.16); },
    alarm() { tone(220, 0.22, 'sawtooth', 0.16, 0, 110); tone(220, 0.22, 'sawtooth', 0.16, 0.26, 110); },
    hurt() { tone(300, 0.25, 'sawtooth', 0.15, 0, 80); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.14, i * 0.11)); },
    lose() { [440, 349, 262, 196].forEach((f, i) => tone(f, 0.2, 'triangle', 0.13, i * 0.13)); },
  };
}
