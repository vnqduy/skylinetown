/**
 * SkylineTown — Synthesized Cozy Web Audio SFX Engine (zero external files)
 */
(function () {
  let ctx = null;
  let lastChime = 0;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function muted() {
    return window.SkylineState.State.audioMuted;
  }

  function playTone(freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
    if (muted()) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  const SFX = {
    place() {
      playTone(320 + Math.random() * 60, 0.09, 'triangle', 0.075, 480);
    },
    road() {
      playTone(210 + Math.random() * 35, 0.05, 'sine', 0.05, 160);
    },
    tunnel() {
      playTone(130, 0.09, 'triangle', 0.07, 92);
    },
    rail() {
      playTone(540 + Math.random() * 40, 0.05, 'triangle', 0.045, 440);
    },
    bulldoze() {
      playTone(150, 0.1, 'sawtooth', 0.035, 72);
    },
    water() {
      playTone(420, 0.09, 'sine', 0.05, 620);
    },
    upgrade() {
      const now = Date.now();
      if (now - lastChime < 900) return;
      lastChime = now;
      playTone(523.25, 0.16, 'sine', 0.045);
      setTimeout(() => playTone(659.25, 0.18, 'sine', 0.04), 80);
      setTimeout(() => playTone(783.99, 0.24, 'sine', 0.035), 160);
    },
    expand() {
      playTone(392, 0.2, 'triangle', 0.06);
      setTimeout(() => playTone(523.25, 0.24, 'triangle', 0.06), 90);
      setTimeout(() => playTone(659.25, 0.34, 'triangle', 0.05), 180);
    },
    ui() {
      playTone(460, 0.04, 'sine', 0.03);
    }
  };

  window.SkylineAudio = SFX;
})();
