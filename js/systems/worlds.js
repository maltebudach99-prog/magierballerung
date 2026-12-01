// Welten: aktuelle Welt, Wellenfortschritt pro Welt, Freischaltung, Erstsieg-Belohnungen.
// Das WaveSystem fragt hier Monsterauswahl, Boss, Mini-Bosse, Schwierigkeit und Belohnungen ab.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class WorldSystem {
    constructor({ data }) {
      this.data = data;
      this.waves = null;         // wird in main.js gesetzt (Quelle für den Fortschritt der aktuellen Welt)
      this.onUnlock = null;      // (welt) => void
      this.reset();
    }

    reset() {
      this.currentId = this.data.defaultWorld;
      this.progress = {};        // id → { wave, bestWave }
      for (const w of this.data.worlds) this.progress[w.id] = { wave: 1, bestWave: 0 };
      this.firstBossKills = {};  // id → true
      this.knownUnlocked = { [this.data.defaultWorld]: true };
    }

    current() {
      return this.data.byId[this.currentId];
    }

    // Fortschritt der aktuellen Welt aus dem Wellensystem übernehmen
    _syncCurrent() {
      if (!this.waves) return;
      this.progress[this.currentId] = { wave: this.waves.wave, bestWave: this.waves.bestWave };
    }

    bestWave(id) {
      if (id === this.currentId && this.waves) return Math.max(this.waves.bestWave, this.progress[id].bestWave);
      return this.progress[id] ? this.progress[id].bestWave : 0;
    }

    isUnlocked(id) {
      const w = this.data.byId[id];
      if (!w) return false;
      if (!w.unlock) return true;
      return this.bestWave(w.unlock.world) >= w.unlock.bestWave;
    }

    unlockText(w) {
      if (!w.unlock) return '';
      return G.t('worlds.unlockHint', { world: this.data.byId[w.unlock.world].name, wave: w.unlock.bestWave });
    }

    // Nach jeder geschafften Welle: neu freigeschaltete Welten melden
    checkUnlocks() {
      const fresh = [];
      for (const w of this.data.worlds) {
        if (!this.knownUnlocked[w.id] && this.isUnlocked(w.id)) {
          this.knownUnlocked[w.id] = true;
          fresh.push(w);
          if (this.onUnlock) this.onUnlock(w);
        }
      }
      return fresh;
    }

    // Wechselt die Welt; das Wellensystem übernimmt den gespeicherten Fortschritt der Zielwelt.
    switchTo(id) {
      if (!this.isUnlocked(id) || id === this.currentId) return false;
      this._syncCurrent();
      this.currentId = id;
      if (this.waves) {
        const p = this.progress[id];
        this.waves.wave = p.wave;
        this.waves.bestWave = p.bestWave;
        this.waves.prepare(this.waves.cfg.firstCountdown);
      }
      return true;
    }

    // Erstsieg über den Weltboss? (true nur beim ersten Mal)
    registerBossKill(bossId) {
      const w = this.current();
      if (w.boss !== bossId || this.firstBossKills[w.id]) return false;
      this.firstBossKills[w.id] = true;
      return true;
    }

    // ---------- Schnittstelle für das WaveSystem ----------

    enemyPool() {
      return this.current().enemies;
    }

    bossId() {
      return this.current().boss;
    }

    minibossIds() {
      return this.current().minibosses;
    }

    tierOffset() {
      return this.current().tierOffset;
    }

    difficulty() {
      return this.current().difficulty;
    }

    // Wellen-Versatz der aktuellen Welt (Leben/Schaden der Gegner, Patch 0.3)
    waveOffset() {
      return this.current().waveOffset || 0;
    }

    rewards() {
      return this.current().rewards;
    }

    // ---------- Speichern ----------

    serialize() {
      this._syncCurrent();
      const progress = {};
      for (const id of Object.keys(this.progress)) progress[id] = Object.assign({}, this.progress[id]);
      return { current: this.currentId, progress, firstBossKills: Object.assign({}, this.firstBossKills), knownUnlocked: Object.keys(this.knownUnlocked) };
    }

    deserialize(d) {
      this.reset();
      if (d.progress && typeof d.progress === 'object') {
        for (const w of this.data.worlds) {
          const p = d.progress[w.id];
          if (!p) continue;
          this.progress[w.id] = {
            wave: Number.isInteger(p.wave) && p.wave >= 1 ? p.wave : 1,
            bestWave: Number.isInteger(p.bestWave) && p.bestWave >= 0 ? p.bestWave : 0,
          };
        }
      }
      if (d.firstBossKills && typeof d.firstBossKills === 'object') {
        for (const w of this.data.worlds) if (d.firstBossKills[w.id]) this.firstBossKills[w.id] = true;
      }
      if (Array.isArray(d.knownUnlocked)) for (const id of d.knownUnlocked) if (this.data.byId[id]) this.knownUnlocked[id] = true;
      // Gesperrte Welt im Spielstand (z. B. manipuliert) → Startwelt
      this.currentId = this.data.byId[d.current] ? d.current : this.data.defaultWorld;
      if (!this.isUnlocked(this.currentId)) this.currentId = this.data.defaultWorld;
    }
  }

  G.WorldSystem = WorldSystem;
})();
