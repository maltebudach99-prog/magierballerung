// Kampfwirkung der Talente – alles aus den Daten (js/data/talents.js), keine Sonderlogik pro Talent.
//
// effects: [{ on, if?, every?, cooldown?, capPerSecond?, oncePerWave?, threshold?, perTarget?, do }]
//   on: hit | crit | kill | basicAttack | cast | damaged (vor dem Schaden, kann abwehren) | hurt (nach dem Schaden)
//       | lethal (tödlicher Treffer, kann retten) | hpBelow (threshold) | enemyDeath | allyHit | allyKill
//       | statusApplied (perTarget: { status, count, window }) | interval (every = Sekunden) | waveStart | waveEnd
//       | servantRaised | allyExpired
// if (Bedingungen, alle müssen passen): chance, source, ability, abilityType, element, splash, allyKind,
//   categories, notCategories, targetStatus, targetStacks { status, min }, targetHpBelow, targetHpAbove,
//   nearPlayer (Abstand Ziel–Spieler), beastFocus, hpBelow, hpAbove, manaAbove, manaBelow, standing, moving,
//   buff (Fähigkeits-/Stärkungs-id aktiv), toggle, enemiesNear { radius, min, status }, stackMin { id, min }
// do: status | nova | explode | projectile | zone | trail | trap | statusAll | spreadStatus | clearStatus | mark
//     | heal | mana | shield (stack: aufladend) | buff | removeBuff | extendBuff | reduceCooldowns | empower
//     | recast | conjure | meter | damage (ein Ziel) | block | revive | undying | invisible | invulnerable | text
//     | allyBuff (einzelner Verbündeter: power, lifeMult, hpMult, scale, tag) | raiseFrom (look: 'shadow' | 'wild')
//     | souls | beastCommand | beastRecall
// allyDamageMods [{ if, mult }]: Schaden von Verbündeten (if.allyKind, Zielbedingungen)
// every + offset: „jeder N-te“ mit Versatz (mehrere Effekte wechseln sich ab); if zusätzlich: hurtWithin, killWithin
// Dazu: stacks (Stapel am Spieler), meters (Ladeanzeigen), auras (Dauer-Flächen), conditional (laufende Werte),
//       damageMods / critMods (bedingter Schaden/Krit). Nur Treffer des Spielers lösen Treffer-Auslöser aus;
//       Folgeschaden der Talente ist noProc (keine Ketten über Treffer), Ketten über Gegnertode sind pro Tick begrenzt.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const TRIGGERS = ['hit', 'crit', 'kill', 'basicAttack', 'cast', 'damaged', 'hurt', 'lethal', 'hpBelow', 'enemyDeath',
    'allyHit', 'allyKill', 'statusApplied', 'interval', 'waveStart', 'waveEnd', 'servantRaised', 'allyExpired'];
  const PROC_BUDGET = 30;   // höchstens so viele Folgewirkungen (Explosionen, Übertragungen) pro Tick
  const SCAN_EVERY = 0.25;  // laufende Werte/Bedingungen alle 0,25 s neu berechnen

  function listHas(v, x) {
    return Array.isArray(v) ? v.includes(x) : v === x;
  }

  class TalentEffectSystem {
    constructor({ talents, player, combat, abilities, enemySystem, summons }) {
      this.talents = talents;
      this.player = player;
      this.combat = combat;
      this.abilities = abilities;
      this.enemySystem = enemySystem || null;
      this.summons = summons || null;
      this.onText = null;   // (text) => void, kurzer Hinweis am Spieler (z. B. "Pariert!")
      this._version = -1;
      this._cls = null;
      this._page = null;
      this.buckets = {};
      for (const t of TRIGGERS) this.buckets[t] = [];
      this.stacks = [];
      this.meters = [];
      this.auras = [];
      this.conditional = [];
      this.damageMods = [];
      this.allyDamageMods = [];
      this.critMods = [];
      this.abilityDamage = 0;
      this.buffs = [];       // laufende Stärkungen aus Talenten { id, stats, time, stacks }
      this.dynamic = {};     // laufende Werte → talents.stat()
      this.time = 0;
      this.lastHurtTime = -1e9; // für Bedingungen „in den letzten X s getroffen worden / getötet“
      this.lastKillTime = -1e9;
      this.standTime = 0;
      this.moveTime = 0;
      this._scanTimer = 0;
      this._dirty = true;
      this._budget = PROC_BUDGET;
      this._lastX = player.x;
      this._lastY = player.y;
      this._inStatus = false;
      this._ctxs = [this._newCtx(), this._newCtx(), this._newCtx(), this._newCtx()];
      this._ctxDepth = 0;
      this._point = { x: 0, y: 0, radius: 0 };
      this._aim = { x: 0, y: 0 };
      this._zoneCache = new WeakMap(); // Zonen-Vorlage → fertige Werte für das AbilitySystem
      this.traps = new G.Pool(() => ({ x: 0, y: 0, radius: 0, damage: 0, effects: null, arm: 0, life: 0, color: '', kind: '', age: 0 }), 4, 24);
      // Folgeschaden der Talente löst nichts weiter aus (noProc) – wiederverwendetes Optionsobjekt
      this._procOpts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, noProc: true, source: 'talent', knockback: 0, element: null, splash: false };
      talents.setDynamic(this.dynamic);
    }

    _newCtx() {
      return { target: null, opts: null, amount: 0, crit: false, killed: false, cast: null, attacker: null, enemy: null, ally: null, value: 0, x: 0, y: 0 };
    }

    // Kontextobjekt je Verschachtelungstiefe (Wirkungen können weitere Auslöser starten)
    _ctx() {
      const c = this._ctxs[Math.min(this._ctxDepth, this._ctxs.length - 1)];
      c.target = c.opts = c.cast = c.attacker = c.enemy = c.ally = null;
      c.amount = c.value = c.x = c.y = 0;
      c.crit = c.killed = false;
      return c;
    }

    // ---------- Aufbau aus der Verteilung ----------

    _sync() {
      const t = this.talents;
      const page = t.page();
      if (this._version === t.version && this._cls === t.classId() && this._page === page) return;
      this._version = t.version;
      this._cls = t.classId();
      this._page = page;
      const agg = t.aggregate();
      for (const k of TRIGGERS) this.buckets[k].length = 0;
      for (const { talentId, def } of agg.effects) {
        const list = this.buckets[def.on];
        if (!list) continue;
        const actions = Array.isArray(def.do) ? def.do : [def.do];
        list.push({
          talentId, def, actions, counter: def.offset || 0, cooldownLeft: 0, capUsed: 0, capTimer: 0,
          intervalTimer: def.on === 'interval' ? def.every || 1 : 0, usedWave: false, armed: true,
          blocks: actions.some((a) => a.type === 'block'),
          saves: actions.some((a) => a.type === 'revive' || a.type === 'undying'),
        });
      }
      this.stacks = agg.stacks.map(({ talentId, def }) => ({ talentId, id: def.id || talentId, def, count: 0, timer: 0 }));
      this.meters = agg.meters.map(({ talentId, def }) => ({ talentId, id: def.id || talentId, def, value: 0, idle: 0 }));
      this.auras = agg.auras.map(({ talentId, def }) => ({ talentId, def, timer: def.interval || 1 }));
      this.conditional = agg.conditional;
      this.damageMods = agg.damageMods;
      this.allyDamageMods = agg.allyDamageMods;
      this.critMods = agg.critMods;
      this.abilityDamage = agg.stats.abilityDamage || 0;
      this.buffs.length = 0;
      this._dirty = true;
    }

    // ---------- Laufender Betrieb ----------

    update(dt) {
      this._sync();
      const p = this.player;
      this.time += dt;
      this._budget = PROC_BUDGET;
      // Stillstand / Bewegung (für Bedingungen und Stapel)
      const moved = Math.hypot(p.x - this._lastX, p.y - this._lastY);
      this._lastX = p.x;
      this._lastY = p.y;
      if (moved > 0.5) {
        this.moveTime += dt;
        if (this.standTime > 0) {
          this.standTime = 0;
          this._dirty = true;
        }
      } else {
        this.standTime += dt;
        if (this.moveTime > 0) {
          this.moveTime = 0;
          this._resetStacks('standing');
          this._dirty = true;
        }
      }
      // Abklingzeiten, Obergrenzen, Takt-Auslöser
      for (const k of TRIGGERS) {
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
          if (k === 'hpBelow' && !fx.armed && p.maxHp > 0 && p.hp / p.maxHp > fx.def.threshold) fx.armed = true;
        }
      }
      const intervals = this.buckets.interval;
      for (let i = 0; i < intervals.length; i++) {
        const fx = intervals[i];
        fx.intervalTimer -= dt;
        if (fx.intervalTimer <= 0) {
          fx.intervalTimer += fx.def.every || 1;
          const c = this._ctx();
          if (this._cond(fx.def.if, c) && this._ready(fx, c)) this._run(fx, c);
        }
      }
      // Stapel verfallen
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.count > 0 && s.def.decay) {
          s.timer -= dt;
          if (s.timer <= 0) {
            s.count = 0;
            this._dirty = true;
          }
        }
        // Stapel durch Bewegung (pro Sekunde in Bewegung)
        if (listHas(s.def.on, 'moving') && this.moveTime > 0) {
          s.timer += dt;
          if (s.timer >= 1 && s.count < s.def.max) {
            s.timer -= 1;
            s.count++;
            this._dirty = true;
          }
        }
      }
      // Ladeanzeigen: Bewegung lädt, Zeitablauf löst aus
      for (let i = 0; i < this.meters.length; i++) {
        const m = this.meters[i];
        const g = m.def.gain;
        if (g && listHas(g.on, 'move') && moved > 0.5) this._gainMeter(m, (moved / 100) * (g.amount || 1), null);
        if (m.value > 0) {
          m.idle += dt;
          if (m.def.timeout && m.idle >= m.def.timeout) {
            const c = this._ctx();
            c.value = m.value;
            m.value = 0;
            m.idle = 0;
            this._runActions(m.def.onTimeout, c, m.def);
          } else if (m.def.decay) {
            m.value = Math.max(0, m.value - m.def.decay * dt);
          }
        }
      }
      // Stärkungen laufen ab
      for (let i = this.buffs.length - 1; i >= 0; i--) {
        this.buffs[i].time -= dt;
        if (this.buffs[i].time <= 0) {
          this.buffs.splice(i, 1);
          this._dirty = true;
        }
      }
      this._updateAuras(dt);
      this._updateTraps(dt);
      this._scanTimer -= dt;
      if (this._scanTimer <= 0 || this._dirty) {
        this._scanTimer = SCAN_EVERY;
        this._recomputeDynamic();
      }
    }

    // Nach Tod, Weltwechsel, Laden: Zähler, Stapel, Ladungen, Stärkungen, Fallen zurücksetzen
    clear() {
      for (const k of TRIGGERS) for (const fx of this.buckets[k]) { fx.counter = fx.def.offset || 0; fx.cooldownLeft = 0; fx.capUsed = 0; fx.usedWave = false; fx.armed = true; }
      for (const s of this.stacks) { s.count = 0; s.timer = 0; }
      for (const m of this.meters) { m.value = 0; m.idle = 0; }
      this.buffs.length = 0;
      this.traps.releaseAll();
      this.standTime = this.moveTime = 0;
      this._dirty = true;
      this._recomputeDynamic();
    }

    // Laufende Werte: bedingte Talente + Stärkungen + Stapel (außer Schaden, der zählt direkt pro Treffer)
    _recomputeDynamic() {
      this._dirty = false;
      const d = this.dynamic;
      for (const k in d) d[k] = 0;
      const c = this._ctx();
      for (let i = 0; i < this.conditional.length; i++) {
        const { def, n } = this.conditional[i];
        if (!this._cond(def.if, c)) continue;
        let f = n || 1;
        if (def.scale) f *= this._measure(def.scale);
        for (const k in def.stats) d[k] = (d[k] || 0) + def.stats[k] * f;
      }
      for (let i = 0; i < this.buffs.length; i++) {
        const b = this.buffs[i];
        for (const k in b.stats) d[k] = (d[k] || 0) + b.stats[k] * b.stacks;
      }
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.count <= 0) continue;
        for (const k in s.def.perStack) if (k !== 'damage') d[k] = (d[k] || 0) + s.def.perStack[k] * s.count;
      }
    }

    // Maß für „pro …“-Werte: fehlendes Leben, Manafüllung, Anzahl Gegner mit Zustand, Stapel
    _measure(s) {
      const p = this.player;
      let v = 0;
      switch (s.by) {
        case 'missingHp': v = p.maxHp > 0 ? 1 - p.hp / p.maxHp : 0; break;
        case 'manaFill': v = p.maxMana > 0 ? p.mana / p.maxMana : 0; break;
        case 'armor': v = p.getArmor(); break;
        case 'freeServantSlots': {
          // freie Plätze bis zum Diener-Maximum von „Schattenruf“
          const st = this.abilities && this.abilities.skillTree;
          const max = st && st.data.byId.shadowCall && st.classId === 'necromancer' ? Math.floor(st.getAbilityStats('shadowCall').maxMinions) : 0;
          v = Math.max(0, max - (this.summons ? this.summons.count('servant') : 0));
          break;
        }
        case 'enemiesWith': v = this._countNear(s.radius || 700, s.status || null); break;
        case 'enemiesNear': v = this._countNear(s.radius || 200, null); break;
        case 'stack': { const st = this.stacks.find((x) => x.id === s.id); v = st ? st.count : 0; break; }
        default: v = 0;
      }
      const f = v / (s.per || 1);
      return s.max !== undefined ? Math.min(s.max, f) : f;
    }

    _countNear(radius, status) {
      const es = this.enemySystem ? this.enemySystem.enemies : null;
      if (!es) return 0;
      const p = this.player;
      const r2 = radius * radius;
      let n = 0;
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        if (!e.alive) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        if (dx * dx + dy * dy > r2) continue;
        if (status && !e.hasStatus(status)) continue;
        n++;
      }
      return n;
    }

    // ---------- Bedingungen ----------

    _cond(c, ctx) {
      if (!c) return true;
      const p = this.player;
      const o = ctx.opts;
      const t = ctx.target || ctx.enemy;
      if (c.source && !(o && listHas(c.source, o.source))) return false;
      if (c.allyKind && !(o && listHas(c.allyKind, o.allyKind))) return false;
      if (c.ability) {
        const id = ctx.cast ? ctx.cast.def.id : o && o.abilityId;
        if (!listHas(c.ability, id)) return false;
      }
      if (c.abilityType && !(ctx.cast && listHas(c.abilityType, ctx.cast.def.type))) return false;
      if (c.element) {
        const el = ctx.cast ? ctx.cast.stats.element : o && o.element;
        if (!listHas(c.element, el)) return false;
      }
      if (c.splash !== undefined && !!(o && o.splash) !== c.splash) return false;
      if (c.categories && !(t && t.def && listHas(c.categories, t.def.category))) return false;
      if (c.notCategories && t && t.def && listHas(c.notCategories, t.def.category)) return false;
      if (c.targetStatus) {
        if (!t || !t.hasStatus) return false;
        const list = Array.isArray(c.targetStatus) ? c.targetStatus : [c.targetStatus];
        let any = false;
        for (let i = 0; i < list.length && !any; i++) any = t.hasStatus(list[i]);
        if (!any) return false;
      }
      if (c.targetStacks && !(t && t[c.targetStacks.status + 'Time'] > 0 && t[c.targetStacks.status + 'Stacks'] >= c.targetStacks.min)) return false;
      if (c.targetHpBelow !== undefined && !(t && t.maxHp > 0 && t.hp / t.maxHp <= c.targetHpBelow)) return false;
      if (c.targetHpAbove !== undefined && !(t && t.maxHp > 0 && t.hp / t.maxHp >= c.targetHpAbove)) return false;
      if (c.killedBySplash && !(t && t.lastHitSplash)) return false;
      if (c.nearPlayer !== undefined && !(t && Math.hypot(t.x - p.x, t.y - p.y) <= c.nearPlayer)) return false;
      if (c.beastFocus && !this._isBeastTarget(t)) return false;
      if (c.beastNear !== undefined && !this._beastNear(c.beastNear)) return false;
      if (c.allyCategory && !(ctx.ally && listHas(c.allyCategory, ctx.ally.category))) return false;
      if (c.hpBelow !== undefined && !(p.maxHp > 0 && p.hp / p.maxHp <= c.hpBelow)) return false;
      if (c.hpAbove !== undefined && !(p.maxHp > 0 && p.hp / p.maxHp >= c.hpAbove)) return false;
      if (c.manaAbove !== undefined && !(p.maxMana > 0 && p.mana / p.maxMana >= c.manaAbove)) return false;
      if (c.manaBelow !== undefined && !(p.maxMana > 0 && p.mana / p.maxMana <= c.manaBelow)) return false;
      if (c.hurtWithin !== undefined && !(this.time - this.lastHurtTime <= c.hurtWithin)) return false;
      if (c.killWithin !== undefined && !(this.time - this.lastKillTime <= c.killWithin)) return false;
      if (c.standing !== undefined && this.standTime < c.standing) return false;
      if (c.moving !== undefined && this.moveTime < c.moving) return false;
      if (c.buff && !this.hasBuff(c.buff)) return false;
      if (c.toggle && !(this.abilities && this.abilities.isToggled(c.toggle))) return false;
      if (c.enemiesNear && this._countNear(c.enemiesNear.radius, c.enemiesNear.status || null) < (c.enemiesNear.min || 1)) return false;
      if (c.stackMin) {
        const st = this.stacks.find((x) => x.id === c.stackMin.id);
        if (!st || st.count < c.stackMin.min) return false;
      }
      if (c.chance !== undefined && Math.random() >= c.chance) return false;
      return true;
    }

    // Ist t das Befehls- oder letzte Angriffsziel einer Bestie?
    _isBeastTarget(t) {
      if (!t || !this.summons) return false;
      const list = this.summons.active;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.kind === 'beast' && (s.focus === t || s.lastTarget === t)) return true;
      }
      return false;
    }

    _beastNear(radius) {
      if (!this.summons) return false;
      const p = this.player;
      const list = this.summons.active;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.kind === 'beast' && (s.x - p.x) * (s.x - p.x) + (s.y - p.y) * (s.y - p.y) <= radius * radius) return true;
      }
      return false;
    }

    // Fähigkeits-Stärkung (AbilitySystem) oder Talent-Stärkung aktiv?
    hasBuff(id) {
      if (this.abilities && this.abilities.buffs.some((b) => b.id === id)) return true;
      return this.buffs.some((b) => b.id === id);
    }

    // ---------- Schaden ----------

    // Faktor auf den Schaden eines Spielertreffers (CombatSystem, vor dem Krit-Wurf)
    damageFactor(target, opts) {
      this._sync();
      let m = 1;
      if (opts.source === 'ability' && this.abilityDamage) m *= 1 + this.abilityDamage;
      const el = opts.element;
      if (el) {
        const ed = this.talents.stat(el + 'Damage');
        if (ed) m *= 1 + ed;
      }
      if (opts.splash) {
        const xd = this.talents.stat('explosionDamage');
        if (xd) m *= 1 + xd;
      }
      const mods = this.damageMods;
      if (mods.length) {
        const c = this._ctx();
        c.target = target;
        c.opts = opts;
        for (let i = 0; i < mods.length; i++) if (this._cond(mods[i].if, c)) m *= mods[i].mult;
      }
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.count > 0 && s.def.perStack.damage) m *= 1 + s.def.perStack.damage * s.count;
      }
      return m;
    }

    // Faktor auf den Schaden eines Verbündeten (z. B. „Bestie +25 % gegen markierte Beute“, „Blutspur“)
    allyDamageFactor(target, opts) {
      this._sync();
      const mods = this.allyDamageMods;
      if (!mods.length) return 1;
      const c = this._ctx();
      c.target = target;
      c.opts = opts;
      let m = 1;
      for (let i = 0; i < mods.length; i++) if (this._cond(mods[i].if, c)) m *= mods[i].mult;
      return m;
    }

    // Zusätzliche Krit-Chance für diesen Treffer (z. B. „+3 % gegen Brennende“)
    critBonus(target, opts) {
      this._sync();
      const mods = this.critMods;
      if (!mods.length) return 0;
      const c = this._ctx();
      c.target = target;
      c.opts = opts;
      let b = 0;
      for (let i = 0; i < mods.length; i++) if (this._cond(mods[i].if, c)) b += mods[i].add;
      return b;
    }

    // ---------- Auslöser ----------

    onHit(target, amount, crit, killed, opts) {
      this._sync();
      const c = this._ctx();
      c.target = target;
      c.amount = amount;
      c.crit = crit;
      c.killed = killed;
      c.opts = opts;
      this._stackEvent('hit', c);
      if (crit) this._stackEvent('crit', c);
      else this._resetStacks('nonCrit');
      if (killed) {
        this.lastKillTime = this.time;
        if (this.conditional.length) this._dirty = true;
        this._stackEvent('kill', c);
      }
      this._meterEvent('hit', c, amount);
      if (killed) this._meterEvent('kill', c, 1);
      this._fire(this.buckets.hit, c);
      if (crit) this._fire(this.buckets.crit, c);
      if (killed) this._fire(this.buckets.kill, c);
    }

    onAllyHit(target, amount, crit, killed, opts) {
      this._sync();
      const c = this._ctx();
      c.target = target;
      c.amount = amount;
      c.crit = crit;
      c.killed = killed;
      c.opts = opts;
      this._stackEvent('allyHit', c);
      if (killed) this._stackEvent('allyKill', c);
      this._meterEvent('allyHit', c, amount);
      if (killed) this._meterEvent('allyKill', c, 1);
      this._fire(this.buckets.allyHit, c);
      if (killed) this._fire(this.buckets.allyKill, c);
    }

    onBasicAttack() {
      this._sync();
      const c = this._ctx();
      this._stackEvent('basicAttack', c);
      this._meterEvent('basicAttack', c, 1);
      this._fire(this.buckets.basicAttack, c);
    }

    onCast(castCtx) {
      this._sync();
      const c = this._ctx();
      c.cast = castCtx;
      this._stackEvent('cast', c);
      this._meterEvent('cast', c, 1);
      this._fire(this.buckets.cast, c);
    }

    // Vor dem Schaden am Spieler: true = Treffer abgewehrt
    beforeDamaged(amount) {
      this._sync();
      const list = this.buckets.damaged;
      if (!list.length) return false;
      const c = this._ctx();
      c.amount = amount;
      let blocked = false;
      for (let i = 0; i < list.length; i++) {
        const fx = list[i];
        if (this._cond(fx.def.if, c) && this._ready(fx, c)) {
          this._run(fx, c);
          if (fx.blocks) blocked = true;
        }
      }
      return blocked;
    }

    // Nach dem Schaden am Spieler (attacker = Nahkampf-Gegner oder null)
    onHurt(dealt, attacker) {
      this._sync();
      const p = this.player;
      const c = this._ctx();
      c.amount = dealt;
      c.attacker = attacker;
      c.target = attacker;
      this.lastHurtTime = this.time;
      this._resetStacks('hurt');
      // Stapel, die bei einem Treffer einzeln verbraucht werden (z. B. „Seelenkrone“: eine Seele explodiert)
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.count > 0 && s.def.consumeOn === 'hurt') {
          s.count--;
          this._dirty = true;
          if (s.def.onConsume) this._runActions(s.def.onConsume, c, s.def);
        }
      }
      this._meterEvent('hurt', c, dealt);
      this._fire(this.buckets.hurt, c);
      // Lebensschwelle (einmal, bis das Leben wieder darüber liegt)
      const low = this.buckets.hpBelow;
      for (let i = 0; i < low.length; i++) {
        const fx = low[i];
        if (fx.armed && p.hp > 0 && p.maxHp > 0 && p.hp / p.maxHp <= fx.def.threshold && this._cond(fx.def.if, c) && this._ready(fx, c)) {
          fx.armed = false;
          this._run(fx, c);
        }
      }
      if (this.conditional.length) this._dirty = true; // z. B. „+x % Schaden je fehlende 10 % Leben“
    }

    // Tödlicher Treffer: true = gerettet (Wiederbelebung/Unbeugsam)
    onLethal() {
      this._sync();
      const list = this.buckets.lethal;
      const c = this._ctx();
      for (let i = 0; i < list.length; i++) {
        const fx = list[i];
        if (fx.saves && this._cond(fx.def.if, c) && this._ready(fx, c)) {
          this._run(fx, c);
          if (this.player.hp > 0) return true;
        }
      }
      return false;
    }

    // Gegner gestorben (alle Ursachen: Treffer, Schaden über Zeit, Verbündete, Explosionen)
    onEnemyDeath(e) {
      this._sync();
      const list = this.buckets.enemyDeath;
      if (!list.length) return;
      const c = this._ctx();
      c.enemy = e;
      c.target = e;
      c.x = e.x;
      c.y = e.y;
      this._fire(list, c);
    }

    // Ein Zustand wurde durch den Spieler/Verbündete angewendet (Zähler pro Ziel, z. B. „3× verlangsamt in 4 s“)
    onStatusApplied(target, effects, opts) {
      const list = this.buckets.statusApplied;
      if (!list.length || this._inStatus) return;
      this._sync();
      this._inStatus = true;
      const c = this._ctx();
      c.target = target;
      c.opts = opts;
      for (let i = 0; i < list.length; i++) {
        const fx = list[i];
        const pt = fx.def.perTarget;
        if (pt) {
          if (!effects[pt.status]) continue;
          if (!target.talentCounters) target.talentCounters = {};
          let k = target.talentCounters[fx.talentId];
          if (!k) k = target.talentCounters[fx.talentId] = { n: 0, until: 0 };
          if (this.time > k.until) k.n = 0;
          k.n++;
          k.until = this.time + pt.window;
          if (k.n < pt.count) continue;
          k.n = 0;
        }
        if (this._cond(fx.def.if, c) && this._ready(fx, c)) this._run(fx, c);
      }
      this._inStatus = false;
    }

    onWaveStart() {
      this._sync();
      for (const k of TRIGGERS) for (const fx of this.buckets[k]) fx.usedWave = false;
      this._resetStacks('waveStart');
      this._fire(this.buckets.waveStart, this._ctx());
    }

    onWaveEnd() {
      this._sync();
      this._resetStacks('waveEnd');
      this._fire(this.buckets.waveEnd, this._ctx());
    }

    // Geschoss trifft zum ersten Mal (abilityMods: onImpact) – Splitter, Bodenfeld, Explosion
    onImpact(imp) {
      this._sync();
      const s = imp.spec;
      const c = this._ctx();
      c.target = imp.target;
      c.amount = imp.damage;
      c.x = imp.x;
      c.y = imp.y;
      if (s.type === 'projectiles') {
        const origin = this._point;
        origin.x = imp.x;
        origin.y = imp.y;
        origin.radius = (imp.target ? imp.target.radius : 0) + 4; // außerhalb des getroffenen Ziels starten
        const base = Math.atan2(imp.dirY, imp.dirX);
        const n = s.count || 3;
        const spread = s.spread === undefined ? 360 : s.spread;
        // Rundum: gleichmäßig verteilt (letzter Splitter nicht doppelt auf dem ersten)
        this.combat.fireProjectiles(s.spec, origin, base, n, spread >= 360 ? 360 - 360 / n : spread, imp.damage * (s.damage || 0.5), 'talent', this._opts(s, false));
      } else {
        this._runActions(s, c, null);
      }
    }

    // Ereignisse anderer Systeme (z. B. SummonSystem: servantRaised, allyExpired)
    event(name, obj) {
      this._sync();
      const list = this.buckets[name];
      if (!list || !list.length) return;
      const c = this._ctx();
      c.ally = obj;
      c.x = obj ? obj.x : 0;
      c.y = obj ? obj.y : 0;
      this._fire(list, c);
    }

    // ---------- Stapel und Ladeanzeigen ----------

    _stackEvent(on, c) {
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        const d = s.def;
        if (!listHas(d.on, on) || !this._cond(d.if, c)) continue;
        if (s.count < d.max) {
          s.count++;
          this._dirty = true;
        }
        s.timer = d.decay || 0;
        if (s.count >= d.max && d.onMax) {
          this._runActions(d.onMax, c, d);
          if (d.consumeOnMax) {
            s.count = 0;
            this._dirty = true;
          }
        }
      }
    }

    _resetStacks(reason) {
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (s.count > 0 && listHas(s.def.resetOn, reason)) {
          s.count = 0;
          this._dirty = true;
        }
      }
    }

    _meterEvent(on, c, amount) {
      for (let i = 0; i < this.meters.length; i++) {
        const m = this.meters[i];
        const g = m.def.gain;
        if (!g || !listHas(g.on, on) || !this._cond(g.if, c)) continue;
        this._gainMeter(m, g.ofDamage ? amount * g.ofDamage : g.amount || 1, c);
      }
    }

    _gainMeter(m, amount, c) {
      m.value = Math.min(m.def.max, m.value + amount);
      m.idle = 0;
      if (m.value >= m.def.max && m.def.onFull) {
        const ctx = c || this._ctx();
        ctx.value = m.value;
        if (m.def.consume !== false) m.value = 0;
        this._runActions(m.def.onFull, ctx, m.def);
      }
    }

    // Für das HUD: aktive Stapel und Ladeanzeigen
    hudItems() {
      return { stacks: this.stacks, meters: this.meters };
    }

    // ---------- Ausführen ----------

    _ready(fx, c) {
      const d = fx.def;
      if (fx.cooldownLeft > 0) return false;
      if (d.oncePerWave && fx.usedWave) return false;
      if (d.capPerSecond && fx.capUsed >= d.capPerSecond) return false;
      if (d.every && d.on !== 'interval') {
        fx.counter++;
        if (fx.counter < d.every) return false;
        fx.counter = 0;
      }
      return true;
    }

    _fire(list, c) {
      for (let i = 0; i < list.length; i++) {
        const fx = list[i];
        if (this._cond(fx.def.if, c) && this._ready(fx, c)) this._run(fx, c);
      }
    }

    _run(fx, c) {
      if (fx.def.cooldown) fx.cooldownLeft = fx.def.cooldown;
      if (fx.def.capPerSecond) fx.capUsed++;
      if (fx.def.oncePerWave) fx.usedWave = true;
      this._runActions(fx.actions, c, fx.def);
    }

    _runActions(actions, c, owner) {
      if (!actions) return;
      this._ctxDepth++;
      try {
        if (Array.isArray(actions)) for (let k = 0; k < actions.length; k++) this._action(actions[k], c, owner);
        else this._action(actions, c, owner);
      } finally {
        this._ctxDepth--;
      }
    }

    // Optionen für Folgeschaden der Talente (noProc, Quelle 'talent')
    _opts(a, splash) {
      const p = this.player;
      const o = this._procOpts;
      o.critChance = p.getCritChance();
      o.critMultiplier = p.getCritMultiplier();
      o.knockback = a.knockback || 0;
      o.effects = a.effects || null;
      o.element = a.element || null;
      o.splash = !!splash;
      o.source = 'talent'; // jedes Mal neu: commandBeast setzt 'ally' auf das übergebene Objekt
      o.allyKind = '';
      o.noProc = true;
      return o;
    }

    // Ort einer Wirkung: Ziel, Spieler, Maus, Verbündeter
    _where(a, c) {
      const p = this.player;
      const pt = this._point;
      const at = a.at || (c.target ? 'target' : c.ally ? 'ally' : 'player');
      if (at === 'target' && c.target) { pt.x = c.target.x; pt.y = c.target.y; }
      else if (at === 'ally' && c.ally) { pt.x = c.ally.x; pt.y = c.ally.y; }
      else if (at === 'aim' && c.cast) { pt.x = c.cast.aimX; pt.y = c.cast.aimY; }
      else if (at === 'behind') { pt.x = p.x - Math.cos(p.aimAngle) * 60; pt.y = p.y - Math.sin(p.aimAngle) * 60; }
      else if (at === 'point' && (c.x || c.y)) { pt.x = c.x; pt.y = c.y; }
      else { pt.x = p.x; pt.y = p.y; }
      return pt;
    }

    // Schadenswert einer Wirkung: fester Grundwert × Spielerschaden, Anteil am Treffer, an max. Leben des Ziels
    // (bei Bossen/Mini-Bossen gedeckelt) oder aus einer Ladeanzeige (fromValue)
    _amount(a, c) {
      const p = this.player;
      if (a.fromValue) return c.value * a.fromValue;
      if (a.ofHit) return c.amount * a.ofHit;
      if (a.ofBasic) return p.getBasicAttack().damage * a.ofBasic * p.getDamageMultiplier();
      if (a.ofMaxHp && c.target) {
        const boss = c.target.def && (c.target.def.category === 'boss' || c.target.def.category === 'miniboss');
        const raw = c.target.maxHp * a.ofMaxHp;
        return boss ? Math.min(raw, (a.bossCap || 200) * p.getDamageMultiplier()) : raw;
      }
      return (a.damage || 0) * p.getDamageMultiplier();
    }

    _statusArea(x, y, radius, effects, element) {
      const es = this.enemySystem ? this.enemySystem.enemies : null;
      if (!es) return;
      const o = this._opts({ effects, element }, false);
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        if (!e.alive) continue;
        const r = radius + e.radius;
        if ((e.x - x) * (e.x - x) + (e.y - y) * (e.y - y) <= r * r) this.combat.applyStatusFromPlayer(e, effects, o);
      }
    }

    // Fertige Zonenwerte für das AbilitySystem (einmal je Vorlage gebaut)
    _zoneStats(a) {
      let s = this._zoneCache.get(a);
      if (!s) {
        const interval = a.interval || 0.5;
        s = {
          target: 'self', delay: a.delay || 0, ticks: Math.max(1, Math.round((a.duration || 1) / interval)), interval,
          damage: a.damage || 0, radius: a.radius || 60, effects: a.effects || null, visual: a.visual || 'fire',
          element: a.element || 'physical', count: 1, spread: 0, noProc: true, source: 'talent',
        };
        this._zoneCache.set(a, s);
      }
      return s;
    }

    spawnZone(a, x, y) {
      if (!this.abilities) return;
      this.abilities.spawnTalentZone(this._zoneStats(a), x, y, a.color || '#ff9a3a');
    }

    _action(a, c, owner) {
      const p = this.player;
      const cb = this.combat;
      switch (a.type) {
        case 'status':
          if (c.target && c.target.applyStatus && c.target.isAlive()) cb.applyStatusFromPlayer(c.target, a.effects, this._opts(a, false));
          break;
        case 'clearStatus':
          if (c.target) c.target[a.status + 'Time'] = 0;
          break;
        case 'mark':
          if (c.target && c.target.applyMark && c.target.isAlive()) c.target.applyMark(a);
          break;
        case 'nova': {
          // Nova: ohne Angabe am Spieler (z. B. Gegenschlag), sonst an a.at
          let pt = this._point;
          if (a.at) pt = this._where(a, c);
          else { pt.x = p.x; pt.y = p.y; }
          const dmg = this._amount(a, c);
          if (dmg > 0) cb.hitArea(pt.x, pt.y, a.radius, dmg, this._opts(a, false));
          else if (a.effects) this._statusArea(pt.x, pt.y, a.radius, a.effects, a.element);
          cb.spawnEffect('explosion', pt.x, pt.y, a.radius, 0.35, a.color || '#ffffff');
          break;
        }
        case 'explode': {
          if (this._budget <= 0) return;
          this._budget--;
          const pt = this._where(a, c);
          const x = pt.x;
          const y = pt.y;
          const dmg = this._amount(a, c);
          if (dmg > 0) cb.hitArea(x, y, a.radius, dmg, this._opts(a, true));
          else if (a.effects) this._statusArea(x, y, a.radius, a.effects, a.element);
          cb.spawnEffect('explosion', x, y, a.radius, 0.35, a.color || '#ff9a3a');
          break;
        }
        case 'projectile': {
          const o = this._opts(a, false);
          const basic = p.getBasicAttack();
          const damage = a.ofBasic ? basic.damage * a.ofBasic * p.getDamageMultiplier() : this._amount(a, c);
          let origin = p;
          let angle = p.aimAngle;
          if (a.from === 'target' && c.target) {
            origin = this._point;
            origin.x = c.target.x;
            origin.y = c.target.y;
            origin.radius = c.target.radius;
          }
          if (a.aim === 'nearest') {
            const ex = c.target ? [c.target] : null;
            const t = cb.nearestTarget(origin.x, origin.y, a.range || 500, ex);
            if (!t) return;
            angle = Math.atan2(t.y - origin.y, t.x - origin.x);
          } else if (a.aim === 'random') {
            angle = Math.random() * TAU;
          }
          cb.fireProjectiles(a.spec, origin, angle, a.count || 1, a.spread || 0, damage, 'talent', o);
          break;
        }
        case 'zone': {
          const pt = this._where(a, c);
          this.spawnZone(a, pt.x, pt.y);
          break;
        }
        case 'trail': {
          // Spur entlang einer Bewegung (Schattenrolle, Schattenschritt …): Felder von Start bis Ziel
          if (!c.cast) return;
          const n = a.count || 3;
          for (let k = 0; k < n; k++) {
            const u = n > 1 ? k / (n - 1) : 1;
            this.spawnZone(a.zone || a, c.cast.fromX + (c.cast.toX - c.cast.fromX) * u, c.cast.fromY + (c.cast.toY - c.cast.fromY) * u);
          }
          break;
        }
        case 'trap': {
          const pt = this._where(a, c);
          this.placeTrap(a, pt.x, pt.y);
          break;
        }
        case 'statusAll':
          this._statusArea(p.x, p.y, a.radius || 5000, a.effects, a.element);
          break;
        case 'spreadStatus': {
          // Zustand des (gestorbenen) Ziels auf nahe Gegner übertragen, z. B. Gift springt über
          if (this._budget <= 0 || !c.target) return;
          this._budget--;
          const src = c.target;
          const st = a.status;
          const dps = src[st + 'Base'] || src[st + 'Dps'];
          if (!dps) return;
          const effects = this._spreadScratch || (this._spreadScratch = {});
          for (const k in effects) effects[k] = undefined;
          effects[st] = { dps, duration: a.duration || 3 };
          const es = this.enemySystem ? this.enemySystem.enemies : [];
          let left = a.count || 2;
          for (let i = 0; i < es.length && left > 0; i++) {
            const e = es[i];
            if (!e.alive || e === src) continue;
            if (Math.hypot(e.x - src.x, e.y - src.y) > (a.radius || 200)) continue;
            e.applyStatus(effects);
            left--;
          }
          break;
        }
        case 'heal':
          p.heal(a.fromValue ? c.value * a.fromValue : a.ofHit ? c.amount * a.ofHit : p.maxHp * (a.fraction || 0));
          break;
        case 'mana':
          p.restoreMana(a.amount || 0);
          break;
        case 'shield': {
          const amt = a.fromValue ? c.value * a.fromValue : a.ofHit ? c.amount * a.ofHit : p.maxHp * (a.fraction || 0);
          if (a.stack) {
            // aufladender Schild (z. B. Vergeltung): addiert sich, höchstens maxFraction × max. Leben
            p.shield = Math.min(p.maxHp * (a.maxFraction || 0.5), p.shield + amt);
            p.shieldTime = Math.max(p.shieldTime, a.duration || 5);
          } else {
            p.addShield(amt, a.duration || 5);
          }
          break;
        }
        case 'damage':
          // Schaden an genau ein Ziel (z. B. Dornen auf den Angreifer)
          if (c.target && c.target.isAlive && c.target.isAlive()) cb.dealDamage(c.target, this._amount(a, c), this._opts(a, false));
          break;
        case 'allyBuff': {
          // einzelnen Verbündeten stärken (z. B. erster Diener wird Hauptmann, Elite-Diener doppelt so stark)
          const s = c.ally;
          if (!s) return;
          if (a.tag) {
            if (this.summons && this.summons.hasTag(a.tag)) return; // nur einer mit dieser Markierung
            s.tag = a.tag;
          }
          if (a.power) s.power *= a.power;
          if (a.hpMult) s.hpMult *= a.hpMult; // Leben (Anteil bleibt gleich, Maximum wächst)
          if (a.lifeMult && s.life !== Infinity) {
            s.life *= a.lifeMult;
            s.maxLife *= a.lifeMult;
          }
          if (a.scale) {
            s.scale *= a.scale;
            s.radius = Math.round(s.radius * a.scale);
          }
          break;
        }
        case 'raiseFrom':
          // besiegten Gegner sofort als Diener erwecken
          if (this.summons && c.target && !c.target.alive) this.summons.raiseFrom(c.target, a.duration || 15, a.power || 1, a.look);
          break;
        case 'souls':
          if (this.summons && c.target) this.summons.addSouls(c.target, a.count || 1);
          break;
        case 'beastCommand': {
          // Bestie springt auf das Ziel (wie „Fass!“)
          if (!this.summons || !c.target || !c.target.isAlive()) return;
          const o = this._opts(a, false);
          this.summons.commandBeast(c.target, this._amount(a, c), a.radius || 50, o);
          break;
        }
        case 'beastRecall':
          if (this.summons) this.summons.recallBeasts();
          break;
        case 'removeBuff': {
          const i = this.buffs.findIndex((b) => b.id === a.id);
          if (i >= 0) {
            this.buffs.splice(i, 1);
            this._dirty = true;
          }
          break;
        }
        case 'buff': {
          let b = this.buffs.find((x) => x.id === a.id);
          if (!b) {
            b = { id: a.id, stats: a.stats, time: 0, stacks: 0 };
            this.buffs.push(b);
          }
          b.time = a.duration;
          b.stacks = Math.min(a.maxStacks || 1, b.stacks + 1);
          this._dirty = true;
          this._recomputeDynamic();
          break;
        }
        case 'extendBuff': {
          // Laufende Fähigkeits-Stärkung verlängern (höchstens a.max Sekunden zusätzlich pro Wirken)
          const ab = this.abilities && this.abilities.buffs.find((x) => x.id === a.ability);
          if (!ab) return;
          ab.extended = ab.extended || 0;
          const add = Math.min(a.seconds, (a.max || Infinity) - ab.extended);
          if (add <= 0) return;
          ab.extended += add;
          ab.remaining += add;
          break;
        }
        case 'reduceCooldowns':
          if (this.abilities) {
            if (a.ability) {
              const cds = this.abilities.cooldowns;
              if (cds[a.ability] > 0) cds[a.ability] = Math.max(0, cds[a.ability] - a.seconds);
            } else {
              this.abilities.reduceCooldowns(a.seconds);
            }
          }
          break;
        case 'empower':
          if (this.abilities) this.abilities.empower = { damageMult: a.damageMult || 1, free: !!a.free };
          if (this.onText && a.text) this.onText(a.text);
          break;
        case 'recast':
          if (this.abilities && c.cast) {
            const aim = this._aim;
            aim.x = c.cast.aimX;
            aim.y = c.cast.aimY;
            this.abilities.recast(c.cast.def, c.cast.stats, aim, a.damageMult || 0.5);
          }
          break;
        case 'conjure':
          if (this.summons) {
            const pt = this._where(a, c);
            this.summons.conjure(a.def, a.count || 1, pt.x, pt.y, a.duration || 10, a.power || 1);
          }
          break;
        case 'meter': {
          const m = this.meters.find((x) => x.id === a.id);
          if (m) this._gainMeter(m, a.amount || 1, c);
          break;
        }
        case 'block':
          if (this.onText && a.text) this.onText(a.text);
          break;
        case 'revive':
          p.hp = Math.max(1, p.maxHp * (a.hp || 0.3));
          p.passiveInvuln = Math.max(p.passiveInvuln, a.invuln || 1);
          if (this.onText && a.text) this.onText(a.text);
          break;
        case 'undying':
          p.hp = Math.max(1, p.hp);
          p.undyingTime = Math.max(p.undyingTime, a.duration || 3);
          if (this.onText && a.text) this.onText(a.text);
          break;
        case 'invisible':
          p.invisibleTime = Math.max(p.invisibleTime, a.duration || 1.5);
          break;
        case 'invulnerable':
          p.passiveInvuln = Math.max(p.passiveInvuln, a.duration || 1);
          if (a.root) {
            p.slowFactor = 0.05;
            p.slowTime = Math.max(p.slowTime, a.duration || 1);
          }
          if (this.onText && a.text) this.onText(a.text);
          break;
        case 'text':
          if (this.onText) this.onText(a.text);
          break;
      }
      void owner;
    }

    // ---------- Auren und Fallen ----------

    _updateAuras(dt) {
      const p = this.player;
      if (p.dead) return;
      for (let i = 0; i < this.auras.length; i++) {
        const au = this.auras[i];
        const d = au.def;
        au.timer -= dt;
        if (au.timer > 0) continue;
        au.timer += d.interval || 1;
        if (!this._cond(d.if, this._ctx())) continue;
        if (d.damage) this.combat.hitArea(p.x, p.y, d.radius, d.damage * p.getDamageMultiplier(), this._opts(d, false));
        else if (d.effects) this._statusArea(p.x, p.y, d.radius, d.effects, d.element);
      }
    }

    placeTrap(a, x, y) {
      // Obergrenze je Fallenart: älteste verschwindet
      const list = this.traps.active;
      let same = 0;
      let oldest = -1;
      for (let i = 0; i < list.length; i++) {
        if (list[i].kind !== a.kind) continue;
        same++;
        if (oldest < 0 || list[i].age > list[oldest].age) oldest = i;
      }
      if (a.max && same >= a.max && oldest >= 0) this.traps.releaseAt(oldest);
      const t = this.traps.acquire();
      if (!t) return null;
      t.x = x;
      t.y = y;
      t.radius = a.radius || 50;
      t.damage = a.damage || 0;
      t.effects = a.effects || null;
      t.arm = a.arm || 0.5;
      t.life = a.life || 20;
      t.color = a.color || '#c9a26a';
      t.kind = a.kind || 'trap';
      t.age = 0;
      return t;
    }

    _updateTraps(dt) {
      const list = this.traps.active;
      const es = this.enemySystem ? this.enemySystem.enemies : null;
      for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i];
        t.age += dt;
        t.life -= dt;
        if (t.life <= 0) {
          this.traps.releaseAt(i);
          continue;
        }
        if (t.arm > 0) {
          t.arm -= dt;
          continue;
        }
        if (!es) continue;
        let hit = false;
        for (let k = 0; k < es.length && !hit; k++) {
          const e = es[k];
          if (!e.alive) continue;
          const r = t.radius + e.radius;
          hit = (e.x - t.x) * (e.x - t.x) + (e.y - t.y) * (e.y - t.y) <= r * r;
        }
        if (!hit) continue;
        const dmg = t.damage * this.player.getDamageMultiplier() * (1 + this.talents.stat('trapDamage'));
        if (dmg > 0) this.combat.hitArea(t.x, t.y, t.radius, dmg, this._opts(t, true));
        else if (t.effects) this._statusArea(t.x, t.y, t.radius, t.effects, null);
        this.combat.spawnEffect('explosion', t.x, t.y, t.radius, 0.3, t.color);
        this.traps.releaseAt(i);
      }
    }

    renderGround(ctx) {
      const p = this.player;
      const ha = G.enemyVisuals ? G.enemyVisuals.hexAlpha : null;
      if (!ha) return;
      for (let i = 0; i < this.auras.length; i++) {
        const d = this.auras[i].def;
        if (!d.color || (d.if && !this._cond(d.if, this._ctx()))) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, d.radius, 0, TAU);
        ctx.fillStyle = ha(d.color, 0.07);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = ha(d.color, 0.45);
        ctx.stroke();
      }
      // Stapel mit „orbit“: kreisende Kugeln um den Spieler (z. B. Seelen der Seelenkrone)
      const now = this.time;
      for (let i = 0; i < this.stacks.length; i++) {
        const s = this.stacks[i];
        if (!s.def.orbit || s.count <= 0) continue;
        ctx.fillStyle = s.def.orbit;
        for (let k = 0; k < s.count; k++) {
          const ang = now * 2 + (TAU * k) / s.count;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(ang) * (p.radius + 22), p.y + Math.sin(ang) * (p.radius + 22), 4, 0, TAU);
          ctx.fill();
        }
      }
      const list = this.traps.active;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        const armed = t.arm <= 0;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * 0.45, 0, TAU);
        ctx.fillStyle = ha(t.color, armed ? 0.35 : 0.15);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ha(t.color, armed ? 0.9 : 0.4);
        ctx.stroke();
        // Zacken (Fangeisen/Mine)
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (TAU * k) / 6;
          ctx.moveTo(t.x + Math.cos(ang) * t.radius * 0.3, t.y + Math.sin(ang) * t.radius * 0.3);
          ctx.lineTo(t.x + Math.cos(ang) * t.radius * 0.55, t.y + Math.sin(ang) * t.radius * 0.55);
        }
        ctx.stroke();
      }
    }
  }

  G.TalentEffectSystem = TalentEffectSystem;
  G.talentTriggers = Object.freeze(TRIGGERS.slice());
  G.talentActions = Object.freeze(['status', 'nova', 'explode', 'projectile', 'zone', 'trail', 'trap', 'statusAll', 'spreadStatus', 'clearStatus', 'mark',
    'heal', 'mana', 'shield', 'buff', 'extendBuff', 'reduceCooldowns', 'empower', 'recast', 'conjure', 'meter', 'block', 'revive', 'undying', 'invisible', 'invulnerable', 'text',
    'damage', 'removeBuff', 'allyBuff', 'raiseFrom', 'souls', 'beastCommand', 'beastRecall']);
})();
