// Fähigkeitenbaum: Ränge, Fähigkeitspunkte (1 pro Stufe ab Stufe 2), belegte Plätze,
// berechnete Werte für Fähigkeiten und Normalangriff. Wird gespeichert.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // Wendet Meilenstein-Änderungen an: Zahlen werden addiert, Objekte rekursiv zusammengeführt,
  // "effects" ersetzen jeweils den ganzen Effekt (z. B. stärkeres Brennen), alles andere wird gesetzt.
  function applyChanges(target, changes) {
    for (const key of Object.keys(changes)) {
      const v = changes[key];
      if (key === 'effects') {
        target.effects = Object.assign({}, target.effects || {}, clone(v));
      } else if (typeof v === 'number') {
        target[key] = (target[key] || 0) + v;
      } else if (v && typeof v === 'object') {
        if (!target[key] || typeof target[key] !== 'object') target[key] = {};
        applyChanges(target[key], v);
      } else {
        target[key] = v;
      }
    }
  }

  // perRank: damage/cooldown relativ, alles andere additiv; (rank - 1) Mal angewendet
  function applyPerRank(target, perRank, rank) {
    const n = rank - 1;
    if (n <= 0) return;
    for (const key of Object.keys(perRank)) {
      const v = perRank[key];
      if (key === 'damage') target.damage *= 1 + v * n;
      else if (key === 'cooldown') target.cooldown *= Math.max(0.3, 1 + v * n);
      else target[key] = (target[key] || 0) + v * n;
    }
  }

  function computeAbilityStats(def, rank) {
    const s = clone(def.params);
    s.cooldown = def.cooldown;
    s.manaCost = def.manaCost || 0;
    if (G.effectData) s.element = G.effectData.abilityElements[def.id] || 'physical'; // Farbe/Partikel
    if (s.count === undefined) s.count = 1; // damit "+1 Projektil/Einschlag" aus 1 → 2 macht
    if (s.spread === undefined) s.spread = 0;
    applyPerRank(s, def.perRank, rank);
    for (const r of Object.keys(def.milestones).map(Number).sort((a, b) => a - b)) {
      if (r <= rank) applyChanges(s, def.milestones[r].changes);
    }
    s.cooldown = Math.max(0.5, s.cooldown);
    return s;
  }

  function computeBasicAttack(baseAttack, upgrade, rank) {
    const a = clone(baseAttack);
    if (a.count === undefined) a.count = 1;
    if (a.spread === undefined) a.spread = 0;
    if (rank <= 0) return a;
    applyPerRank(a, upgrade.perRank, rank + 1); // Rang 1 = erste Verbesserung
    for (const r of Object.keys(upgrade.milestones).map(Number).sort((x, y) => x - y)) {
      if (r <= rank) applyChanges(a, upgrade.milestones[r].changes);
    }
    return a;
  }

  class SkillTree {
    constructor({ data, progression }) {
      this.data = data;
      this.progression = progression;
      this._statCache = new Map();
      this._basicCache = null;
      this.reset();
    }

    reset() {
      this.classId = null;
      this.ranks = {};
      this.basicRank = 0;
      this.slots = new Array(this.data.SLOT_COUNT).fill(null);
      this._invalidate();
    }

    setClass(classId) {
      if (this.classId === classId) return;
      this.reset();
      this.classId = classId;
    }

    _invalidate() {
      this._statCache.clear();
      this._basicCache = null;
    }

    level() {
      return this.progression ? this.progression.level : 1;
    }

    abilities() {
      return this.classId ? this.data.byClass[this.classId] : [];
    }

    rank(id) {
      return this.ranks[id] || 0;
    }

    isUnlocked(id) {
      const def = this.data.byId[id];
      return !!def && def.classId === this.classId && def.unlockLevel <= this.level();
    }

    spentPoints() {
      let n = this.basicRank;
      for (const id of Object.keys(this.ranks)) n += this.ranks[id];
      return n;
    }

    totalPoints() {
      return Math.max(0, this.level() - 1);
    }

    availablePoints() {
      return this.totalPoints() - this.spentPoints();
    }

    canLearn(id) {
      const def = this.data.byId[id];
      return !!def && this.isUnlocked(id) && this.rank(id) < def.maxRank && this.availablePoints() > 0;
    }

    learn(id) {
      if (!this.canLearn(id)) return false;
      this.ranks[id] = this.rank(id) + 1;
      if (this.ranks[id] === 1 && !this.slots.includes(id)) {
        const free = this.slots.indexOf(null);
        if (free >= 0) this.slots[free] = id; // automatisch auf freien Platz legen
      }
      this._invalidate();
      return true;
    }

    canUpgradeBasic() {
      return !!this.classId && this.basicRank < this.data.BASIC_MAX_RANK && this.availablePoints() > 0;
    }

    upgradeBasic() {
      if (!this.canUpgradeBasic()) return false;
      this.basicRank++;
      this._invalidate();
      return true;
    }

    // Legt eine gelernte Fähigkeit auf einen Platz (tauscht, falls sie schon woanders liegt)
    equip(id, slot) {
      if (this.rank(id) < 1 || slot < 0 || slot >= this.slots.length) return false;
      const current = this.slots.indexOf(id);
      if (current >= 0) this.slots[current] = this.slots[slot];
      this.slots[slot] = id;
      return true;
    }

    unequip(slot) {
      if (slot >= 0 && slot < this.slots.length) this.slots[slot] = null;
    }

    // Alle Punkte zurückerstatten
    respec() {
      this.ranks = {};
      this.basicRank = 0;
      this.slots.fill(null);
      this._invalidate();
    }

    getAbilityStats(id) {
      let s = this._statCache.get(id);
      if (!s) {
        const def = this.data.byId[id];
        s = computeAbilityStats(def, Math.max(1, this.rank(id)));
        this._statCache.set(id, s);
      }
      return s;
    }

    // Werte für einen bestimmten Rang (z. B. Vorschau im Menü), ohne Cache
    previewStats(id, rank) {
      return computeAbilityStats(this.data.byId[id], rank);
    }

    getBasicAttack() {
      if (!this._basicCache) {
        const base = G.classes[this.classId].attack;
        this._basicCache = computeBasicAttack(base, this.data.basicUpgrades[this.classId], this.basicRank);
      }
      return this._basicCache;
    }

    serialize() {
      return { classId: this.classId, ranks: Object.assign({}, this.ranks), basicRank: this.basicRank, slots: this.slots.slice() };
    }

    deserialize(d) {
      this.reset();
      if (!d.classId || !this.data.byClass[d.classId]) return;
      this.classId = d.classId;
      if (d.ranks && typeof d.ranks === 'object') {
        for (const id of Object.keys(d.ranks)) {
          const def = this.data.byId[id];
          const r = d.ranks[id];
          if (def && def.classId === d.classId && Number.isInteger(r) && r > 0) this.ranks[id] = Math.min(r, def.maxRank);
        }
      }
      this.basicRank = Number.isInteger(d.basicRank) ? Math.max(0, Math.min(d.basicRank, this.data.BASIC_MAX_RANK)) : 0;
      if (Array.isArray(d.slots)) {
        for (let i = 0; i < this.slots.length; i++) {
          const id = d.slots[i];
          if (id && this.rank(id) > 0 && !this.slots.includes(id)) this.slots[i] = id;
        }
      }
      // Mehr Punkte verteilt als vorhanden (z. B. manipulierter Spielstand) → zurückerstatten
      if (this.spentPoints() > this.totalPoints()) this.respec();
      this._invalidate();
    }
  }

  G.SkillTree = SkillTree;
  G.skillMath = Object.freeze({ computeAbilityStats, computeBasicAttack, applyChanges });
})();
