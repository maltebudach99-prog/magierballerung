// Spielerfortschritt: XP, Stufe, Glüglü, Boss-Trophäen. Wird gespeichert.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class Progression {
    constructor(data) {
      this.data = data;
      this.onLevelUp = null;  // (neueStufe, anzahlAufstiege) => void
      this.onTrophy = null;   // (bossId, anzahl) => void
      this.onGain = null;     // (glüglü) => void – bei jedem Glüglü-Zuwachs
      this.xpMultProvider = null; // () => Faktor auf erhaltene XP
      this.reset();
    }

    reset() {
      this.level = 1;
      this.xp = 0;
      this.glueglue = 0;
      this.trophies = 0;
      this.bossKills = {};
    }

    xpToNext() {
      return Math.round(this.data.xpBase * Math.pow(this.level, this.data.xpGrowth));
    }

    addXp(amount) {
      if (this.xpMultProvider) amount = Math.round(amount * this.xpMultProvider()); // z. B. Prestige-Bonus
      if (G.balance && G.balance.xpRate !== 1) amount = Math.round(amount * G.balance.xpRate); // js/data/balance.js
      this.xp += amount;
      let ups = 0;
      while (this.xp >= this.xpToNext()) {
        this.xp -= this.xpToNext();
        this.level++;
        ups++;
      }
      if (ups > 0 && this.onLevelUp) this.onLevelUp(this.level, ups);
    }

    addGlueglue(amount) {
      const n = Math.max(0, Math.floor(amount));
      this.glueglue += n;
      if (n > 0 && this.onGain) this.onGain(n);
    }

    addTrophy(bossId) {
      this.trophies++;
      this.bossKills[bossId] = (this.bossKills[bossId] || 0) + 1;
      if (this.onTrophy) this.onTrophy(bossId, this.trophies);
    }

    hpMultiplier() {
      const d = this.data;
      return 1 + d.perLevel.hpBonus * (this.level - 1) + d.bossTrophy.hpBonus * this.trophies;
    }

    damageMultiplier() {
      const d = this.data;
      return 1 + d.perLevel.damageBonus * (this.level - 1) + d.bossTrophy.damageBonus * this.trophies;
    }

    armorBonus() {
      return this.data.perLevel.armorBonus * (this.level - 1);
    }

    manaBonus() {
      return this.data.perLevel.manaBonus * (this.level - 1);
    }

    serialize() {
      return {
        level: this.level,
        xp: this.xp,
        glueglue: this.glueglue,
        trophies: this.trophies,
        bossKills: Object.assign({}, this.bossKills),
      };
    }

    deserialize(d) {
      const int = (v, min) => (Number.isFinite(v) && v >= min ? Math.floor(v) : min);
      this.level = int(d.level, 1);
      this.xp = int(d.xp, 0);
      this.glueglue = int(d.glueglue, 0);
      this.trophies = int(d.trophies, 0);
      this.bossKills = {};
      if (d.bossKills && typeof d.bossKills === 'object') {
        for (const id of Object.keys(d.bossKills)) this.bossKills[id] = int(d.bossKills[id], 0);
      }
    }
  }

  G.Progression = Progression;
})();
