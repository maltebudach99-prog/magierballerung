// Fähigkeitenbaum: Ränge steigen automatisch mit der Stufe (ab Patch 0.2), belegte Plätze,
// berechnete Werte für Fähigkeiten und Normalangriff inkl. Talent-Änderungen. Wird gespeichert.
//   Rang = clamp(1 + floor((Stufe − Freischaltstufe) / RANK_EVERY_LEVELS), 0, MAX_RANK)
//   Bestandsschutz: Ränge aus alten Spielständen (vor 0.2 verteilt) gelten weiter, bis die Stufe sie
//   einholt; beim Prestige verfallen sie.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const EMPTY_LIST = Object.freeze([]);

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

  // Talent-Änderungen: add wie Meilensteine (pierce −1 = „durchbohrt alle“ bleibt erhalten),
  // mult als Anteil auf vorhandene Zahlen (0.04 = +4 %); Schlüssel mit Punkt für verschachtelte Werte
  // (z. B. 'projectile.range' beim Normalangriff des Magiers)
  function applyMods(target, mods) {
    if (!mods) return;
    for (let i = 0; i < mods.length; i++) {
      const m = mods[i];
      if (m.add) {
        const allPierce = target.pierce === -1;
        const allPierceProj = !!target.projectile && target.projectile.pierce === -1;
        applyChanges(target, m.add);
        if (allPierce) target.pierce = -1;
        if (allPierceProj) target.projectile.pierce = -1;
      }
      // set: feste Werte (z. B. Talent „Schattenflut“: Radius 600, Dauer 8 s)
      if (m.set) for (const key of Object.keys(m.set)) target[key] = m.set[key];
      if (m.mult) {
        for (const key of Object.keys(m.mult)) {
          const dot = key.indexOf('.');
          const obj = dot > 0 ? target[key.slice(0, dot)] : target;
          const k = dot > 0 ? key.slice(dot + 1) : key;
          if (obj && typeof obj[k] === 'number') obj[k] *= 1 + m.mult[key];
        }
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

  function computeAbilityStats(def, rank, mods) {
    const s = clone(def.params);
    s.abilityId = def.id;
    s.cooldown = def.cooldown;
    s.manaCost = def.manaCost || 0;
    if (G.effectData) s.element = G.effectData.abilityElements[def.id] || 'physical'; // Farbe/Partikel
    if (s.count === undefined) s.count = 1; // damit "+1 Projektil/Einschlag" aus 1 → 2 macht
    if (s.spread === undefined) s.spread = 0;
    applyPerRank(s, def.perRank, rank);
    for (const r of Object.keys(def.milestones).map(Number).sort((a, b) => a - b)) {
      if (r <= rank) applyChanges(s, def.milestones[r].changes);
    }
    applyMods(s, mods); // Talente zuletzt
    s.cooldown = Math.max(0.5, s.cooldown);
    return s;
  }

  function computeBasicAttack(baseAttack, upgrade, rank, mods) {
    const a = clone(baseAttack);
    if (a.count === undefined) a.count = 1;
    if (a.spread === undefined) a.spread = 0;
    if (rank > 0) {
      applyPerRank(a, upgrade.perRank, rank + 1); // Rang 1 = erste Verbesserung
      for (const r of Object.keys(upgrade.milestones).map(Number).sort((x, y) => x - y)) {
        if (r <= rank) applyChanges(a, upgrade.milestones[r].changes);
      }
    }
    applyMods(a, mods);
    return a;
  }

  // Automatischer Rang für eine Freischaltstufe auf einer Spielerstufe
  function rankFor(unlockLevel, level, data) {
    const d = data || G.abilityData;
    if (level < unlockLevel) return 0;
    return Math.min(d.MAX_RANK, 1 + Math.floor((level - unlockLevel) / d.RANK_EVERY_LEVELS));
  }

  class SkillTree {
    constructor({ data, progression }) {
      this.data = data;
      this.progression = progression;
      this.mods = null; // optional: TalentSystem (abilityModsFor, version)
      this._statCache = new Map();
      this._basicCache = null;
      this._cacheLevel = -1;
      this._cacheMods = -1;
      this.reset();
    }

    reset() {
      this.classId = null;
      this.legacyRanks = {};     // Bestandsschutz aus Spielständen vor 0.2
      this.legacyBasicRank = 0;
      this.autoSlotted = [];     // schon einmal automatisch auf einen Platz gelegt (nicht erneut aufdrängen)
      this.slots = new Array(this.data.SLOT_COUNT).fill(null);
      this._invalidate();
    }

    setClass(classId) {
      if (this.classId === classId) return;
      this.reset();
      this.classId = classId;
      this.sync();
    }

    _invalidate() {
      this._statCache.clear();
      this._basicCache = null;
    }

    // Werte hängen an Stufe (Rang) und Talenten – bei Änderung neu berechnen
    _checkCache() {
      const lvl = this.level();
      const mv = this.mods ? this.mods.version : 0;
      if (lvl !== this._cacheLevel || mv !== this._cacheMods) {
        this._cacheLevel = lvl;
        this._cacheMods = mv;
        this._invalidate();
      }
    }

    level() {
      return this.progression ? this.progression.level : 1;
    }

    // Fähigkeiten der Klasse + durch Talente freigeschaltete (talentOnly)
    abilities() {
      if (!this.classId) return [];
      const base = this.data.byClass[this.classId];
      const granted = this.grantedAbilities();
      return granted.length ? base.concat(granted) : base;
    }

    grantedAbilities() {
      const list = this.data.talentAbilities && this.data.talentAbilities[this.classId];
      if (!list || !this.mods || !this.mods.grants) return EMPTY_LIST;
      const g = this.mods.grants();
      return g.length ? list.filter((d) => g.includes(d.id)) : EMPTY_LIST;
    }

    isUnlocked(id) {
      const def = this.data.byId[id];
      if (!def || def.classId !== this.classId || def.unlockLevel > this.level()) return false;
      return !def.talentOnly || (!!this.mods && !!this.mods.grants && this.mods.grants().includes(id));
    }

    autoRank(id, level = this.level()) {
      const def = this.data.byId[id];
      return def ? rankFor(def.unlockLevel, level, this.data) : 0;
    }

    rank(id) {
      if (!this.isUnlocked(id)) return 0;
      const def = this.data.byId[id];
      return Math.min(def.maxRank, Math.max(this.autoRank(id), this.legacyRanks[id] || 0));
    }

    get basicRank() {
      if (!this.classId) return 0;
      return Math.min(this.data.BASIC_MAX_RANK, Math.max(rankFor(this.data.BASIC_UNLOCK_LEVEL, this.level(), this.data), this.legacyBasicRank));
    }

    // Stufe, ab der der nächste Rang automatisch erreicht ist (null = schon maximal)
    nextRankLevel(id) {
      const def = this.data.byId[id];
      const r = this.rank(id);
      if (!def || r >= def.maxRank) return null;
      return def.unlockLevel + r * this.data.RANK_EVERY_LEVELS;
    }

    basicNextRankLevel() {
      const r = this.basicRank;
      if (r >= this.data.BASIC_MAX_RANK) return null;
      return this.data.BASIC_UNLOCK_LEVEL + r * this.data.RANK_EVERY_LEVELS;
    }

    // Fähigkeiten, die auf dieser Stufe freigeschaltet werden oder einen Rang aufsteigen
    rankUpsAt(level) {
      const out = [];
      for (const def of this.abilities()) {
        const now = rankFor(def.unlockLevel, level, this.data);
        const before = rankFor(def.unlockLevel, level - 1, this.data);
        if (now > before && now > (this.legacyRanks[def.id] || 0)) out.push({ def, rank: now });
      }
      return out;
    }

    // Neu freigeschaltete Fähigkeiten einmalig auf einen freien Platz legen
    sync() {
      const added = [];
      for (const def of this.abilities()) {
        if (!this.isUnlocked(def.id) || this.autoSlotted.includes(def.id)) continue;
        this.autoSlotted.push(def.id);
        if (!this.slots.includes(def.id)) {
          const free = this.slots.indexOf(null);
          if (free >= 0) this.slots[free] = def.id;
        }
        added.push(def);
      }
      // Plätze mit (noch) nicht freigeschalteten Fähigkeiten leeren (z. B. nach Prestige)
      for (let i = 0; i < this.slots.length; i++) if (this.slots[i] && !this.isUnlocked(this.slots[i])) this.slots[i] = null;
      return added;
    }

    // Legt eine freigeschaltete Fähigkeit auf einen Platz (tauscht, falls sie schon woanders liegt)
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

    // Prestige: Stufe fällt auf 1 → Plätze leeren, Bestandsschutz verfällt
    resetForPrestige() {
      this.legacyRanks = {};
      this.legacyBasicRank = 0;
      this.autoSlotted = [];
      this.slots.fill(null);
      this._invalidate();
      this.sync();
    }

    getAbilityStats(id) {
      this._checkCache();
      let s = this._statCache.get(id);
      if (!s) {
        const def = this.data.byId[id];
        s = computeAbilityStats(def, Math.max(1, this.rank(id)), this.mods ? this.mods.abilityModsFor(def) : null);
        this._statCache.set(id, s);
      }
      return s;
    }

    // Werte für einen bestimmten Rang (z. B. Vorschau im Menü), ohne Cache
    previewStats(id, rank) {
      const def = this.data.byId[id];
      return computeAbilityStats(def, rank, this.mods ? this.mods.abilityModsFor(def) : null);
    }

    getBasicAttack() {
      this._checkCache();
      if (!this._basicCache) {
        const base = G.classes[this.classId].attack;
        this._basicCache = computeBasicAttack(base, this.data.basicUpgrades[this.classId], this.basicRank, this.mods ? this.mods.abilityModsFor(null, base) : null);
      }
      return this._basicCache;
    }

    serialize() {
      return {
        classId: this.classId,
        slots: this.slots.slice(),
        legacyRanks: Object.assign({}, this.legacyRanks),
        legacyBasicRank: this.legacyBasicRank,
        autoSlotted: this.autoSlotted.slice(),
      };
    }

    deserialize(d) {
      this.reset();
      if (!d.classId || !this.data.byClass[d.classId]) return;
      this.classId = d.classId;
      // Bestandsschutz (nach Migration 11 → 12 in legacyRanks; ältere Form "ranks" wird ebenso gelesen)
      const legacy = d.legacyRanks || d.ranks;
      if (legacy && typeof legacy === 'object') {
        for (const id of Object.keys(legacy)) {
          const def = this.data.byId[id];
          const r = legacy[id];
          if (def && def.classId === d.classId && Number.isInteger(r) && r > 0) this.legacyRanks[id] = Math.min(r, def.maxRank);
        }
      }
      const lb = Number.isInteger(d.legacyBasicRank) ? d.legacyBasicRank : d.basicRank;
      this.legacyBasicRank = Number.isInteger(lb) ? Math.max(0, Math.min(lb, this.data.BASIC_MAX_RANK)) : 0;
      // Mehr alte Ränge als damals möglich (manipulierter Spielstand) → Bestandsschutz verfällt
      let spent = this.legacyBasicRank;
      for (const id of Object.keys(this.legacyRanks)) spent += this.legacyRanks[id];
      if (spent > Math.max(0, this.level() - 1)) {
        this.legacyRanks = {};
        this.legacyBasicRank = 0;
      }
      if (Array.isArray(d.autoSlotted)) {
        for (const id of d.autoSlotted) if (this.data.byId[id] && this.data.byId[id].classId === d.classId && !this.autoSlotted.includes(id)) this.autoSlotted.push(id);
      } else {
        for (const id of Object.keys(this.legacyRanks)) this.autoSlotted.push(id);
      }
      // Plätze: jede Fähigkeit dieser Klasse übernehmen. Ob sie freigeschaltet ist (Stufe, Talent), prüft sync() –
      // main.js ruft es nach dem Laden auf, wenn auch Talente und Klasse feststehen.
      if (Array.isArray(d.slots)) {
        for (let i = 0; i < this.slots.length; i++) {
          const id = d.slots[i];
          const def = id && this.data.byId[id];
          if (def && def.classId === d.classId && !this.slots.includes(id)) this.slots[i] = id;
        }
      }
      this._invalidate();
    }
  }

  G.SkillTree = SkillTree;
  G.skillMath = Object.freeze({ computeAbilityStats, computeBasicAttack, applyChanges, applyMods, rankFor });
})();
