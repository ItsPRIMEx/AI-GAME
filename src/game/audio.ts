import { SurfaceType } from './terrain';
import { WeatherMode } from './types';

export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private riverGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private dronePadGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private started = false;

  private masterVol = 0.75;
  private musicVol = 0.55;
  private sfxVol = 0.85;
  private chordStep = 0;
  private nextNoteTime = 0;

  public init() {
    if (this.started) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.started = true;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVol;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVol;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.sfxGain.connect(this.masterGain);

    // Pre-generate 2 seconds of white noise
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Continuous Ambient Wind
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.4;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.04;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);
    windSrc.start();

    // Continuous Spatialized River Flow
    const riverSrc = this.ctx.createBufferSource();
    riverSrc.buffer = this.noiseBuffer;
    riverSrc.loop = true;
    const riverFilter = this.ctx.createBiquadFilter();
    riverFilter.type = 'lowpass';
    riverFilter.frequency.value = 780;
    this.riverGain = this.ctx.createGain();
    this.riverGain.gain.value = 0.0;
    riverSrc.connect(riverFilter);
    riverFilter.connect(this.riverGain);
    this.riverGain.connect(this.sfxGain);
    riverSrc.start();

    // Rain Ambient Layer
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1800;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.sfxGain);
    rainSrc.start();

    // Subtle Alpine Pad Bed
    this.dronePadGain = this.ctx.createGain();
    this.dronePadGain.gain.value = 0.08;
    this.dronePadGain.connect(this.musicGain);
    this.nextNoteTime = this.ctx.currentTime + 0.5;
  }

  public setVolumes(master: number, music: number, sfx: number) {
    this.masterVol = master;
    this.musicVol = music;
    this.sfxVol = sfx;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(master, t, 0.05);
    this.musicGain.gain.setTargetAtTime(music, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(sfx, t, 0.05);
  }

  public updateAmbience(
    riverDist: number,
    altitude: number,
    weather: WeatherMode,
    isPlaying: boolean,
  ) {
    if (!this.ctx || !this.windGain || !this.riverGain || !this.rainGain) return;
    const now = this.ctx.currentTime;

    const windAmt = (0.03 + Math.max(0, altitude) * 0.008 + (weather === 'rain' ? 0.05 : 0)) * (isPlaying ? 1 : 0.4);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, windAmt), now, 0.25);

    const riverAmt = Math.max(0, 1 - riverDist / 26) * 0.14 * (isPlaying ? 1 : 0.3);
    this.riverGain.gain.setTargetAtTime(riverAmt, now, 0.2);

    const rainAmt = weather === 'rain' ? (isPlaying ? 0.09 : 0.03) : 0;
    this.rainGain.gain.setTargetAtTime(rainAmt, now, 0.35);

    // Generative ambient alpine chords
    if (this.musicVol > 0.02 && now >= this.nextNoteTime) {
      this.scheduleAmbientChord(now);
      this.nextNoteTime = now + 5.2;
    }
  }

  private scheduleAmbientChord(now: number) {
    if (!this.ctx || !this.dronePadGain) return;
    const chords = [
      [146.83, 220.0, 261.63, 329.63], // Dm7
      [130.81, 196.0, 246.94, 293.66], // Cmaj9
      [174.61, 220.0, 261.63, 349.23], // Fmaj7
      [110.0, 164.81, 196.0, 246.94], // Am9
    ];
    const chord = chords[this.chordStep % chords.length];
    this.chordStep++;

    for (const freq of chord) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 1.4);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 5.1);
      osc.connect(g);
      g.connect(this.dronePadGain);
      osc.start(now);
      osc.stop(now + 5.2);
    }
  }

  public playFootstep(surface: SurfaceType, isSprinting: boolean) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    const vol = isSprinting ? 0.16 : 0.1;

    if (surface === 'water') {
      filter.type = 'bandpass';
      filter.frequency.value = 950 + Math.random() * 250;
      g.gain.setValueAtTime(vol * 1.35, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    } else if (surface === 'wood') {
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      g.gain.setValueAtTime(vol * 1.25, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (surface === 'stone') {
      filter.type = 'bandpass';
      filter.frequency.value = 1400 + Math.random() * 300;
      g.gain.setValueAtTime(vol * 0.9, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 650 + Math.random() * 180;
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    }

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.6, 0.22);
  }

  public playJump(isLand = false) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isLand ? 120 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(isLand ? 52 : 240, now + 0.14);
    g.gain.setValueAtTime(isLand ? 0.18 : 0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playArcPulse() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playPickup() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = now + i * 0.06;
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  public playCrateBreak() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0, 0.24);
  }

  public playDialogueCue() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.linearRampToValueAtTime(420, now + 0.09);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDroneFire(pan = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    osc.type = 'square';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.18);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(panner);
    panner.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playHit() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
