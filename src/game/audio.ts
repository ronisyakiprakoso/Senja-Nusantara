/** Procedural Web Audio synthesizer for ocean surf, wind, bronze gong, conch horn, Batara Kelam roar, and Black Tide rumble */
export class ArchipelagoAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private surfGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private tideGain: GainNode | null = null;
  private tideFilter: BiquadFilterNode | null = null;
  private gamelanTimer: number | null = null;
  private gamelanStep = 0;
  private dangerLevel = 0;
  private musicActive = false;
  private muted = false;
  private started = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.46;
    master.connect(ctx.destination);

    // 3-second pink-ish noise buffer
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 3;
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 0.8;
    }

    // Ocean surf loop
    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = buf;
    surfSrc.loop = true;
    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 340;
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0.14;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(surfFilter.frequency);
    lfo.start();

    surfSrc.connect(surfFilter);
    surfFilter.connect(surfGain);
    surfGain.connect(master);
    surfSrc.start();

    // Sailing wind rush loop
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 480;
    windFilter.Q.value = 1.1;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    // Advancing Black Tide deep sub-rumble loop
    const tideSrc = ctx.createBufferSource();
    tideSrc.buffer = buf;
    tideSrc.loop = true;
    const tideFilter = ctx.createBiquadFilter();
    tideFilter.type = 'lowpass';
    tideFilter.frequency.value = 125;
    tideFilter.Q.value = 2.4;
    const tideGain = ctx.createGain();
    tideGain.gain.value = 0.0;

    tideSrc.connect(tideFilter);
    tideFilter.connect(tideGain);
    tideGain.connect(master);
    tideSrc.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.surfGain = surfGain;
    this.windGain = windGain;
    this.windFilter = windFilter;
    this.tideGain = tideGain;
    this.tideFilter = tideFilter;
    this.started = true;
    this.startGamelanLoop();
  }

  /** Layered Slendro gamelan loop: intensifies seamlessly as dangerLevel (0..1) rises */
  private startGamelanLoop(): void {
    if (this.gamelanTimer !== null) return;
    const pelogSaron = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33]; // D, E, G, A, C, D
    const bonangHi = [587.33, 659.25, 783.99, 880.0, 1046.5];
    const slenthem = [146.83, 164.81, 196.0, 220.0];
    const pattern = [0, 2, 1, 3, 4, 2, 5, 3];

    const stepTick = () => {
      if (!this.ctx || !this.masterGain || this.muted || !this.musicActive) {
        this.gamelanTimer = window.setTimeout(stepTick, 360);
        return;
      }
      const d = this.dangerLevel;
      const now = this.ctx.currentTime;
      const s = this.gamelanStep++;

      // Layer 1: Calm metallic saron / gender melody (always present)
      if (s % (d > 0.45 ? 1 : 2) === 0) {
        const note = pelogSaron[pattern[s % pattern.length]];
        this.playMetallophone(note, now, 0.055 + d * 0.035, 1.05 - d * 0.35);
      }

      // Layer 2: Kendang drum pulse + Kempul accent (tension >= 0.22)
      if (d >= 0.22 && s % 2 === 0) {
        this.playKendang(s % 4 === 0 ? 112 : 165, now, 0.06 + d * 0.09);
      }
      if (d >= 0.2 && s % 8 === 0) {
        this.playMetallophone(slenthem[(s / 8) % slenthem.length], now, 0.095 + d * 0.04, 2.2);
      }

      // Layer 3: Rapid interlocking Bonang ostinato (danger >= 0.55)
      if (d >= 0.55) {
        const hi = bonangHi[(s * 3 + Math.floor(s / 4)) % bonangHi.length];
        this.playMetallophone(hi, now + 0.09, 0.04 + (d - 0.5) * 0.07, 0.42);
      }

      const tempoMs = Math.round(420 - d * 215); // 420ms calm -> 205ms urgent!
      this.gamelanTimer = window.setTimeout(stepTick, tempoMs);
    };

    this.gamelanTimer = window.setTimeout(stepTick, 250);
  }

  private playMetallophone(freq: number, start: number, amp: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    o1.type = 'sine';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq, start);
    o2.frequency.setValueAtTime(freq * 2.012, start); // authentic slight gamelan shimmer beating
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.28;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(amp, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    o1.connect(gain);
    o2.connect(g2);
    g2.connect(gain);
    gain.connect(this.masterGain);
    o1.start(start);
    o2.start(start);
    o1.stop(start + dur + 0.05);
    o2.stop(start + dur + 0.05);
  }

  private playKendang(freq: number, start: number, amp: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.35, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.52, start + 0.14);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(amp, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + 0.2);
  }

  public setMusicState(active: boolean, danger = 0): void {
    this.musicActive = active;
    this.dangerLevel = Math.max(0, Math.min(1, danger));
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.46, this.ctx.currentTime, 0.06);
    }
  }

  public updateSailing(speedRatio: number, boosting: boolean): void {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.surfGain) return;
    const t = this.ctx.currentTime;
    const targetWind = Math.min(0.24, speedRatio * 0.11 + (boosting ? 0.11 : 0));
    const targetFreq = 380 + speedRatio * 520 + (boosting ? 420 : 0);
    this.windGain.gain.setTargetAtTime(targetWind, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.15);
    this.surfGain.gain.setTargetAtTime(0.11 + speedRatio * 0.08, t, 0.25);
  }

  /** Scales the ominous advancing Black Tide roar (0 = silent, 1 = right on top of you) */
  public updateTideThreat(intensity: number): void {
    if (!this.ctx || !this.tideGain || !this.tideFilter) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, intensity));
    this.tideGain.gain.setTargetAtTime(clamped * 0.42, t, 0.14);
    this.tideFilter.frequency.setTargetAtTime(90 + clamped * 210, t, 0.18);
  }

  /** Colossal low-brass / tectonic sea-deity roar when Batara Kelam emerges */
  public playBataraRoar(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [48, 72.5, 96.4, 145];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const filter = this.ctx!.createBiquadFilter();
      const gain = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 2.8);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.55);
      filter.frequency.exponentialRampToValueAtTime(110, now + 3.1);

      const amp = idx === 0 ? 0.3 : 0.14 / (idx + 0.5);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 3.3);
    });
  }

  /** Haunting detuned temple bell whisper when Kakek's bell speaks */
  public playBellWhisper(isLie = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base = isLie ? 277.18 : 293.66; // eerie C# vs steady D
    const partials = isLie ? [1, 1.48, 2.09, 2.94] : [1, 1.5, 2.02, 2.75];
    partials.forEach((r, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(base * r, now);
      if (isLie && idx > 0) {
        osc.frequency.exponentialRampToValueAtTime(base * r * 0.94, now + 1.8);
      }

      const amp = 0.2 / (idx + 1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4 - idx * 0.3);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 2.5);
    });
  }

  /** Uplifting wind-current boost chime when sailing through a glowing gate */
  public playBoostGate(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392.0, 523.25, 659.25].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.28);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  /** Heavy timber impact + dark splash on hull hit */
  public playHitCrash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.32);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Groaning timber crack + water crash when a coastal stilt house collapses */
  public playHouseCollapse(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [92, 138, 62].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 2 ? 'sawtooth' : 'square';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.36);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14 / (idx + 1), t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** Bright resonant brass shield deflection when ringing the bell to parry a collapse wave */
  public playBellParry(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 880.0, 1174.66, 1760.0].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.015, now + 0.45);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18 / (idx + 1), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9 - idx * 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.95);
    });
  }

  /** Soft Slendro/Pelog harmonic chime when collecting a Sun Pearl */
  public playPearlChime(comboIndex = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const scale = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25];
    const base = scale[comboIndex % scale.length];

    const freqs = [base, base * 1.5, base * 2];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.22 : 0.11, now + idx * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 1.35);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 1.4);
    });
  }

  /** Warm bronze horn / conch call across the water */
  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const ratios = [1, 1.5, 2.01];
    ratios.forEach((r, idx) => {
      const osc = this.ctx!.createOscillator();
      const filter = this.ctx!.createBiquadFilter();
      const gain = this.ctx!.createGain();

      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(146.83 * r, now);
      osc.frequency.exponentialRampToValueAtTime(142.0 * r, now + 1.25);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.2);
      filter.frequency.exponentialRampToValueAtTime(320, now + 1.4);

      const amp = idx === 0 ? 0.15 : 0.07;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 1.6);
    });
  }

  /** Deep resonant bronze Gong + ascending shimmer chord when lighting a beacon */
  public playBeaconLit(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const gongFreqs = [73.42, 110.0, 149.2, 221.6, 293.66];
    gongFreqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.992, now + 3.2);

      const vol = 0.24 / (i + 1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4 - i * 0.35);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 3.5);
    });

    const notes = [293.66, 369.99, 440.0, 587.33, 739.99];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + 0.14 + idx * 0.11;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 2.2);
    });
  }

  public playHopSplash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.25);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playVictoryFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 587.33, 659.25, 880.0];
    chord.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.16;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 3.3);
    });
  }

  public dispose(): void {
    if (this.gamelanTimer !== null) {
      window.clearTimeout(this.gamelanTimer);
      this.gamelanTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
