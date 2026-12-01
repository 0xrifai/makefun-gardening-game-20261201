// Verdant Rows — all sound, synthesized with WebAudio: no audio files, no network.
// Short blips for planting, watering and harvesting, a coin ding, a day chime,
// and a quiet pentatonic music loop. Everything stays silent until the player
// first interacts, and M mutes it all.
const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

const gardenAudio = {
  ctx: null,
  master: null,
  musicTimer: null,
  musicStep: 0,
  muted: false,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return false;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  },

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  },

  tone(freq, seconds, type = 'sine', volume = 0.2, delay = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const at = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(at);
    osc.stop(at + seconds + 0.05);
  },

  /** A soft splash: filtered noise falling in pitch. */
  splash() {
    if (!this.ctx || !this.master || this.muted) return;
    const at = this.ctx.currentTime;
    const length = Math.floor(this.ctx.sampleRate * 0.25);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, at);
    filter.frequency.exponentialRampToValueAtTime(300, at + 0.25);
    const gain = this.ctx.createGain();
    gain.gain.value = 0.25;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(at);
  },

  plant() {
    this.tone(392, 0.12, 'triangle', 0.18);
    this.tone(523.25, 0.16, 'triangle', 0.14, 0.07);
  },

  water() {
    this.splash();
    this.tone(660, 0.1, 'sine', 0.08, 0.05);
  },

  harvest() {
    this.tone(523.25, 0.12, 'triangle', 0.2);
    this.tone(659.25, 0.12, 'triangle', 0.2, 0.08);
    this.tone(783.99, 0.2, 'triangle', 0.2, 0.16);
  },

  coin() {
    this.tone(987.77, 0.09, 'sine', 0.16);
    this.tone(1318.5, 0.18, 'sine', 0.14, 0.07);
  },

  chime() {
    this.tone(523.25, 0.25, 'sine', 0.15);
    this.tone(783.99, 0.35, 'sine', 0.12, 0.12);
  },

  denied() {
    this.tone(196, 0.14, 'square', 0.08);
  },

  /** A gentle wandering pentatonic line, one soft note at a time. */
  startMusic() {
    if (!this.ctx || this.musicTimer !== null) return;
    let degree = 2;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || document.hidden) return;
      degree += Math.floor(Math.random() * 3) - 1;
      degree = Math.max(0, Math.min(PENTA.length - 1, degree));
      this.tone(PENTA[degree], 0.9, 'sine', 0.045);
      if (this.musicStep % 8 === 4) this.tone(PENTA[0] / 2, 1.4, 'sine', 0.05);
      this.musicStep += 1;
    }, 480);
  },

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  },
};

export default gardenAudio;
