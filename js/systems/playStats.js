// Allgemeine Spielstand-Infos: Spielzeit und Erstellungsdatum.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class PlayStats {
    constructor() {
      this.playTime = 0; // Sekunden
      this.createdAt = null;
      this.reset();
    }

    reset() {
      this.playTime = 0;
      this.createdAt = new Date().toISOString();
    }

    update(dt) {
      this.playTime += dt;
    }

    serialize() {
      return { playTime: Math.floor(this.playTime), createdAt: this.createdAt };
    }

    deserialize(data) {
      this.playTime = Number.isFinite(data.playTime) && data.playTime > 0 ? data.playTime : 0;
      this.createdAt = typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString();
    }

    formatPlayTime() {
      const total = Math.floor(this.playTime);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
  }

  G.PlayStats = PlayStats;
})();
