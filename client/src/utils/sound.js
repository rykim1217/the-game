let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sound = {
  enabled: true,
  playCard() {
    if (!this.enabled) return;
    playTone(380, 0.07, 'triangle', 0.1);
    playTone(540, 0.06, 'sine', 0.06, 0.03);
  },
  playBackwards() {
    if (!this.enabled) return;
    playTone(523.25, 0.12, 'triangle', 0.11, 0);
    playTone(659.25, 0.12, 'triangle', 0.11, 0.07);
    playTone(783.99, 0.16, 'sine', 0.12, 0.14);
    playTone(1046.5, 0.25, 'sine', 0.12, 0.21);
  },
  playUndo() {
    if (!this.enabled) return;
    playTone(420, 0.07, 'sine', 0.07, 0);
    playTone(300, 0.09, 'sine', 0.07, 0.04);
  },
  playEndTurn() {
    if (!this.enabled) return;
    playTone(440, 0.09, 'sine', 0.07, 0);
    playTone(587.33, 0.13, 'sine', 0.08, 0.07);
  },
  playWin() {
    if (!this.enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => playTone(n, 0.28, 'triangle', 0.11, i * 0.09));
  },
  playLose() {
    if (!this.enabled) return;
    playTone(330, 0.22, 'sawtooth', 0.05, 0);
    playTone(293.66, 0.25, 'sawtooth', 0.05, 0.16);
    playTone(246.94, 0.35, 'sine', 0.07, 0.32);
  },
  playPop() {
    if (!this.enabled) return;
    playTone(660, 0.06, 'sine', 0.05, 0);
  },
};
