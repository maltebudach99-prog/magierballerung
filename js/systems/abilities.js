// Fähigkeiten im Kampf: Wirken (Tasten 1–4 / Q E R F), Abklingzeiten, Mana, und die Bausteine
//   projectile  Geschoss(e) über das CombatSystem (Durchbohren, Explosion, Effekte)
//   chain       Kettenblitz: springt von Ziel zu Ziel
//   nova        Fläche um den Spieler
//   zone        verzögerte/mehrfache Fläche an Maus oder Spieler (folgen, anziehen, Schlussexplosion)
//   beam        Strahl in Mausrichtung über mehrere Treffer
//   melee       Nahkampfbogen, ggf. mehrere Schläge, Hinrichtung
//   leap        Sprung zur Maus mit Aufprall (unverwundbar)
//   dash        Rolle in Laufrichtung (unverwundbar, nächster Angriff kritisch)
//   buff        Stärkung für eine Dauer (Schaden, Tempo, Schadensreduktion, Lebensraub)
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  // Diese Bausteine werden nicht wiederholt/verstärkt kopiert (Bewegung, Stärkung, Beschwörung, Umschalten)
  const REPEAT_EXCLUDED = { summon: true, buff: true, dash: true, leap: true, command: true, toggle: true, sacrifice: true };

  class AbilitySystem {
    constructor({ player, combat, enemySystem, world, skillTree, data }) {
      this.player = player;
      this.combat = combat;
      this.enemySystem = enemySystem;
      this.world = world;
      this.skillTree = skillTree;
      this.data = data;

      this.cooldowns = {};   // Fähigkeits-id → verbleibende Sekunden
      this.castQueue = [];   // Plätze, die seit dem letzten Tick gedrückt wurden
      this.buffs = [];       // { id, stats, remaining, color }
      this.beam = null;      // { stats, ticksLeft, tickTimer, color }
      this.motion = null;    // { type, t, duration, fromX, fromY, toX, toY, stats }

      this.zones = new G.Pool(
        () => ({ id: '', stats: null, x: 0, y: 0, delay: 0, totalDelay: 0, ticksLeft: 0, tickTimer: 0, age: 0, color: '' }),
        8,
        64
      );
      this.strikes = new G.Pool(() => ({ id: '', stats: null, delay: 0 }), 4, 16);
      this.fx = new G.Pool(
        () => ({ kind: '', x: 0, y: 0, angle: 0, radius: 0, arc: 0, time: 0, duration: 0, color: '', points: new Float32Array(24), pointCount: 0 }),
        8,
        64
      );

      this._opts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, source: 'ability' };
      this._point = { x: 0, y: 0 };
      this._chainHits = [];
      this.onMessage = null; // (text) => void, z. B. "Kein Ziel"
      this.onCast = null;    // (fähigkeitsId) => void
      this.particles = null; // G.ParticleSystem (optional, nur Anzeige)
      this.audio = null;     // G.AudioSystem (optional)
      this.camera = null;    // für Bildschirmwackeln (optional)
      this.summons = null;   // G.SummonSystem: Diener, Bestie (Bausteine summon/command)
      this.talentFx = null;  // optional: G.TalentEffectSystem (Auslöser „Wirken“)
      this.charges = {};     // Fähigkeits-id → verfügbare Aufladungen (nur Fähigkeiten mit charges > 1)
      this.toggles = {};     // Fähigkeits-id → { stats, timer } solange eine Umschalt-Fähigkeit an ist
      this.empower = null;   // { damageMult, free } – nächster Zauber verstärkt (Talente)
      this._castCtx = { def: null, stats: null, fromX: 0, fromY: 0, toX: 0, toY: 0, aimX: 0, aimY: 0 };
    }

    // ---------- Wirken ----------

    queueCast(slot) {
      if (this.castQueue.length < 4) this.castQueue.push(slot);
    }

    cooldownFor(id) {
      return this.cooldowns[id] || 0;
    }

    maxCharges(id) {
      const s = this.skillTree.getAbilityStats(id);
      return s.charges > 1 ? Math.floor(s.charges) : 1;
    }

    // Verfügbare Aufladungen (1 Aufladung = normale Fähigkeit ohne Abklingzeit)
    chargesFor(id) {
      const max = this.maxCharges(id);
      if (max <= 1) return this.cooldownFor(id) > 0 ? 0 : 1;
      if (this.charges[id] === undefined) this.charges[id] = max;
      return this.charges[id];
    }

    isToggled(id) {
      return !!this.toggles[id];
    }

    // Kopie der Werte mit verstärktem Schaden (für verstärkte/wiederholte Zauber)
    _scaled(stats, mult) {
      const s = Object.assign({}, stats);
      if (s.damage) s.damage *= mult;
      if (s.finalDamage) s.finalDamage *= mult;
      return s;
    }

    // Talent „Arkanes Echo“: Fähigkeit kostenlos mit Schadensfaktor wiederholen (nur Schadensfähigkeiten)
    recast(def, stats, aim, mult) {
      if (!def || REPEAT_EXCLUDED[def.type] || this.player.dead) return false;
      return this._execute(def, this._scaled(stats, mult), aim) === true;
    }

    // Volle Abklingzeit (für die Anzeige)
    maxCooldownFor(id) {
      return this.skillTree.getAbilityStats(id).cooldown * this.player.getCooldownMultiplier();
    }

    _fillOpts(stats) {
      const o = this._opts;
      const p = this.player;
      o.critChance = p.getCritChance();
      o.critMultiplier = p.getCritMultiplier();
      o.guaranteedCrit = !!stats.guaranteedCrit;
      o.extraCritMult = stats.extraCritMult || 0;
      o.effects = stats.effects || null;
      o.executeThreshold = stats.executeThreshold || 0;
      o.executeMultiplier = stats.executeMultiplier || 1;
      o.element = stats.element || null;
      o.knockback = stats.pullIn ? -(stats.knockback || 300) : stats.knockback || 0; // Herrscherhand, Kriegshorn … (pullIn: zieht an)
      o.source = stats.source || 'ability'; // für Talente („Fähigkeitsschaden“); Talent-Zonen: 'talent'
      // Jedes Mal neu setzen: „Fass!“ setzt noProc auf dieses Objekt (Fehler bis 0.1: danach lösten
      // Fähigkeiten keine MIMO-Effekte mehr aus). Talent-Zonen lösen keine weiteren Talente aus.
      o.noProc = !!stats.noProc;
      o.abilityId = stats.abilityId || null; // für Talent-Bedingungen („nur Feuerball“)
      o.allyKind = '';
      o.splash = false;
      return o;
    }

    // Bodenfeld aus Talenten (brennender Boden, Eisfläche, Giftwolke …) – nutzt die vorhandenen Zonen
    spawnTalentZone(stats, x, y, color) {
      this._spawnZone('talent', stats, x, y, stats.delay || 0, color);
    }

    // Alle laufenden Abklingzeiten verkürzen (z. B. Talent „Siegeszug“)
    reduceCooldowns(seconds) {
      for (const id in this.cooldowns) {
        if (this.cooldowns[id] > 0) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - seconds);
      }
    }

    // Partikel/Klang für ein Element (nur Anzeige; ohne angeschlossene Effekte passiert nichts)
    _elementBurst(element, x, y, radius, count) {
      const P = this.particles;
      if (!P || !G.effectData) return;
      const el = G.effectData.elements[element] || G.effectData.elements.physical;
      const n = Math.max(1, Math.round(count));
      for (let k = 0; k < n; k++) {
        const a = Math.random() * TAU;
        const r = radius * Math.sqrt(Math.random());
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        P.burst(el.impact, px, py, 1, null, a, 1.2);
        if (el.smoke && k % 2 === 0) P.burst(el.smoke, px, py, 1);
        if (element === 'ice' && k % 2 === 0) P.burst('frost', px, py, 1);
      }
    }

    _sound(id, vol) {
      if (this.audio) this.audio.play(id, vol);
    }

    _damage(stats) {
      return stats.damage * this.player.getDamageMultiplier();
    }

    // Zielpunkt an der Maus, auf die Reichweite begrenzt
    _targetPoint(range, aim) {
      const p = this.player;
      const dx = aim.x - p.x;
      const dy = aim.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const out = this._point;
      if (d > range && d > 0) {
        out.x = p.x + (dx / d) * range;
        out.y = p.y + (dy / d) * range;
      } else {
        out.x = aim.x;
        out.y = aim.y;
      }
      out.x = Math.max(0, Math.min(this.world.width, out.x));
      out.y = Math.max(0, Math.min(this.world.height, out.y));
      return out;
    }

    // Gibt zurück: 'ok' | 'empty' | 'cooldown' | 'mana' | 'busy' | 'notarget' | 'dead'
    tryCast(slot, aim) {
      const p = this.player;
      if (!p.classDef || p.dead) return 'dead';
      const id = this.skillTree.slots[slot];
      if (!id) return 'empty';
      if (this.motion) return 'busy';
      const def = this.data.byId[id];
      // Umschalt-Fähigkeit ausschalten: kostenlos, kurze Sperre gegen Doppeldruck
      if (def.type === 'toggle' && this.toggles[id]) {
        this.toggles[id] = null;
        this.cooldowns[id] = 0.5;
        return 'ok';
      }
      const max = this.maxCharges(id);
      if (max > 1 ? this.chargesFor(id) <= 0 : this.cooldownFor(id) > 0) return 'cooldown';
      const stats = this.skillTree.getAbilityStats(id);
      const emp = this.empower && !REPEAT_EXCLUDED[def.type] ? this.empower : null;
      const manaCost = emp && emp.free ? 0 : stats.manaCost * p.getManaCostMultiplier();
      if (manaCost > p.mana) {
        this.combat.showText(p.x, p.y - p.radius - 14, 'Kein Mana!', 'info');
        return 'mana';
      }
      const ctx = this._castCtx;
      ctx.fromX = p.x;
      ctx.fromY = p.y;
      const result = this._execute(def, emp && emp.damageMult !== 1 ? this._scaled(stats, emp.damageMult) : stats, aim);
      if (result !== true) {
        // false = kein Ziel; Text = eigener Hinweis (z. B. "Keine Seelen in der Nähe")
        if (this.onMessage) this.onMessage(typeof result === 'string' ? result : 'Kein Ziel in Reichweite');
        return 'notarget';
      }
      if (emp) this.empower = null;
      p.mana -= manaCost;
      const cd = stats.cooldown * p.getCooldownMultiplier();
      if (max > 1) {
        this.charges[id] = this.chargesFor(id) - 1;
        if (this.cooldownFor(id) <= 0) this.cooldowns[id] = cd; // lädt eine Aufladung nach der anderen
      } else {
        this.cooldowns[id] = cd;
      }
      if (this.onCast) this.onCast(id);
      if (this.talentFx) {
        ctx.def = def;
        ctx.stats = stats;
        ctx.toX = this.motion ? this.motion.toX : p.x;
        ctx.toY = this.motion ? this.motion.toY : p.y;
        ctx.aimX = aim.x;
        ctx.aimY = aim.y;
        this.talentFx.onCast(ctx);
      }
      return 'ok';
    }

    _execute(def, stats, aim) {
      const p = this.player;
      const color = def.color;
      switch (def.type) {
        case 'projectile':
          this.combat.fireProjectiles(stats, p, p.aimAngle, stats.count, stats.spread, this._damage(stats), 'ability', this._fillOpts(stats));
          break;
        case 'chain':
          return this._castChain(stats, aim, color);
        case 'nova':
          this.combat.hitArea(p.x, p.y, stats.radius, this._damage(stats), this._fillOpts(stats));
          this._spawnFx('ring', p.x, p.y, stats.radius, 0.4, color);
          this._elementBurst(stats.element, p.x, p.y, stats.radius, 18);
          this._sound(stats.element === 'ice' ? 'crit' : 'explosion', 0.7);
          break;
        case 'zone':
          for (let k = 0; k < stats.count; k++) {
            let x;
            let y;
            if (stats.target === 'self') {
              x = p.x;
              y = p.y;
            } else {
              const pt = this._targetPoint(stats.range, aim);
              x = pt.x;
              y = pt.y;
              if (stats.count > 1 && (k > 0 || stats.delaySpread)) {
                const a = Math.random() * TAU;
                const r = stats.spread * Math.sqrt(Math.random());
                x += Math.cos(a) * r;
                y += Math.sin(a) * r;
              }
            }
            const delay = stats.delay + (stats.delaySpread ? Math.random() * stats.delaySpread : k * 0.25);
            this._spawnZone(def.id, stats, x, y, delay, color);
          }
          break;
        case 'beam':
          this.beam = { stats, ticksLeft: stats.ticks, tickTimer: 0, color };
          break;
        case 'melee': {
          this._strike(def.id, stats, color);
          for (let k = 1; k < stats.hits; k++) {
            const s = this.strikes.acquire();
            if (!s) break;
            s.id = def.id;
            s.stats = stats;
            s.delay = k * stats.strikeInterval;
          }
          break;
        }
        case 'leap': {
          const pt = this._targetPoint(stats.range, aim);
          this._startMotion('leap', pt.x, pt.y, stats);
          break;
        }
        case 'dash': {
          let dx = p.moveDirX || 0;
          let dy = p.moveDirY || 0;
          let distance = stats.distance;
          if (stats.toAim) {
            // Teleport/Sprung zur Maus (höchstens distance weit), z. B. Talent „Phasensprung“
            dx = aim.x - p.x;
            dy = aim.y - p.y;
            distance = Math.min(distance, Math.sqrt(dx * dx + dy * dy));
          }
          if (dx === 0 && dy === 0) {
            dx = Math.cos(p.aimAngle);
            dy = Math.sin(p.aimAngle);
          }
          const len = Math.sqrt(dx * dx + dy * dy);
          const tx = Math.max(p.radius, Math.min(this.world.width - p.radius, p.x + (dx / len) * distance));
          const ty = Math.max(p.radius, Math.min(this.world.height - p.radius, p.y + (dy / len) * distance));
          this._startMotion('dash', tx, ty, stats);
          // Ausweich-/Teleport-Effekt: Rauch am Start, Staub entlang des Weges
          if (this.particles) {
            this.particles.burst(stats.element === 'shadow' ? 'shadowSmoke' : 'dust', p.x, p.y, 10);
            this.particles.burst('spawn', p.x, p.y, 6);
          }
          this._sound('dash');
          if (stats.nextAttackCrit) p.nextAttackCrit = true;
          if (stats.nextAttackCritBonus) p.nextAttackCritBonus = stats.nextAttackCritBonus; // Talent „Hinterhalt“
          if (stats.resetAttack) p.attackCooldown = 0;
          break;
        }
        case 'sacrifice': {
          // Alle Diener sprengen: je Diener eine Explosion und Heilung (z. B. Talent-Fähigkeit „Opfergabe“)
          if (!this.summons) return false;
          const pos = this.summons.sacrifice();
          if (pos.length === 0) return 'Keine Diener zum Opfern';
          const dmg = this._damage(stats);
          const o = this._fillOpts(stats);
          for (let k = 0; k < pos.length; k += 2) {
            this.combat.hitArea(pos[k], pos[k + 1], stats.radius, dmg, o);
            this.combat.spawnEffect('explosion', pos[k], pos[k + 1], stats.radius, 0.35, color);
            p.heal(p.maxHp * (stats.healPerMinion || 0));
          }
          this._sound('explosion', 0.8);
          break;
        }
        case 'toggle':
          // Dauer-Aura um den Spieler, kostet Mana pro Sekunde (z. B. Talent „Wintersturm“)
          this.toggles[def.id] = { stats, timer: 0, color };
          this._spawnFx('ring', p.x, p.y, stats.radius, 0.4, color);
          break;
        case 'summon':
          return this._castSummon(stats, aim);
        case 'command': {
          // Befehl an die Klassenbestie: auf das Ziel nahe dem Zielpunkt springen
          if (!this.summons || !this.summons.beast()) return 'Deine Bestie ist nicht da.';
          const target = this.combat.nearestTarget(aim.x, aim.y, 200, null) || this.combat.nearestTarget(p.x, p.y, stats.range, null);
          if (!target || Math.hypot(target.x - p.x, target.y - p.y) > stats.range + 200) return false;
          this.summons.commandBeast(target, this._damage(stats), stats.radius, this._fillOpts(stats));
          if (stats.focusTime && this.summons.beast()) this.summons.beast().focus = target;
          this._sound('crit', 0.7);
          break;
        }
        case 'buff': {
          const existing = this.buffs.find((b) => b.id === def.id);
          if (existing) existing.remaining = stats.duration;
          else this.buffs.push({ id: def.id, stats, remaining: stats.duration, color });
          if (stats.healOnCast) p.heal(p.maxHp * stats.healOnCast);
          this._recomputeBuffs();
          this._spawnFx('ring', p.x, p.y, 60, 0.4, color);
          break;
        }
      }
      return true;
    }

    _castChain(stats, aim, color) {
      const p = this.player;
      const c = this.combat;
      // Erstes Ziel: nahe der Maus und in Reichweite, sonst das nächste Ziel am Spieler
      let first = c.nearestTarget(aim.x, aim.y, 160, null);
      if (first && Math.hypot(first.x - p.x, first.y - p.y) > stats.range) first = null;
      if (!first) first = c.nearestTarget(p.x, p.y, stats.range, null);
      if (!first) return false;

      const hits = this._chainHits;
      hits.length = 0;
      const fx = this.fx.acquire();
      if (fx) {
        fx.kind = 'chain';
        fx.time = 0;
        fx.duration = 0.3;
        fx.color = color;
        fx.points[0] = p.x;
        fx.points[1] = p.y;
        fx.pointCount = 1;
      }
      const opts = this._fillOpts(stats);
      const damage = this._damage(stats);
      let t = first;
      for (let j = 0; j <= stats.jumps && t; j++) {
        hits.push(t);
        if (fx && fx.pointCount < 12) {
          fx.points[fx.pointCount * 2] = t.x;
          fx.points[fx.pointCount * 2 + 1] = t.y;
          fx.pointCount++;
        }
        c.dealDamage(t, damage, opts);
        t = c.nearestTarget(t.x, t.y, stats.jumpRange, hits);
      }
      this._sound('crit', 0.6);
      return true;
    }

    // Beschwören: Seelen erwecken (mode 'raise') oder feste Gestalt rufen (mode 'conjure')
    _castSummon(stats, aim) {
      const s = this.summons;
      if (!s) return false;
      const p = this.player;
      if (p._talent && p._talent('noServants') > 0) return 'Keine Diener (Einsamer Schatten)';
      if (stats.mode === 'raise') {
        const n = s.raiseSouls(p.x, p.y, stats.radius, stats.maxMinions, stats.duration, stats.power);
        if (n === 0) return s.count('servant') >= Math.min(stats.maxMinions, G.summonData.servants.maxHard) ? 'Schon alle Diener erweckt' : 'Keine Seelen in der Nähe';
        this._spawnFx('ring', p.x, p.y, stats.radius, 0.5, '#8f6bff');
      } else {
        const pt = this._targetPoint(stats.range, aim);
        const n = s.conjure(stats.conjure, stats.count, pt.x, pt.y, stats.duration, stats.power);
        if (n === 0) return 'Zu viele Verbündete gleichzeitig';
        this._spawnFx('ring', pt.x, pt.y, 60, 0.4, stats.ringColor || '#8f6bff');
      }
      this._sound('levelUp', 0.25);
      return true;
    }

    _strike(id, stats, color) {
      const p = this.player;
      const kills = this.combat.hitArc(p.x, p.y, p.aimAngle, stats.range, (stats.arc * DEG) / 2, this._damage(stats), this._fillOpts(stats));
      const fx = this._spawnFx('slash', p.x, p.y, stats.range, 0.22, color);
      if (fx) {
        fx.angle = p.aimAngle;
        fx.arc = stats.arc * DEG;
      }
      if (stats.resetOnKill && kills > 0) this.cooldowns[id] = 0;
    }

    _spawnZone(id, stats, x, y, delay, color) {
      const z = this.zones.acquire();
      if (!z) return;
      z.id = id;
      z.stats = stats;
      z.x = x;
      z.y = y;
      z.delay = z.totalDelay = Math.max(0, delay);
      z.ticksLeft = stats.ticks;
      z.tickTimer = 0;
      z.age = 0;
      z.color = color;
    }

    _startMotion(type, tx, ty, stats) {
      const p = this.player;
      this.motion = { type, t: 0, duration: stats.duration, fromX: p.x, fromY: p.y, toX: tx, toY: ty, stats };
      p.movementLocked = true;
      this._recomputeBuffs();
    }

    _spawnFx(kind, x, y, radius, duration, color) {
      const f = this.fx.acquire();
      if (!f) return null;
      f.kind = kind;
      f.x = x;
      f.y = y;
      f.radius = radius;
      f.time = 0;
      f.duration = duration;
      f.color = color;
      f.pointCount = 0;
      return f;
    }

    // ---------- Update ----------

    update(dt, aim) {
      const p = this.player;
      // Talente können Abklingzeiten schneller laufen lassen (z. B. „Zeitkrümmung“)
      const cdDt = dt * (1 + (p._talent ? p._talent('cooldownRate') : 0));
      for (const id in this.cooldowns) {
        if (this.cooldowns[id] > 0) {
          this.cooldowns[id] = Math.max(0, this.cooldowns[id] - cdDt);
          // Aufladungen: fertig → +1, und weiter laden, solange nicht voll
          if (this.cooldowns[id] === 0 && this.charges[id] !== undefined) {
            const max = this.maxCharges(id);
            this.charges[id] = Math.min(max, this.charges[id] + 1);
            if (this.charges[id] < max) this.cooldowns[id] = this.skillTree.getAbilityStats(id).cooldown * p.getCooldownMultiplier();
          }
        }
      }
      this._updateToggles(dt);
      while (this.castQueue.length > 0) this.tryCast(this.castQueue.shift(), aim);
      if (p.dead) {
        this.clear();
        return;
      }

      this._updateMotion(dt);

      const strikes = this.strikes.active;
      for (let i = strikes.length - 1; i >= 0; i--) {
        const s = strikes[i];
        s.delay -= dt;
        if (s.delay <= 0) {
          this._strike(s.id, s.stats, this.data.byId[s.id].color);
          this.strikes.releaseAt(i);
        }
      }

      this._updateZones(dt);
      this._updateBeam(dt);

      for (let i = this.buffs.length - 1; i >= 0; i--) {
        this.buffs[i].remaining -= dt;
        if (this.buffs[i].remaining <= 0) this.buffs.splice(i, 1);
      }
      this._recomputeBuffs();

      const fx = this.fx.active;
      for (let i = fx.length - 1; i >= 0; i--) {
        fx[i].time += dt;
        if (fx[i].time >= fx[i].duration) this.fx.releaseAt(i);
      }
    }

    _updateToggles(dt) {
      const p = this.player;
      for (const id in this.toggles) {
        const t = this.toggles[id];
        if (!t) continue;
        const s = t.stats;
        // abgewählt (z. B. Talent entfernt) oder kein Mana mehr → aus
        const cost = (s.manaPerSecond || 0) * p.getManaCostMultiplier() * dt;
        if (p.dead || !this.skillTree.slots.includes(id) || p.mana < cost) {
          this.toggles[id] = null;
          continue;
        }
        p.mana -= cost;
        t.timer -= dt;
        if (t.timer <= 0) {
          t.timer += s.interval;
          this.combat.hitArea(p.x, p.y, s.radius, this._damage(s), this._fillOpts(s));
        }
      }
    }

    _updateMotion(dt) {
      const m = this.motion;
      if (!m) return;
      const p = this.player;
      m.t += dt;
      const k = Math.min(1, m.t / m.duration);
      const e = m.type === 'leap' ? k : 1 - (1 - k) * (1 - k);
      p.x = m.fromX + (m.toX - m.fromX) * e;
      p.y = m.fromY + (m.toY - m.fromY) * e;
      p.renderLift = m.type === 'leap' ? Math.sin(Math.PI * k) * 45 : 0;
      if (k >= 1) {
        p.movementLocked = false;
        p.renderLift = 0;
        this.motion = null;
        if (m.type === 'leap') {
          this.combat.hitArea(p.x, p.y, m.stats.radius, this._damage(m.stats), this._fillOpts(m.stats));
          this._spawnFx('ring', p.x, p.y, m.stats.radius, 0.45, '#ffb36b');
          if (this.particles) {
            this.particles.burst('debris', p.x, p.y, 16, '#8a7a5a');
            this.particles.burst('dust', p.x, p.y, 12);
          }
          if (this.camera) this.camera.shake(0.35);
          this._sound('explosion', 0.8);
        } else if (this.particles) {
          this.particles.burst(m.stats.element === 'shadow' ? 'shadowSmoke' : 'dust', p.x, p.y, 8);
        }
      }
    }

    _updateZones(dt) {
      const list = this.zones.active;
      const p = this.player;
      for (let i = list.length - 1; i >= 0; i--) {
        const z = list[i];
        const s = z.stats;
        z.age += dt;
        if (s.follow) {
          z.x = p.x;
          z.y = p.y;
        }
        if (z.delay > 0) {
          z.delay -= dt;
          continue;
        }
        if (s.pull) this._pull(z, dt);
        z.tickTimer -= dt;
        if (z.tickTimer > 0) continue;
        this.combat.hitArea(z.x, z.y, s.radius, this._damage(s), this._fillOpts(s));
        if (s.visual !== 'whirl' && s.visual !== 'void' && s.visual !== 'arrows') {
          this._spawnFx('ring', z.x, z.y, s.radius, 0.35, z.color);
          this._elementBurst(s.element, z.x, z.y, s.radius, 8);
          if (s.ticks <= 1 || z.ticksLeft === s.ticks) this._sound('explosion', 0.5);
        } else if (s.visual === 'whirl' && this.particles) {
          this.particles.burst('dust', z.x, z.y, 3);
        }
        z.ticksLeft--;
        z.tickTimer += s.interval;
        if (z.ticksLeft <= 0) {
          if (s.finalDamage) {
            this.combat.hitArea(z.x, z.y, s.radius, s.finalDamage * p.getDamageMultiplier(), this._fillOpts(s));
            this._spawnFx('ring', z.x, z.y, s.radius * 1.2, 0.5, z.color);
          }
          this.zones.releaseAt(i);
        }
      }
    }

    // Schwarzes Loch: zieht Gegner zur Mitte (Bosse schwächer)
    _pull(z, dt) {
      const list = this.enemySystem.enemies;
      const reach = z.stats.radius * 1.3;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive || e.state === 'charge') continue;
        const dx = z.x - e.x;
        const dy = z.y - e.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > reach || d < 4) continue;
        const resist = e.def.category === 'boss' || e.def.category === 'miniboss' ? 0.3 : 1;
        const step = Math.min(d - 2, z.stats.pull * resist * dt);
        e.x += (dx / d) * step;
        e.y += (dy / d) * step;
      }
    }

    _updateBeam(dt) {
      const b = this.beam;
      if (!b) return;
      const p = this.player;
      b.tickTimer -= dt;
      if (b.tickTimer > 0) return;
      const s = b.stats;
      const x2 = p.x + Math.cos(p.aimAngle) * s.length;
      const y2 = p.y + Math.sin(p.aimAngle) * s.length;
      this.combat.hitLine(p.x, p.y, x2, y2, s.width, this._damage(s), this._fillOpts(s));
      b.ticksLeft--;
      b.tickTimer += s.interval;
      if (b.ticksLeft <= 0) this.beam = null;
    }

    _recomputeBuffs() {
      const out = this.player.buffs;
      out.damageMult = 1;
      out.attackSpeedMult = 1;
      out.damageTakenMult = 1;
      out.moveSpeedMult = 1;
      out.lifesteal = 0;
      out.minionDamageMult = 1; // Schattendiener / gerufene Wesen
      out.minionSpeedMult = 1;
      out.beastDamageMult = 1;  // Klassenbestie
      out.beastSpeedMult = 1;
      out.beastScale = 1;
      out.aura = null;          // Leuchtfarbe um den Spieler (z. B. Schattenmonarch)
      out.basicOverride = null; // Verwandlung: Normalangriff ersetzt (z. B. Talent „Bestienform“)
      out.transformScale = 1;
      let bossSouls = 0;
      for (let i = 0; i < this.buffs.length; i++) {
        const s = this.buffs[i].stats;
        if (s.basicOverride) out.basicOverride = s.basicOverride;
        if (s.transformScale) out.transformScale = Math.max(out.transformScale, s.transformScale);
        if (s.minionDamageMult) out.minionDamageMult *= s.minionDamageMult;
        if (s.minionSpeedMult) out.minionSpeedMult *= s.minionSpeedMult;
        if (s.beastDamageMult) out.beastDamageMult *= s.beastDamageMult;
        if (s.beastSpeedMult) out.beastSpeedMult *= s.beastSpeedMult;
        if (s.beastScale) out.beastScale = Math.max(out.beastScale, s.beastScale);
        if (s.aura) out.aura = s.aura;
        if (s.bossSouls) bossSouls = Math.max(bossSouls, this.buffs[i].remaining);
        if (s.damageMult) out.damageMult *= s.damageMult;
        if (s.attackSpeedMult) out.attackSpeedMult *= s.attackSpeedMult;
        if (s.damageTakenMult) out.damageTakenMult *= Math.max(0.1, s.damageTakenMult);
        if (s.moveSpeedMult) out.moveSpeedMult *= s.moveSpeedMult;
        if (s.lifesteal) out.lifesteal += s.lifesteal;
      }
      if (bossSouls > 0 && this.summons) this.summons.bossSoulTime = Math.max(this.summons.bossSoulTime, bossSouls);
      out.invulnerable = !!this.motion && (this.motion.type === 'leap' || !!this.motion.stats.invulnerable);
    }

    // Nach Tod, Laden, Neustart
    clear() {
      for (const id in this.cooldowns) delete this.cooldowns[id];
      for (const id in this.charges) delete this.charges[id];
      for (const id in this.toggles) delete this.toggles[id];
      this.empower = null;
      this.castQueue.length = 0;
      this.zones.releaseAll();
      this.strikes.releaseAll();
      this.fx.releaseAll();
      this.buffs.length = 0;
      this.beam = null;
      this.motion = null;
      this.player.movementLocked = false;
      this.player.renderLift = 0;
      this._recomputeBuffs();
    }

    // ---------- Darstellung ----------

    renderGround(ctx) {
      const list = this.zones.active;
      const t = performance.now() / 1000;
      // Umschalt-Auren (z. B. Frostwirbel): kreisende Bögen um den Spieler
      for (const id in this.toggles) {
        const tg = this.toggles[id];
        if (!tg) continue;
        const p = this.player;
        const ha = G.enemyVisuals.hexAlpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, tg.stats.radius, 0, TAU);
        ctx.fillStyle = ha(tg.color, 0.1);
        ctx.fill();
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, tg.stats.radius * (0.6 + k * 0.17), t * 3 + k * 2, t * 3 + k * 2 + 1.4);
          ctx.lineWidth = 3;
          ctx.strokeStyle = ha(tg.color, 0.7 - k * 0.15);
          ctx.stroke();
        }
      }
      for (let i = 0; i < list.length; i++) {
        const z = list[i];
        const s = z.stats;
        const r = s.radius;
        const ha = G.enemyVisuals.hexAlpha;
        if (z.delay > 0) {
          // Vorschau: wo es gleich einschlägt
          const k = 1 - z.delay / Math.max(0.01, z.totalDelay);
          ctx.beginPath();
          ctx.arc(z.x, z.y, r, 0, TAU);
          ctx.fillStyle = ha(z.color, 0.12);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = ha(z.color, 0.7);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(z.x, z.y, r * k, 0, TAU);
          ctx.fillStyle = ha(z.color, 0.2);
          ctx.fill();
          if (s.visual === 'meteor' || s.visual === 'fire') {
            // fallender Brocken
            const h = (1 - k) * 220;
            ctx.beginPath();
            ctx.arc(z.x + (1 - k) * 60, z.y - h, s.visual === 'meteor' ? 16 : 8, 0, TAU);
            ctx.fillStyle = '#ff7a1a';
            ctx.fill();
          }
          continue;
        }
        switch (s.visual) {
          case 'whirl':
            for (let k = 0; k < 3; k++) {
              ctx.beginPath();
              ctx.arc(z.x, z.y, r * (0.55 + k * 0.2), t * 12 + k * 2, t * 12 + k * 2 + 1.6);
              ctx.lineWidth = 4;
              ctx.strokeStyle = ha(z.color, 0.75 - k * 0.2);
              ctx.stroke();
            }
            break;
          case 'void': {
            const grad = 0.35 + 0.1 * Math.sin(t * 6);
            ctx.beginPath();
            ctx.arc(z.x, z.y, r, 0, TAU);
            ctx.fillStyle = `rgba(30, 10, 60, ${grad})`;
            ctx.fill();
            for (let k = 0; k < 4; k++) {
              ctx.beginPath();
              ctx.arc(z.x, z.y, r * (0.3 + k * 0.17), -t * 4 + k, -t * 4 + k + 2.2);
              ctx.lineWidth = 3;
              ctx.strokeStyle = ha(z.color, 0.8);
              ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(z.x, z.y, 14, 0, TAU);
            ctx.fillStyle = '#000000';
            ctx.fill();
            break;
          }
          case 'arrows':
            ctx.beginPath();
            ctx.arc(z.x, z.y, r, 0, TAU);
            ctx.fillStyle = ha(z.color, 0.1);
            ctx.fill();
            ctx.strokeStyle = ha(z.color, 0.9);
            ctx.lineWidth = 2;
            for (let k = 0; k < 10; k++) {
              const a = Math.random() * TAU;
              const d = r * Math.sqrt(Math.random());
              const ax = z.x + Math.cos(a) * d;
              const ay = z.y + Math.sin(a) * d;
              ctx.beginPath();
              ctx.moveTo(ax - 4, ay - 14);
              ctx.lineTo(ax, ay);
              ctx.stroke();
            }
            break;
          case 'curse': {
            // Fluchfeld: dunkler Kreis mit kreisenden Runen
            ctx.beginPath();
            ctx.arc(z.x, z.y, r, 0, TAU);
            ctx.fillStyle = `rgba(20, 10, 40, ${0.35 + 0.08 * Math.sin(t * 5)})`;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = ha(z.color, 0.8);
            ctx.stroke();
            ctx.fillStyle = ha('#8f6bff', 0.85);
            for (let k = 0; k < 6; k++) {
              const a = t * 0.8 + (TAU * k) / 6;
              const rx = z.x + Math.cos(a) * r * 0.75;
              const ry = z.y + Math.sin(a) * r * 0.75;
              ctx.fillRect(rx - 2, ry - 5, 4, 10);
              ctx.fillRect(rx - 5, ry - 1, 10, 2);
            }
            break;
          }
          case 'net': {
            // Fangnetz: Netzmaschen über dem Gebiet
            ctx.beginPath();
            ctx.arc(z.x, z.y, r, 0, TAU);
            ctx.fillStyle = ha(z.color, 0.12);
            ctx.fill();
            ctx.save();
            ctx.clip();
            ctx.strokeStyle = ha(z.color, 0.7);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let k = -r; k <= r; k += 18) {
              ctx.moveTo(z.x + k - r, z.y - r);
              ctx.lineTo(z.x + k + r, z.y + r);
              ctx.moveTo(z.x + k + r, z.y - r);
              ctx.lineTo(z.x + k - r, z.y + r);
            }
            ctx.stroke();
            ctx.restore();
            ctx.lineWidth = 2;
            ctx.strokeStyle = ha(z.color, 0.9);
            ctx.beginPath();
            ctx.arc(z.x, z.y, r, 0, TAU);
            ctx.stroke();
            break;
          }
          default:
            ctx.beginPath();
            ctx.arc(z.x, z.y, r, 0, TAU);
            ctx.fillStyle = ha(z.color, 0.15);
            ctx.fill();
        }
      }
    }

    renderTop(ctx) {
      const p = this.player;
      const ha = G.enemyVisuals.hexAlpha;
      const t = performance.now() / 1000;

      // Stärkungen als Aura
      for (let i = 0; i < this.buffs.length; i++) {
        const b = this.buffs[i];
        ctx.beginPath();
        ctx.arc(p.x, p.y - p.renderLift, p.radius + 10 + i * 5 + Math.sin(t * 6) * 2, 0, TAU);
        ctx.lineWidth = 3;
        ctx.strokeStyle = ha(b.color, 0.8);
        ctx.stroke();
      }

      // Strahl
      if (this.beam) {
        const s = this.beam.stats;
        const x2 = p.x + Math.cos(p.aimAngle) * s.length;
        const y2 = p.y + Math.sin(p.aimAngle) * s.length;
        ctx.lineCap = 'round';
        ctx.lineWidth = s.width;
        ctx.strokeStyle = ha(this.beam.color, 0.35);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.lineWidth = s.width * 0.35;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }

      const fx = this.fx.active;
      for (let i = 0; i < fx.length; i++) {
        const f = fx[i];
        const k = f.time / f.duration;
        ctx.globalAlpha = 1 - k;
        if (f.kind === 'ring') {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * (0.3 + 0.7 * k), 0, TAU);
          ctx.fillStyle = ha(f.color, 0.25);
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = f.color;
          ctx.stroke();
        } else if (f.kind === 'slash') {
          ctx.beginPath();
          ctx.moveTo(f.x, f.y);
          ctx.arc(f.x, f.y, f.radius, f.angle - f.arc / 2, f.angle + f.arc / 2);
          ctx.closePath();
          ctx.fillStyle = ha(f.color, 0.3);
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = f.color;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, f.angle - f.arc / 2, f.angle + f.arc / 2);
          ctx.stroke();
        } else if (f.kind === 'chain' && f.pointCount > 1) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = f.color;
          ctx.beginPath();
          ctx.moveTo(f.points[0], f.points[1]);
          for (let j = 1; j < f.pointCount; j++) {
            const ax = f.points[(j - 1) * 2];
            const ay = f.points[(j - 1) * 2 + 1];
            const bx = f.points[j * 2];
            const by = f.points[j * 2 + 1];
            // Zickzack zwischen zwei Punkten
            for (let s = 1; s <= 4; s++) {
              const u = s / 4;
              const jitter = s < 4 ? (Math.random() - 0.5) * 18 : 0;
              ctx.lineTo(ax + (bx - ax) * u + jitter, ay + (by - ay) * u + jitter);
            }
          }
          ctx.stroke();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          // Verzweigungen: kurze Seitenäste an jedem Sprung
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = f.color;
          ctx.beginPath();
          for (let j = 1; j < f.pointCount; j++) {
            const ax = f.points[(j - 1) * 2];
            const ay = f.points[(j - 1) * 2 + 1];
            const bx = f.points[j * 2];
            const by = f.points[j * 2 + 1];
            const mx = (ax + bx) / 2;
            const my = (ay + by) / 2;
            for (let b = 0; b < 2; b++) {
              const a = Math.atan2(by - ay, bx - ax) + (b ? 0.9 : -0.9) + (Math.random() - 0.5) * 0.6;
              const len = 14 + Math.random() * 18;
              ctx.moveTo(mx, my);
              const kx = mx + Math.cos(a) * len * 0.5 + (Math.random() - 0.5) * 8;
              const ky = my + Math.sin(a) * len * 0.5 + (Math.random() - 0.5) * 8;
              ctx.lineTo(kx, ky);
              ctx.lineTo(mx + Math.cos(a) * len, my + Math.sin(a) * len);
            }
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  G.AbilitySystem = AbilitySystem;
})();
