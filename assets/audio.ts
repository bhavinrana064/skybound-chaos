export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private masterVol = 0.75;
  private musicVol = 0.45;
  private sfxVol = 0.85;
  private muted = false;
  private musicPaused = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.startMusicLoop();
    } catch {
      this.ctx = null;
    }
  }

  public setVolumes(master: number, music: number, sfx: number, muted: boolean): void {
    this.masterVol = master;
    this.musicVol = music;
    this.sfxVol = sfx;
    this.muted = muted;
    this.applyVolumes();
  }

  public setMusicPaused(paused: boolean): void {
    this.musicPaused = paused;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicPaused ? 0 : this.musicVol * 0.24, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.45, now, 0.02);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
    bus: 'sfx' | 'music' = 'sfx',
    delay = 0,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const target = bus === 'music' ? this.musicGain : this.sfxGain;
    if (!target) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(target);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private jitter(base: number, amt = 0.06): number {
    return base * (1 + (Math.random() * 2 - 1) * amt);
  }

  public jump(): void {
    this.playTone(this.jitter(290), 0.14, 'triangle', 0.42, this.jitter(540));
  }

  public land(impactSpeed: number): void {
    const w = Math.min(1, Math.max(0.2, impactSpeed / 18));
    this.playTone(this.jitter(140), 0.09, 'sine', 0.35 * w, 65);
  }

  public grab(): void {
    this.playTone(this.jitter(240), 0.09, 'triangle', 0.38, 360);
  }

  public drop(): void {
    this.playTone(this.jitter(190), 0.11, 'triangle', 0.34, 110);
  }

  public crateReset(): void {
    this.playTone(420, 0.1, 'sine', 0.3, 640);
    this.playTone(640, 0.14, 'sine', 0.25, 880, 'sfx', 0.06);
  }

  public lever(active: boolean): void {
    this.playTone(active ? 220 : 280, 0.12, 'square', 0.18, active ? 410 : 170);
  }

  public plate(pressed: boolean): void {
    this.playTone(pressed ? 340 : 240, 0.08, 'triangle', 0.26, pressed ? 460 : 190);
  }

  public gate(open: boolean): void {
    this.playTone(open ? 180 : 230, 0.26, 'sawtooth', 0.12, open ? 290 : 130);
    if (open) this.playTone(523.25, 0.22, 'triangle', 0.22, 659.25, 'sfx', 0.08);
  }

  public sweeperHit(): void {
    this.playTone(180, 0.18, 'sawtooth', 0.32, 75);
  }

  public checkpoint(): void {
    this.playTone(523.25, 0.18, 'triangle', 0.38, undefined, 'sfx', 0);
    this.playTone(659.25, 0.2, 'triangle', 0.38, undefined, 'sfx', 0.09);
    this.playTone(783.99, 0.32, 'triangle', 0.42, undefined, 'sfx', 0.18);
  }

  public coinCache(): void {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => this.playTone(n, 0.2, 'sine', 0.34, undefined, 'sfx', i * 0.07));
  }

  public levelComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    notes.forEach((n, i) => this.playTone(n, i === 5 ? 0.55 : 0.18, 'triangle', 0.4, undefined, 'sfx', i * 0.11));
  }

  public ping(): void {
    this.playTone(740, 0.12, 'sine', 0.28, 980);
  }

  public buyOutfit(): void {
    this.playTone(660, 0.14, 'triangle', 0.34, undefined, 'sfx', 0);
    this.playTone(880, 0.22, 'triangle', 0.36, undefined, 'sfx', 0.08);
  }

  public fall(): void {
    this.playTone(360, 0.28, 'sine', 0.26, 130);
  }

  public uiClick(): void {
    this.playTone(this.jitter(520, 0.03), 0.05, 'triangle', 0.18, 600);
  }

  public logRotate(): void {
    this.playTone(this.jitter(280), 0.07, 'triangle', 0.28, 340);
  }

  public logPlaced(): void {
    this.playTone(220, 0.12, 'triangle', 0.42, 160);
    this.playTone(440, 0.18, 'sine', 0.34, 554.37, 'sfx', 0.06);
  }

  public logMismatch(): void {
    this.playTone(210, 0.14, 'sawtooth', 0.18, 150);
    this.playTone(165, 0.16, 'sawtooth', 0.16, 120, 'sfx', 0.09);
  }

  public bridgeComplete(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => this.playTone(n, 0.24, 'triangle', 0.36, undefined, 'sfx', i * 0.08));
  }

  public runeStep(step: number): void {
    const scale = [440, 523.25, 659.25, 783.99, 880];
    const freq = scale[Math.max(0, (step - 1) % scale.length)];
    this.playTone(freq, 0.18, 'sine', 0.34);
  }

  public runeReset(): void {
    this.playTone(260, 0.16, 'triangle', 0.28, 140);
  }

  public puzzleSolved(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.26, 'triangle', 0.38, undefined, 'sfx', i * 0.09));
  }

  public mirrorTurn(): void {
    this.playTone(this.jitter(680, 0.04), 0.09, 'sine', 0.24, 860);
  }

  public tileDrop(): void {
    this.playTone(240, 0.2, 'triangle', 0.26, 95);
  }

  private startMusicLoop(): void {
    if (this.musicTimer) return;
    // Cheerful, gentle sunlit workshop pentatonic pattern (C major pentatonic)
    const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 440.0, 0, 523.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 0];
    const bass = [130.81, 0, 0, 0, 146.83, 0, 0, 0, 174.61, 0, 0, 0, 196.0, 0, 0, 0];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicPaused || this.musicVol <= 0.01) return;
      const idx = this.musicStep % melody.length;
      const m = melody[idx];
      const b = bass[idx];
      if (m > 0) this.playTone(m, 0.38, 'triangle', 0.26, undefined, 'music');
      if (b > 0) this.playTone(b, 1.4, 'sine', 0.22, undefined, 'music');
      this.musicStep += 1;
    }, 460);
  }

  public dispose(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
