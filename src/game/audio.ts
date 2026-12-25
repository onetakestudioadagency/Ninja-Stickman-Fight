// Tiny WebAudio synth — every sound effect is generated, no audio files.

type Osc = OscillatorType;

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nb: AudioBuffer | null = null;
  private last: Record<string, number> = {};
  muted = false;

  unlock() {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.nb = this.ctx.createBuffer(1, len, len);
        const d = this.nb.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  private tone(f0: number, f1: number, dur: number, type: Osc, vol: number, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private noise(dur: number, f0: number, f1: number, vol: number, delay = 0, type: BiquadFilterType = 'lowpass', q = 0.8) {
    const c = this.ctx!, t = c.currentTime + delay;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb;
    s.loop = true;
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl);
    fl.connect(g);
    g.connect(this.master!);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.03);
  }

  play(name: string, n = 0) {
    const c = this.ctx;
    if (!c || this.muted || c.state !== 'running') return;
    const now = c.currentTime;
    if (now - (this.last[name] || 0) < 0.035) return;
    this.last[name] = now;
    try {
      switch (name) {
        case 'punch': this.noise(0.09, 1800, 300, 0.5); this.tone(170, 70, 0.1, 'sine', 0.5); break;
        case 'heavy': this.noise(0.2, 1400, 120, 0.7); this.tone(120, 38, 0.26, 'sine', 0.8); break;
        case 'whoosh': this.noise(0.14, 500, 2600, 0.16, 0, 'bandpass', 1.5); break;
        case 'block': this.tone(880, 620, 0.09, 'square', 0.14); this.noise(0.06, 3000, 900, 0.3, 0, 'highpass'); break;
        case 'parry': this.tone(1320, 1760, 0.2, 'triangle', 0.3); this.tone(1980, 2640, 0.24, 'sine', 0.2, 0.03); break;
        case 'sign': { const f = [392, 440, 523, 587, 659, 784][n % 6]; this.tone(f, f * 1.01, 0.13, 'triangle', 0.26); this.noise(0.03, 4000, 2000, 0.1, 0, 'highpass'); break; }
        case 'fizzle': this.tone(300, 110, 0.2, 'sawtooth', 0.12); this.noise(0.18, 900, 200, 0.2); break;
        case 'cast': this.tone(220, 880, 0.22, 'triangle', 0.25); this.noise(0.25, 400, 3000, 0.18, 0, 'bandpass', 1); break;
        case 'ult': this.tone(110, 440, 0.5, 'sawtooth', 0.22); this.tone(165, 660, 0.5, 'triangle', 0.22, 0.05); this.noise(0.6, 200, 4000, 0.25, 0, 'bandpass', 0.7); break;
        case 'fire': this.noise(0.4, 2400, 300, 0.4, 0, 'bandpass', 0.6); this.tone(140, 60, 0.3, 'sawtooth', 0.14); break;
        case 'water': this.noise(0.35, 500, 1600, 0.35, 0, 'bandpass', 2.5); this.tone(520, 180, 0.22, 'sine', 0.2); break;
        case 'wind': this.noise(0.35, 700, 3600, 0.3, 0, 'bandpass', 2); break;
        case 'earth': this.noise(0.5, 420, 60, 0.9); this.tone(80, 32, 0.45, 'sine', 0.7); break;
        case 'bolt': this.noise(0.22, 6000, 800, 0.4, 0, 'highpass'); this.tone(1400, 90, 0.2, 'sawtooth', 0.22); break;
        case 'shadow': this.noise(0.3, 1200, 200, 0.4); this.tone(260, 120, 0.25, 'sine', 0.2); break;
        case 'poof': this.noise(0.28, 1500, 250, 0.4); break;
        case 'boom': this.noise(0.7, 1800, 50, 1.0); this.tone(100, 28, 0.6, 'sine', 0.9); break;
        case 'hurt': this.tone(300, 120, 0.16, 'square', 0.16); this.noise(0.1, 1500, 300, 0.4); break;
        case 'ko': this.tone(520, 90, 0.4, 'triangle', 0.3); this.noise(0.3, 2000, 150, 0.5); break;
        case 'jump': this.tone(300, 560, 0.1, 'sine', 0.14); break;
        case 'land': this.noise(0.08, 500, 120, 0.3); break;
        case 'charge': this.tone(180 + n * 60, 320 + n * 60, 0.16, 'sine', 0.08); break;
        case 'pickup': this.tone(660, 990, 0.1, 'triangle', 0.25); this.tone(990, 1320, 0.14, 'triangle', 0.25, 0.08); break;
        case 'special': this.tone(200, 1200, 0.3, 'sawtooth', 0.2); this.noise(0.35, 600, 5000, 0.3, 0, 'bandpass', 1.2); break;
        case 'alert': this.tone(1100, 1100, 0.06, 'square', 0.07); break;
        case 'ui': this.tone(620, 820, 0.07, 'triangle', 0.2); break;
        case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.2, 'triangle', 0.26, i * 0.1)); break;
        case 'start': [392, 523, 659].forEach((f, i) => this.tone(f, f, 0.16, 'square', 0.12, i * 0.08)); break;
        case 'over': [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.97, 0.3, 'triangle', 0.28, i * 0.18)); break;
      }
    } catch {
      /* audio is best-effort */
    }
  }
}

export const sfx = new Sfx();
