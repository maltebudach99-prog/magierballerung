// Prestige: Stufe, Punkte, permanente Boni, Titel. Das eigentliche Zurücksetzen der anderen
// Systeme steuert main.js (performPrestige), damit hier keine Abhängigkeiten zu allen Systemen nötig sind.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class PrestigeSystem {
    constructor({ data }) {
      this.data = data;
      this.byId = {};
      for (const p of data.perks) this.byId[p.id] = p;
      this.reset();
    }

    reset() {
      this.level = 0;     // Anzahl durchgeführter Prestiges
      this.points = 0;    // noch nicht ausgegebene Punkte
      this.ranks = {};    // perk-id → Rang
    }

    canPrestige(playerLevel) {
      return playerLevel >= this.data.requiredLevel;
    }

    // Punkte, die ein Prestige jetzt bringen würde
    pointsFor(playerLevel, highestWave) {
      if (!this.canPrestige(playerLevel)) return 0;
      const p = this.data.points;
      return p.base + Math.floor((playerLevel - this.data.requiredLevel) / p.levelStep) + Math.floor(highestWave / p.waveStep);
    }

    // Prestige-Stufe erhöhen und Punkte gutschreiben. Gibt die neuen Titel-IDs zurück.
    advance(points) {
      this.level++;
      this.points += points;
      return this.data.titles.filter((t) => t.level === this.level).map((t) => t.title);
    }

    // Alle Titel, die zur aktuellen Prestige-Stufe gehören
    earnedTitles() {
      return this.data.titles.filter((t) => this.level >= t.level).map((t) => t.title);
    }

    rank(id) {
      return this.ranks[id] || 0;
    }

    buyError(id) {
      const perk = this.byId[id];
      if (!perk) return G.t('error.unknownPerk');
      if (this.rank(id) >= perk.maxRank) return G.t('error.perkMaxed');
      if (this.points < perk.cost) return G.t('error.noPrestigePoints');
      return null;
    }

    buy(id) {
      if (this.buyError(id)) return false;
      this.points -= this.byId[id].cost;
      this.ranks[id] = this.rank(id) + 1;
      return true;
    }

    // Alle Punkte zurückerstatten (kostenlos)
    respec() {
      for (const id of Object.keys(this.ranks)) this.points += this.ranks[id] * this.byId[id].cost;
      this.ranks = {};
    }

    _sum(stat) {
      let s = 0;
      for (const id of Object.keys(this.ranks)) {
        const p = this.byId[id];
        if (p && p.stat === stat) s += p.value * this.ranks[id];
      }
      return s;
    }

    damageMult() { return 1 + this._sum('damageMult'); }
    hpMult() { return 1 + this._sum('hpMult'); }
    moveSpeedMult() { return 1 + this._sum('moveSpeedMult'); }
    critChanceAdd() { return this._sum('critChanceAdd'); }
    cooldownMult() { return Math.max(0.5, 1 - this._sum('cooldownMult')); }
    xpMult() { return 1 + this._sum('xpMult'); }
    glueglueMult() { return 1 + this._sum('glueglueMult'); }
    materialMult() { return 1 + this._sum('materialMult'); }
    startGold() { return this._sum('startGold'); }

    serialize() {
      return { level: this.level, points: this.points, ranks: Object.assign({}, this.ranks) };
    }

    deserialize(d) {
      this.reset();
      this.level = Number.isInteger(d.level) && d.level > 0 ? d.level : 0;
      this.points = Number.isInteger(d.points) && d.points > 0 ? d.points : 0;
      if (d.ranks && typeof d.ranks === 'object') {
        for (const id of Object.keys(d.ranks)) {
          const p = this.byId[id];
          const r = d.ranks[id];
          if (p && Number.isInteger(r) && r > 0) this.ranks[id] = Math.min(r, p.maxRank);
        }
      }
    }
  }

  G.PrestigeSystem = PrestigeSystem;
})();
