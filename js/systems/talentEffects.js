// Kampfwirkung der Talente: Auslöser (Treffer, Krit, Kill, Normalangriff, erlittener Treffer) → Wirkung
// (Zustand, Nova, Geschoss, Abklingzeiten verkürzen, Treffer abwehren), Stapel am Spieler und
// bedingter Schaden. Alles kommt aus den Daten (js/data/talents.js), keine Sonderlogik pro Talent.
// Nur Treffer des Spielers zählen (nicht noProc: keine Verbündeten, keine Folgeeffekte → keine Ketten).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class TalentEffectSystem {
    constructor({ talents, player, combat, abilities }) {
      this.talents = talents;
      this.player = player;
      this.combat = combat;
      this.abilities = abilities;
      this.onText = null; // (text) => void, kurzer Hinweis am Spieler (z. B. "Pariert!")
      this._version = -1;
      this._cls = null;
      this._page = null;
      this.buckets = { hit: [], crit: [], kill: [], basicAttack: [], damaged: [] };
      this.stacks = [];
      this.damageMods = [];
      this.abilityDamage = 0;
      // Folgeschaden aus Talenten löst nichts weiter aus (noProc) – wiederverwendetes Optionsobjekt
      this._procOpts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, noProc: true, source: 'talent', knockback: 0, element: null };
    }

    // Listen neu aufbauen, wenn sich Verteilung, Seite oder Klasse geändert haben
    _sync() {
      const t = this.talents;
      const page = t.page();
      if (this._version === t.version && this._cls === t.classId() && this._page === page) return;
      this._version = t.version;
      this._cls = t.classId();
      this._page = page;
      const agg = t.aggregate();
      for (const k of Object.keys(this.buckets)) this.buckets[k].length = 0;
      for (const { talentId, def } of agg.effects) {
        const list = this.buckets[def.on];
        if (!list) continue;
        const actions = Array.isArray(def.do) ? def.do : [def.do];
        list.push({
          talentId, def, actions, counter: 0, cooldownLeft: 0, capUsed: 0, capTimer: 0,
          blocks: actions.some((a) => a.type === 'block'),
          scratch: actions.map((a) => (a.type === 'status' ? JSON.parse(JSON.stringify(a.effects)) : null)),
        });
      }
      this.stacks = agg.stacks.map(({ talentId, def }) => ({ talentId, def, count: 0, timer: 0 }));
      this.damageMods = agg.damageMods;
      this.abilityDamage = agg.stats.abilityDamage || 0;
    }

    update(dt) {
      this._sync();
      for (const k in this.buckets) {
        const list = this.buckets[k];
        for (let i = 0; i < list.length; i++) {
          const fx = list[i];
          if (fx.cooldownLeft > 0) fx.cooldownLeft = Math.max(0, fx.cooldownLeft - dt);
          if (fx.def.capPerSecond) {
            fx.capTimer += dt;
            if (fx.capTimer >= 1) {
              fx.capTimer = 0;
              fx.capUsed = 0;
            }
          }
        }
      }
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.count > 0) {
          s.timer -= dt;
          if (s.timer <= 0) s.count = 0;
        }
      }
    }

    // Nach Tod, Weltwechsel, Laden: Zähler, Stapel und Abklingzeiten zurücksetzen
    clear() {
      for (const k in this.buckets) for (const fx of this.buckets[k]) { fx.counter = 0; fx.cooldownLeft = 0; fx.capUsed = 0; }
      for (const s of this.stacks) { s.count = 0; s.timer = 0; }
    }

    // ---------- Schaden ----------

    // Faktor auf den Schaden eines Spielertreffers (vom CombatSystem vor dem Krit-Wurf gefragt)
    damageFactor(target, opts) {
      this._sync();
      let m = 1;
      if (opts.source === 'ability' && this.abilityDamage) m *= 1 + this.abilityDamage;
      const mods = this.damageMods;
      for (let i = 0; i < mods.length; i++) {
        const c = mods[i].if;
        if (c.source && c.source !== opts.source) continue;
        if (c.categories && !(target.def && c.categories.includes(target.def.category))) continue;
        m *= mods[i].mult;
      }
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.count > 0 && s.def.perStack.damage) m *= 1 + s.def.perStack.damage * s.count;
      }
      return m;
    }

    // Aktuelle Stapel (für die Anzeige im HUD), z. B. Schwungmasse 3/5
    stackInfo() {
      return this.stacks;
    }

    // ---------- Auslöser ----------

    onHit(target, amount, crit, killed, opts) {
      this._sync();
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.def.on !== 'hit') continue;
        s.count = Math.min(s.def.max, s.count + 1);
        s.timer = s.def.decay;
      }
      this._fire(this.buckets.hit, target);
      if (crit) this._fire(this.buckets.crit, target);
      if (killed) this._fire(this.buckets.kill, target);
    }

    onBasicAttack() {
      this._sync();
      this._fire(this.buckets.basicAttack, null);
    }

    // Vor dem Schaden am Spieler: true = Treffer abgewehrt
    beforeDamaged(amount) {
      this._sync();
      const list = this.buckets.damaged;
      let blocked = false;
      for (let i = 0; i < list.length; i++) {
        if (this._ready(list[i])) {
          this._run(list[i], null);
          if (list[i].blocks) blocked = true;
        }
      }
      return blocked;
    }

    _ready(fx) {
      const d = fx.def;
      if (fx.cooldownLeft > 0) return false;
      if (d.capPerSecond && fx.capUsed >= d.capPerSecond) return false;
      if (d.every) {
        fx.counter++;
        if (fx.counter < d.every) return false;
        fx.counter = 0;
      }
      return true;
    }

    _fire(list, target) {
      for (let i = 0; i < list.length; i++) {
        const fx = list[i];
        if (this._ready(fx)) this._run(fx, target);
      }
    }

    _run(fx, target) {
      if (fx.def.cooldown) fx.cooldownLeft = fx.def.cooldown;
      if (fx.def.capPerSecond) fx.capUsed++;
      for (let k = 0; k < fx.actions.length; k++) this._action(fx.actions[k], fx.scratch[k], target);
    }

    _action(a, scratch, target) {
      const p = this.player;
      const c = this.combat;
      switch (a.type) {
        case 'status': {
          if (!target || !target.applyStatus || !target.isAlive()) return;
          // dps wächst optional mit dem Spielerschaden (Werte aus den Daten, scratch = wiederverwendete Kopie)
          const m = a.scale ? p.getDamageMultiplier() : 1;
          for (const k of Object.keys(a.effects)) if (a.effects[k].dps) scratch[k].dps = a.effects[k].dps * m;
          target.applyStatus(scratch);
          break;
        }
        case 'nova': {
          const o = this._procOpts;
          o.critChance = p.getCritChance();
          o.critMultiplier = p.getCritMultiplier();
          o.knockback = a.knockback || 0;
          o.effects = a.effects || null;
          c.hitArea(p.x, p.y, a.radius, a.damage * p.getDamageMultiplier(), o);
          c.spawnEffect('explosion', p.x, p.y, a.radius, 0.35, a.color || '#ffffff');
          break;
        }
        case 'projectile': {
          const o = this._procOpts;
          o.critChance = p.getCritChance();
          o.critMultiplier = p.getCritMultiplier();
          o.knockback = 0;
          o.effects = a.effects || null;
          const basic = p.getBasicAttack();
          const damage = (a.ofBasic ? basic.damage * a.ofBasic : a.damage || 0) * p.getDamageMultiplier();
          c.fireProjectiles(a.spec, p, p.aimAngle, a.count || 1, a.spread || 0, damage, 'talent', o);
          break;
        }
        case 'reduceCooldowns':
          if (this.abilities) this.abilities.reduceCooldowns(a.seconds);
          break;
        case 'block':
          if (this.onText && a.text) this.onText(a.text);
          break;
      }
    }
  }

  G.TalentEffectSystem = TalentEffectSystem;
})();
