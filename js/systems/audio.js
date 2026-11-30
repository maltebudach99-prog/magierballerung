// Klänge per Web Audio (keine Audiodateien nötig → läuft auch per file://).
// Lautstärke: Gesamt × Gruppe (sfx/ui). Gleiche Klänge werden gedrosselt (minGap).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class AudioSystem {
    constructor({ data, settings }) {
      this.data = data;
      this.settings = settings;
      this.ctx = null;
      this.master = null;
      this.groups = {};
      this.noiseBuffer = null;
      this.lastPlayed = Object.create(null);
      this.voiceEnds = []; // Endzeiten laufender Stimmen (zeitbasiert, unabhängig von onended)
      this.maxVoices = 24;
      // Browser erlauben Ton erst nach einer Nutzeraktion
      const unlock = () => {
        this._init();
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
      if (settings) settings.onChange(() => this.applyVolume());
    }

    _init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (e) {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      for (const g of ['sfx', 'ui']) {
        this.groups[g] = this.ctx.createGain();
        this.groups[g].connect(this.master);
      }
      // 1 s weißes Rauschen, wird für alle Rauschklänge wiederverwendet
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.applyVolume();
    }

    applyVolume() {
      if (!this.ctx || !this.settings) return;
      const s = this.settings;
      this.master.gain.value = s.get('masterVolume');
      this.groups.sfx.gain.value = s.get('sfxVolume');
      this.groups.ui.gain.value = s.get('uiVolume');
    }

    play(id, volumeScale) {
      const def = this.data.sounds[id];
      if (!def || !this.ctx || this.ctx.state !== 'running') return false;
      if (this.settings && this.settings.get('masterVolume') <= 0) return false;
      const now = this.ctx.currentTime;
      if (now - (this.lastPlayed[id] || -1) < (def.minGap || 0)) return false;
      if (this.voiceEnds.length >= this.maxVoices) this.voiceEnds = this.voiceEnds.filter((t) => t > now);
      if (this.voiceEnds.length >= this.maxVoices) return false;
      this.lastPlayed[id] = now;
      const out = this.groups[def.group] || this.groups.sfx;
      const vol = def.v * (volumeScale === undefined ? 1 : volumeScale);
      if (def.notes) {
        for (let i = 0; i < def.notes.length; i++) {
          this._tone(out, def.type, def.notes[i], def.notes[i], now + i * def.d * 0.8, def.d * 1.6, vol * 0.8, def.noise);
        }
      } else if (def.type === 'noise') {
        this._noise(out, def.f[0], def.f[1], now, def.d, vol);
      } else {
        this._tone(out, def.type, def.f[0], def.f[1], now, def.d, vol, def.noise);
      }
      return true;
    }

    _envelope(gain, start, dur, vol) {
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.01, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    }

    _track(node, end) {
      this.voiceEnds.push(end);
      node.stop(end + 0.02);
    }

    get playing() {
      return this.voiceEnds.length;
    }

    _tone(out, type, f0, f1, start, dur, vol, noise) {
      const c = this.ctx;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, start);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + dur);
      this._envelope(gain, start, dur, vol);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      this._track(osc, start + dur);
      if (noise) this._noise(out, f0 * 2, f1 * 2, start, dur * 0.7, vol * noise);
    }

    _noise(out, f0, f1, start, dur, vol) {
      const c = this.ctx;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.2;
      filter.frequency.setValueAtTime(Math.max(40, f0), start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, f1), start + dur);
      const gain = c.createGain();
      this._envelope(gain, start, dur, vol);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(start, Math.random() * 0.5);
      this._track(src, start + dur);
    }
  }

  G.AudioSystem = AudioSystem;
})();
