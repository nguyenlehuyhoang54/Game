(function () {
  'use strict';

  const NOTE_FREQS = {
    'C2': 65.41, 'D2': 73.42, 'Eb2': 77.78, 'E2': 82.41, 'F2': 87.31, 'G2': 98.00, 'Ab2': 103.83, 'A2': 110.00, 'Bb2': 116.54, 'B2': 123.47,
    'C3': 130.81, 'D3': 146.83, 'Eb3': 155.56, 'E3': 164.81, 'F3': 174.61, 'G3': 196.00, 'Ab3': 207.65, 'A3': 220.00, 'Bb3': 233.08, 'B3': 246.94,
    'C4': 261.63, 'D4': 293.66, 'Eb4': 311.13, 'E4': 329.63, 'F4': 349.23, 'G4': 392.00, 'Ab4': 415.30, 'A4': 440.00, 'Bb4': 466.16, 'B4': 493.88,
    'C5': 523.25, 'D5': 587.33, 'Eb5': 622.25, 'E5': 659.25, 'F5': 698.46, 'G5': 783.99, 'Ab5': 830.61, 'A5': 880.00, 'Bb5': 932.33, 'B5': 987.77,
    'C6': 1046.50, 'D6': 1174.66, 'E6': 1318.51, 'F6': 1396.91, 'G6': 1567.98
  };

  function freq(n) {
    return NOTE_FREQS[n] || 220;
  }

  // Distinct musical identity per level
  const TRACKS = [
    {
      name: 'aurora',
      // A minor -> F -> G -> E minor euphoric synthwave
      chords: [
        ['A3', 'C4', 'E4'],
        ['F3', 'A3', 'C4'],
        ['G3', 'B3', 'D4'],
        ['E3', 'G3', 'B3']
      ],
      bass: ['A2', 'F2', 'G2', 'E2'],
      arp: [
        ['A4', 'C5', 'E5', 'A5', 'E5', 'C5', 'E5', 'B4'],
        ['F4', 'A4', 'C5', 'F5', 'C5', 'A4', 'C5', 'E5'],
        ['G4', 'B4', 'D5', 'G5', 'D5', 'B4', 'D5', 'F5'],
        ['E4', 'G4', 'B4', 'E5', 'B4', 'G4', 'B4', 'D5']
      ],
      lead: [
        'E5', null, 'C5', 'D5', 'E5', null, 'A5', null,
        'G5', null, 'F5', 'E5', 'C5', null, null, null,
        'D5', null, 'B4', 'C5', 'D5', null, 'G5', null,
        'E5', null, 'D5', 'B4', 'A4', null, null, null
      ]
    },
    {
      name: 'solar',
      // C minor -> Ab -> Bb -> G energetic sunset drive
      chords: [
        ['C3', 'Eb3', 'G3'],
        ['Ab2', 'C3', 'Eb3'],
        ['Bb2', 'D3', 'F3'],
        ['G2', 'Bb2', 'D3']
      ],
      bass: ['C2', 'Ab2', 'Bb2', 'G2'],
      arp: [
        ['C4', 'Eb4', 'G4', 'C5', 'Bb4', 'G4', 'Eb4', 'G4'],
        ['Ab3', 'C4', 'Eb4', 'Ab4', 'G4', 'Eb4', 'C4', 'Eb4'],
        ['Bb3', 'D4', 'F4', 'Bb4', 'A4', 'F4', 'D4', 'F4'],
        ['G3', 'Bb3', 'D4', 'G4', 'F4', 'D4', 'Bb3', 'D4']
      ],
      lead: [
        'G5', null, 'Eb5', 'F5', 'G5', 'Bb5', 'G5', null,
        'Ab5', null, 'G5', 'Eb5', 'C5', null, 'Eb5', null,
        'F5', null, 'D5', 'Eb5', 'F5', 'Bb5', 'F5', null,
        'G5', null, 'F5', 'D5', 'G4', null, 'B4', null
      ]
    },
    {
      name: 'void',
      // E minor -> C -> D -> B fast cyberpunk electro
      chords: [
        ['E3', 'G3', 'B3'],
        ['C3', 'E3', 'G3'],
        ['D3', 'F3', 'A3'],
        ['B2', 'D3', 'F3']
      ],
      bass: ['E2', 'C2', 'D2', 'B2'],
      arp: [
        ['E4', 'B4', 'E5', 'G5', 'E5', 'B4', 'G4', 'B4'],
        ['C4', 'G4', 'C5', 'E5', 'C5', 'G4', 'E4', 'G4'],
        ['D4', 'A4', 'D5', 'F5', 'D5', 'A4', 'F4', 'A4'],
        ['B3', 'F4', 'B4', 'D5', 'B4', 'F4', 'D4', 'F4']
      ],
      lead: [
        'B5', null, 'G5', 'E5', 'B5', null, 'G5', 'F5',
        'E5', null, 'C5', 'E5', 'G5', null, 'C6', null,
        'A5', null, 'F5', 'D5', 'A5', null, 'F5', 'E5',
        'D5', null, 'B4', 'D5', 'F5', null, 'B5', null
      ]
    }
  ];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.sfxBus = null;
      this.noiseBuf = null;
      this.muted = false;
      this.lastStep = -1;
      this.trackIndex = 0;
      this.beatPulse = 0;
      this.isPlayingMusic = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.65;
      this.master.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.58;
      this.musicBus.connect(this.master);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.72;
      this.sfxBus.connect(this.master);

      // Build reusable white noise buffer for snares/hats/explosions
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, sr * 1.2, sr);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    setMuted(mute) {
      this.muted = !!mute;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.02);
      }
    }

    startTrack(trackIndex) {
      this.trackIndex = Math.max(0, Math.min(TRACKS.length - 1, trackIndex || 0));
      this.lastStep = -1;
      this.isPlayingMusic = true;
    }

    stopMusic() {
      this.isPlayingMusic = false;
      this.lastStep = -1;
    }

    // Call every frame with the exact level beat position
    syncBeat(currentBeat, isIntensityHigh) {
      if (!this.isPlayingMusic || !this.ctx || this.muted || this.ctx.state !== 'running') {
        // Still provide visual pulse math even if muted
        const frac = currentBeat - Math.floor(currentBeat);
        this.beatPulse = Math.max(0, Math.pow(1 - frac, 3));
        return;
      }

      const frac = currentBeat - Math.floor(currentBeat);
      this.beatPulse = Math.max(0, Math.pow(1 - frac, 3));

      // 4 sixteenth-note steps per beat
      const step = Math.floor(currentBeat * 4);
      if (step <= this.lastStep) return;
      // Avoid burst of notes on large seeks/respawns
      if (step - this.lastStep > 4) {
        this.lastStep = step - 1;
      }
      this.lastStep = step;

      const t = this.ctx.currentTime;
      const track = TRACKS[this.trackIndex];
      const stepInBar = step % 16;
      const barIndex = Math.floor(step / 16) % 4;
      const beatInBar = Math.floor(stepInBar / 4);
      const eighthInBar = Math.floor(stepInBar / 2);

      // 4-on-the-floor kick
      if (stepInBar % 4 === 0) {
        this._kick(t, isIntensityHigh ? 0.95 : 0.78);
      }

      // Crisp snare on beats 2 & 4
      if (stepInBar === 4 || stepInBar === 12) {
        this._snare(t, isIntensityHigh ? 0.55 : 0.42);
      }

      // Hi-hats: offbeat eighth + extra sixteenth during high energy sections
      if (stepInBar % 2 === 1 || (isIntensityHigh && stepInBar % 2 === 0)) {
        const open = stepInBar % 4 === 2;
        this._hat(t, open ? 0.14 : (stepInBar % 2 === 1 ? 0.08 : 0.045), open ? 0.09 : 0.035);
      }

      // Driving sidechained bassline on 8th notes
      if (stepInBar % 2 === 0) {
        const root = freq(track.bass[barIndex]);
        const octave = (stepInBar % 4 === 2) ? 2 : 1;
        this._bass(t, root * octave, 0.17, isIntensityHigh ? 0.34 : 0.28);
      }

      // Pad chord at the start of every bar
      if (stepInBar === 0) {
        this._pad(t, track.chords[barIndex], 1.75, 0.085);
      }

      // Shimmering arpeggio
      if (stepInBar % 2 === 0) {
        const arpNote = track.arp[barIndex][eighthInBar % 8];
        if (arpNote) {
          this._arp(t, freq(arpNote), 0.12, isIntensityHigh ? 0.11 : 0.08);
        }
      }

      // Melody lead during high energy or even bars
      if (isIntensityHigh || barIndex >= 2) {
        const leadIdx = (barIndex % 2) * 16 + stepInBar;
        const leadNote = track.lead[leadIdx];
        if (leadNote) {
          this._lead(t, freq(leadNote), 0.22, isIntensityHigh ? 0.11 : 0.075);
        }
      }

      // Suppress unused warning
      void beatInBar;
    }

    _kick(t, gainVal) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + 0.25);
    }

    _snare(t, gainVal) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, t);
      filter.Q.value = 0.8;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      src.start(t);
      src.stop(t + 0.17);

      // Tiny body punch
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
      oGain.gain.setValueAtTime(gainVal * 0.45, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(oGain);
      oGain.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + 0.1);
    }

    _hat(t, gainVal, dur) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(7200, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      src.start(t);
      src.stop(t + dur + 0.01);
    }

    _bass(t, f, dur, gainVal) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, t);
      filter.frequency.exponentialRampToValueAtTime(140, t + dur);
      filter.Q.value = 3.5;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(gainVal, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _pad(t, chord, dur, gainVal) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(gainVal, t + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      filter.connect(gain);
      gain.connect(this.musicBus);

      chord.forEach((n) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq(n), t);
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      });
    }

    _arp(t, f, dur, gainVal) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, t);
      filter.frequency.exponentialRampToValueAtTime(700, t + dur);
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _lead(t, f, dur, gainVal) {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc2.frequency.setValueAtTime(f * 1.004, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, t);
      filter.frequency.exponentialRampToValueAtTime(1100, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(gainVal, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    }

    // Crisp SFX
    playJump() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.08);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.12);
    }

    playPad() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.14);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.19);
    }

    playOrb() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(1040, t + 0.11);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.17);
    }

    playPortal() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const notes = [330, 440, 660, 880];
      notes.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(f * 1.4, t + i * 0.03 + 0.18);
        gain.gain.setValueAtTime(0.11, t + i * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.03 + 0.22);
        osc.connect(gain);
        gain.connect(this.sfxBus);
        osc.start(t + i * 0.03);
        osc.stop(t + i * 0.03 + 0.24);
      });
    }

    playCoin() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      [880, 1174.66, 1567.98].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + i * 0.045);
        gain.gain.setValueAtTime(0.2, t + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.26);
        osc.connect(gain);
        gain.connect(this.sfxBus);
        osc.start(t + i * 0.045);
        osc.stop(t + i * 0.045 + 0.28);
      });
    }

    playDeath() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      // Glass shatter + bass boom
      const osc = this.ctx.createOscillator();
      const g1 = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.34);
      g1.gain.setValueAtTime(0.32, t);
      g1.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g1);
      g1.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.38);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, t);
      filter.frequency.exponentialRampToValueAtTime(260, t + 0.28);
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.32, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      src.connect(filter);
      filter.connect(g2);
      g2.connect(this.sfxBus);
      src.start(t);
      src.stop(t + 0.34);
    }

    playCheckpoint() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      [587.33, 880].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t + i * 0.05);
        gain.gain.setValueAtTime(0.14, t + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.16);
        osc.connect(gain);
        gain.connect(this.sfxBus);
        osc.start(t + i * 0.05);
        osc.stop(t + i * 0.05 + 0.18);
      });
    }

    playVictory() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      chord.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + i * 0.075);
        gain.gain.setValueAtTime(0.22, t + i * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.72);
        osc.connect(gain);
        gain.connect(this.sfxBus);
        osc.start(t + i * 0.075);
        osc.stop(t + i * 0.075 + 0.75);
      });
    }
  }

  window.SoundEngine = SoundEngine;
})();
