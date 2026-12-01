// Talentsystem: Talentpunkte (Stufe + Welt-Endbosse), Talentseiten pro Klasse, Verteilregeln der Ebenen,
// zusammengerechnete Werte für die Player-Getter, Fähigkeitsänderungen und Kampf-Auslöser. Wird gespeichert.
// Daten: js/data/talents.js · Kampfwirkung: js/systems/talentEffects.js
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const NONE = Object.freeze([]);
  const EMPTY = Object.freeze({ stats: Object.freeze({}), abilityMods: NONE, damageMods: NONE, allyDamageMods: NONE, critMods: NONE, effects: NONE, stacks: NONE, meters: NONE, auras: NONE, conditional: NONE, grants: NONE });

  class TalentSystem {
    // classProvider: () => aktuelle Klassen-id; canRespec: () => bool (Umverteilen nur zwischen den Wellen)
    constructor({ data, progression, classProvider }) {
      this.data = data;
      this.progression = progression;
      this.classProvider = classProvider || (() => null);
      this.canRespec = () => true;
      this.onChanged = null; // () => void, nach jeder Änderung der Verteilung
      this.version = 0;      // steigt bei jeder Änderung (Caches in SkillTree/TalentEffects)
      this.dynamic = null;   // laufende Werte (vom TalentEffectSystem gesetzt)
      this.pageLock = null;  // (index) => true, wenn die Seite freigeschaltet ist (3. Seite: Klassen-Meisterschaft)
      this._agg = null;
      this._aggKey = '';
      this.reset();
    }

    reset() {
      this.byClass = {};
      this._touch();
    }

    _touch() {
      this.version++;
      this._agg = null;
    }

    _changed() {
      this._touch();
      if (this.onChanged) this.onChanged();
    }

    classId() {
      return this.classProvider();
    }

    trees(classId = this.classId()) {
      return (classId && this.data.byClass[classId]) || [];
    }

    _state(classId = this.classId(), create = true) {
      if (!classId) return null;
      let s = this.byClass[classId];
      if (!s && create) {
        s = { active: 0, pages: [] };
        for (let i = 0; i < this.data.pages; i++) s.pages.push({ name: `Seite ${i + 1}`, points: {} });
        this.byClass[classId] = s;
      }
      return s || null;
    }

    page() {
      const s = this._state();
      if (s && !this.isPageUnlocked(s.active)) s.active = 0; // z. B. nach „Auch Meisterschaft löschen“
      return s ? s.pages[s.active] : null;
    }

    // Weitere Seiten über die Klassen-Meisterschaft (pageLock: (index) => freigeschaltet?)
    isPageUnlocked(index) {
      return !this.pageLock || this.pageLock(index);
    }

    activePageIndex() {
      const s = this._state();
      return s ? s.active : 0;
    }

    pages() {
      const s = this._state();
      return s ? s.pages : [];
    }

    // ---------- Punkte ----------

    pointsFromLevel(level = this.progression.level) {
      const p = this.data.points;
      return Math.min(p.maxFromLevel, Math.floor(level / p.perLevels));
    }

    bossPoints() {
      const kills = this.progression.bossKills || {};
      return this.data.points.bossIds.filter((id) => kills[id] > 0).length;
    }

    totalPoints() {
      return Math.min(this.data.points.max, this.pointsFromLevel() + this.bossPoints());
    }

    spentPoints(page = this.page()) {
      if (!page) return 0;
      let n = 0;
      for (const id of Object.keys(page.points)) n += page.points[id];
      return n;
    }

    availablePoints() {
      return this.classId() ? this.totalPoints() - this.spentPoints() : 0;
    }

    points(id) {
      const page = this.page();
      return (page && page.points[id]) || 0;
    }

    // Punkte in einem Baum, nur Ebenen unterhalb von `belowTier` (ohne Angabe: alle)
    treePoints(tree, belowTier = 99, page = this.page()) {
      if (!page) return 0;
      let n = 0;
      for (let i = 0; i < tree.tiers.length && i < belowTier; i++) {
        for (const t of tree.tiers[i]) n += page.points[t.id] || 0;
      }
      return n;
    }

    tierPoints(tree, tierIndex, page = this.page()) {
      if (!page) return 0;
      let n = 0;
      for (const t of tree.tiers[tierIndex]) n += page.points[t.id] || 0;
      return n;
    }

    tierUnlocked(tree, tierIndex) {
      return this.treePoints(tree, tierIndex) >= this.data.tiers[tierIndex].requires;
    }

    info(id) {
      const e = this.data.byId[id];
      return e && e.classId === this.classId() ? e : null;
    }

    // ---------- Regeln ----------

    canAdd(id) {
      const e = this.info(id);
      if (!e || this.availablePoints() <= 0) return false;
      const tier = this.data.tiers[e.tierIndex];
      if (!this.tierUnlocked(e.tree, e.tierIndex)) return false;
      if (tier.kind === 'split') return this.tierPoints(e.tree, e.tierIndex) < tier.points;
      return this.tierPoints(e.tree, e.tierIndex) === 0; // Wahl-Ebene: noch nichts gewählt
    }

    // Entfernen geht nur zwischen den Wellen und nur, wenn höhere Ebenen dadurch nicht ungültig werden
    canRemove(id) {
      const e = this.info(id);
      if (!e || this.points(id) <= 0 || !this.canRespec()) return false;
      const page = this.page();
      page.points[id]--;
      const ok = this._treeValid(e.tree, page);
      page.points[id]++;
      return ok;
    }

    // Wahl-Ebene: anderes Talent derselben Ebene wählen (tauscht, Punktzahl bleibt gleich)
    canSwitchTo(id) {
      const e = this.info(id);
      if (!e || this.points(id) > 0 || !this.canRespec()) return false;
      const tier = this.data.tiers[e.tierIndex];
      return tier.kind !== 'split' && this.tierPoints(e.tree, e.tierIndex) === 1 && this.tierUnlocked(e.tree, e.tierIndex);
    }

    add(id) {
      if (!this.canAdd(id)) return false;
      const page = this.page();
      page.points[id] = (page.points[id] || 0) + 1;
      this._changed();
      return true;
    }

    remove(id) {
      if (!this.canRemove(id)) return false;
      const page = this.page();
      if (--page.points[id] <= 0) delete page.points[id];
      this._changed();
      return true;
    }

    switchTo(id) {
      if (!this.canSwitchTo(id)) return false;
      const e = this.info(id);
      const page = this.page();
      for (const t of e.tree.tiers[e.tierIndex]) delete page.points[t.id];
      page.points[id] = 1;
      this._changed();
      return true;
    }

    _treeValid(tree, page) {
      for (let i = 0; i < tree.tiers.length; i++) {
        const pts = this.tierPoints(tree, i, page);
        if (pts === 0) continue;
        const tier = this.data.tiers[i];
        if (this.treePoints(tree, i, page) < tier.requires) return false;
        if (tier.kind === 'split' ? pts > tier.points : pts !== 1) return false;
        if (tier.kind !== 'split' && tree.tiers[i].some((t) => (page.points[t.id] || 0) > 1)) return false;
      }
      return true;
    }

    resetPage() {
      const page = this.page();
      if (!page || !this.canRespec() || this.spentPoints(page) === 0) return false;
      page.points = {};
      this._changed();
      return true;
    }

    setActivePage(index) {
      const s = this._state();
      if (!s || index === s.active || index < 0 || index >= s.pages.length || !this.canRespec() || !this.isPageUnlocked(index)) return false;
      s.active = index;
      this.validate(); // andere Seite kann mehr Punkte haben, als gerade da sind
      this._changed();
      return true;
    }

    // Prestige: Verteilung aller Seiten der aktuellen Klasse zurücksetzen (Namen bleiben)
    resetForPrestige() {
      const s = this._state();
      if (!s) return;
      for (const p of s.pages) p.points = {};
      this._changed();
    }

    // Nach Laden, Stufenverlust, Klassenwechsel: ungültige Seiten leeren (keine halben Zustände)
    validate() {
      const s = this._state(this.classId(), false);
      if (!s) return;
      const total = this.totalPoints();
      let changed = false;
      for (const page of s.pages) {
        let ok = this.spentPoints(page) <= total;
        for (const tree of this.trees()) if (ok && !this._treeValid(tree, page)) ok = false;
        if (!ok) {
          page.points = {};
          changed = true;
        }
      }
      if (changed) this._touch();
    }

    // ---------- Zusammengerechnete Wirkung der aktiven Seite ----------

    aggregate() {
      const page = this.page();
      if (!page) return EMPTY;
      // Cache gilt für Klasse + Seite + Stand (ohne Allokation, Getter werden oft aufgerufen)
      const cls = this.classId();
      if (this._agg && this._aggClass === cls && this._aggPage === page && this._aggVersion === this.version) return this._agg;
      this._aggClass = cls;
      this._aggPage = page;
      this._aggVersion = this.version;
      const out = { stats: {}, abilityMods: [], damageMods: [], allyDamageMods: [], critMods: [], effects: [], stacks: [], meters: [], auras: [], conditional: [], grants: [] };
      for (const id of Object.keys(page.points)) {
        const e = this.info(id);
        if (!e) continue;
        const n = page.points[id];
        const t = e.talent;
        if (t.perPoint) this._collect(out, t.perPoint, n, t);
        this._collect(out, t, 1, t);
      }
      this._agg = out;
      return out;
    }

    _collect(out, src, n, talent) {
      if (src.stats) for (const k of Object.keys(src.stats)) out.stats[k] = (out.stats[k] || 0) + src.stats[k] * n;
      if (src.abilityMods) {
        for (const m of src.abilityMods) {
          const add = {};
          const mult = {};
          if (m.add) for (const k of Object.keys(m.add)) add[k] = typeof m.add[k] === 'number' ? m.add[k] * n : m.add[k];
          if (m.mult) for (const k of Object.keys(m.mult)) mult[k] = m.mult[k] * n;
          out.abilityMods.push({ target: m.target, add, mult, set: m.set || null });
        }
      }
      // Bedingter Schaden/Krit: bei Punkte-Talenten mit den Punkten skaliert (mult 1.03 × 3 Punkte → 1.09)
      if (src.damageMods) for (const m of src.damageMods) out.damageMods.push(n === 1 ? m : { if: m.if, mult: 1 + (m.mult - 1) * n });
      if (src.effects) for (const fx of src.effects) out.effects.push({ talentId: talent.id, def: fx });
      if (src.stacks) out.stacks.push({ talentId: talent.id, def: src.stacks });
      if (src.meters) for (const m of src.meters) out.meters.push({ talentId: talent.id, def: m });
      if (src.auras) for (const a of src.auras) out.auras.push({ talentId: talent.id, def: a });
      if (src.conditional) for (const c of src.conditional) out.conditional.push({ talentId: talent.id, def: c, n });
      if (src.critMods) for (const m of src.critMods) out.critMods.push(n === 1 ? m : { if: m.if, add: m.add * n });
      if (src.allyDamageMods) for (const m of src.allyDamageMods) out.allyDamageMods.push(n === 1 ? m : { if: m.if, mult: 1 + (m.mult - 1) * n });
      if (src.grants && !out.grants.includes(src.grants)) out.grants.push(src.grants);
    }

    // Durch Talente freigeschaltete Fähigkeiten (ids)
    grants() {
      return this.aggregate().grants;
    }

    // Laufende Werte aus bedingten Talenten/Stärkungen (setzt das TalentEffectSystem)
    setDynamic(stats) {
      this.dynamic = stats;
    }

    // Fester Wert aus der Verteilung + laufender Wert (bedingte Talente, Stärkungen, Stapel)
    stat(name) {
      const v = this.aggregate().stats[name] || 0;
      const d = this.dynamic;
      return d && d[name] ? v + d[name] : v;
    }

    // Änderungen für eine Fähigkeit (def) bzw. den Normalangriff (def = null, attack = Angriffswerte).
    // Ziele: Fähigkeits-id | '@all' | '@basic' | '@melee' | '@projectile' (Fähigkeiten dieses Typs + passender
    // Normalangriff) | '@type:<typ>' | '@element:<element>' (z. B. '@element:fire')
    abilityModsFor(def, attack) {
      const list = this.aggregate().abilityMods;
      const out = [];
      const type = def ? def.type : attack && attack.type;
      for (const m of list) {
        const t = m.target;
        if (t === '@all') out.push(m);
        else if (def && t === def.id) out.push(m);
        else if (!def && t === '@basic') out.push(m);
        else if ((t === '@melee' && type === 'melee') || (t === '@projectile' && type === 'projectile')) out.push(m);
        else if (def && t.startsWith('@type:') && t.slice(6) === def.type) out.push(m);
        else if (def && t.startsWith('@element:') && G.effectData && G.effectData.abilityElements[def.id] === t.slice(9)) out.push(m);
      }
      return out;
    }

    // ---------- Speichern ----------

    serialize() {
      return JSON.parse(JSON.stringify({ byClass: this.byClass }));
    }

    deserialize(d) {
      this.byClass = {};
      const src = d && d.byClass && typeof d.byClass === 'object' ? d.byClass : {};
      for (const classId of Object.keys(src)) {
        if (!G.classes || !G.classes[classId]) continue;
        const s = this._state(classId);
        const old = src[classId];
        if (Number.isInteger(old.active) && old.active >= 0 && old.active < s.pages.length) s.active = old.active;
        (Array.isArray(old.pages) ? old.pages : []).forEach((p, i) => {
          if (i >= s.pages.length || !p) return;
          if (typeof p.name === 'string' && p.name.trim()) s.pages[i].name = p.name.slice(0, 24);
          const pts = p.points && typeof p.points === 'object' ? p.points : {};
          for (const id of Object.keys(pts)) {
            const e = this.data.byId[id];
            const n = pts[id];
            if (e && e.classId === classId && Number.isInteger(n) && n > 0) s.pages[i].points[id] = n;
          }
        });
      }
      this._touch();
      // Gültigkeit (Punkte vs. Stufe) prüft main.js nach dem Laden mit validate(), wenn die Klasse feststeht
    }
  }

  G.TalentSystem = TalentSystem;
})();
