// Kampfsystem: führt Angriffe aus, bewegt Spieler-Projektile, prüft Treffer, würfelt Krits,
// wendet Zustandseffekte an. Stellt Treffer-Helfer für Fähigkeiten bereit (Fläche, Bogen, Linie).
//
// Ziele (Übungspuppen, Monster) brauchen: x, y, radius, isAlive(), takeDamage(amount);
// optional maxHp/hp (für Hinrichtung) und applyStatus(effects).
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  const DOT_KINDS = ['burn', 'poison', 'bleed'];
  // Talentwerte je Zustand (vorberechnet, keine Zeichenketten pro Treffer)
  const DOT_KEYS = {
    burn: { damage: 'burnDamage', duration: 'burnDuration', stacks: 'burnStacks' },
    poison: { damage: 'poisonDamage', duration: 'poisonDuration', stacks: 'poisonStacks' },
    bleed: { damage: 'bleedDamage', duration: 'bleedDuration', stacks: 'bleedStacks' },
  };

  const EXPLOSION_COLORS = {
    magicBolt: '#7fe3ff',
    fireball: '#ff9a3a',
    shadowOrb: '#9b59ff',
    explosiveArrow: '#ff7a3a',
    poisonArrow: '#7ddc3a',
    frostArrow: '#9fe0ff',
    shadowBolt: '#8f6bff',
    shadowBlade: '#8f6bff',
    soulSpear: '#6fd3ff',
  };

  class CombatSystem {
    constructor(cfg, world) {
      this.world = world;
      this.player = null;                 // für Lebensraub (setPlayer)
      this.targets = [];                  // feste Ziele (Übungspuppen) – werden hier aktualisiert
      this.targetGroups = [this.targets]; // + Live-Listen anderer Systeme (z. B. Gegner-Pool)
      this.projectiles = new G.Pool(() => new G.Projectile(), 64, cfg.maxProjectiles);
      this.effects = new G.Pool(
        () => ({ kind: '', x: 0, y: 0, radius: 0, time: 0, duration: 0, color: '' }),
        16,
        cfg.maxEffects
      );
      this.damageNumbers = new G.DamageNumbers(cfg.maxDamageNumbers);
      // Wiederverwendetes Optionsobjekt für Normalangriffe (keine Allokation pro Angriff)
      this._basicOpts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, source: 'basic' };
      this.talentFx = null; // optional: G.TalentEffectSystem (Talent-Schaden und -Auslöser)
      this.onTrail = null;  // (trailSpec, x, y) – Bodenspur von Geschossen (Talente)
      this.onImpact = null; // ({ spec, x, y, damage, dirX, dirY, target }) – Wirkung beim Aufprall (Talente)
      // Schaden aus passiven Item-Effekten löst selbst keine weiteren Effekte aus (noProc)
      this._procOpts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, noProc: true };
      // Optionale Anzeige-Helfer (Partikel, Klang, Bildschirmwackeln) – ohne sie läuft alles gleich
      this.particles = null;
      this.audio = null;
      this.camera = null;
      this._hitSoundsThisTick = 0;
    }

    // Einschlag-Partikel eines Elements
    _impact(element, x, y, count, dir) {
      const P = this.particles;
      if (!P || !G.effectData) return;
      const el = G.effectData.elements[element || 'physical'] || G.effectData.elements.physical;
      P.burst(el.impact, x, y, count, null, dir, dir === undefined ? undefined : 1.6);
      if (el.smoke) P.burst(el.smoke, x, y, Math.ceil(count / 3));
      if (element === 'ice') P.burst('frost', x, y, Math.ceil(count / 3));
    }

    setPlayer(player) {
      this.player = player;
    }

    addTarget(target) {
      this.targets.push(target);
    }

    // Live-Liste, die ein anderes System verwaltet (wird nur gelesen, nicht aktualisiert)
    addTargetGroup(list) {
      this.targetGroups.push(list);
    }

    // Entfernt alles Fliegende (z. B. nach Laden/Import), Ziele bleiben.
    clearTransient() {
      this.projectiles.releaseAll();
      this.effects.releaseAll();
      this.damageNumbers.clear();
    }

    showText(x, y, text, style) {
      this.damageNumbers.spawn(x, y, text, style);
    }

    // ---------- Normalangriff ----------

    // Wird vom Spieler aufgerufen, wenn ein Angriff ausgelöst wird.
    // Richtung = player.aimAngle (zeigt exakt auf den Mauspunkt in Weltkoordinaten).
    performAttack(player) {
      const attack = player.getBasicAttack();
      const damage = attack.damage * player.getDamageMultiplier();
      const opts = this._basicOpts;
      opts.critChance = player.getCritChance() + (attack.critBonus || 0);
      opts.critMultiplier = player.getCritMultiplier();
      opts.guaranteedCrit = player.consumeNextAttackCrit();
      // Talent „Hinterhalt“: der garantierte Krit nach einem Ausweichschritt trifft stärker
      opts.extraCritMult = opts.guaranteedCrit ? player.consumeNextAttackCritBonus() : 0;
      opts.effects = attack.effects || null;
      // Element der angelegten Waffe färbt den Normalangriff (z. B. Vulkan-Stab → Feuer)
      opts.element = player.getWeaponElement ? player.getWeaponElement() : null;
      if (this.audio) this.audio.play('attack_' + player.classId);

      if (attack.type === 'projectile') {
        this.fireProjectiles(attack.projectile, player, player.aimAngle, attack.count || 1, attack.spread || 0, damage, attack.damageType, opts);
      } else if (attack.type === 'melee') {
        this.hitArc(player.x, player.y, player.aimAngle, attack.range, (attack.arcDegrees * DEG) / 2, damage, opts);
        // Schwungspur in Waffenfarbe
        if (this.particles && opts.element && opts.element !== 'physical') {
          const el = G.effectData.elements[opts.element];
          for (let k = 0; k < 4; k++) {
            const a = player.aimAngle + ((k - 1.5) / 1.5) * (attack.arcDegrees * DEG) * 0.4;
            this.particles.emit(el.impact, player.x + Math.cos(a) * attack.range * 0.8, player.y + Math.sin(a) * attack.range * 0.8, null, a, 0.5);
          }
        }
      }
      if (this.talentFx) this.talentFx.onBasicAttack(); // z. B. „jeder 3. Normalangriff“
    }

    // Fächer aus count Geschossen um angle; Startpunkt auf der Linie Spieler → Ziel
    fireProjectiles(spec, player, angle, count, spreadDeg, damage, damageType, opts) {
      const spread = spreadDeg * DEG;
      const offset = player.radius + 4;
      for (let k = 0; k < count; k++) {
        const a = count > 1 ? angle - spread / 2 + (spread * k) / (count - 1) : angle;
        const p = this.projectiles.acquire();
        if (!p) return;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        p.launch(spec, player.x + dx * offset, player.y + dy * offset, dx, dy, damage, damageType, opts);
      }
    }

    // ---------- Schaden ----------

    // opts: { critChance, critMultiplier, guaranteedCrit?, extraCritMult?, effects?,
    //         executeThreshold?, executeMultiplier? }. Gibt den Schaden zurück.
    dealDamage(target, baseDamage, opts) {
      // Talente: bedingter Schaden/Krit (z. B. gegen Elite, Fähigkeitsschaden, Stapel) – nur eigene Treffer
      const talentHit = !opts.noProc && this.talentFx;
      const critBonus = talentHit ? this.talentFx.critBonus(target, opts) : 0;
      const crit = !!opts.guaranteedCrit || Math.random() < opts.critChance + critBonus;
      let mult = crit ? opts.critMultiplier + (opts.extraCritMult || 0) : 1;
      if (talentHit) mult *= this.talentFx.damageFactor(target, opts);
      else if (this.talentFx && opts.source === 'ally') mult *= this.talentFx.allyDamageFactor(target, opts); // Talente für Verbündete
      if (target.markTaken !== undefined && target.markTaken !== 1) mult *= target.markTaken; // Markierungen (alle Quellen)
      const executing = opts.executeThreshold > 0 && target.maxHp > 0 && target.hp / target.maxHp <= opts.executeThreshold;
      if (executing) mult *= opts.executeMultiplier;
      const amount = Math.round(baseDamage * mult);
      const wasAlive = target.isAlive();
      target.lastHitSplash = !!opts.splash;
      target.takeDamage(amount);
      if (opts.effects && target.applyStatus && target.isAlive()) this.applyStatusFromPlayer(target, opts.effects, opts);
      this.damageNumbers.spawn(target.x, target.y - target.radius - 6, crit || executing ? `${amount}!` : String(amount), crit || executing ? 'crit' : 'normal');
      const pl = this.player;
      // Treffer-Feedback: Aufblitzen (takeDamage), leichter Rückschlag, Partikel, Klang
      // Rückschlag: Fähigkeiten können ihn verstärken (opts.knockback, z. B. Herrscherhand)
      // Talent-Treffer (noProc) stoßen nur zurück, wenn sie es ausdrücklich angeben (z. B. Schildschlag); Verbündete nie
      if (pl && target.knockback && (!opts.noProc || (opts.knockback && opts.source === 'talent'))) target.knockback(pl.x, pl.y, opts.knockback || (crit ? 220 : 120));
      if (this.particles) {
        const dir = pl ? Math.atan2(target.y - pl.y, target.x - pl.x) : undefined;
        this._impact(opts.element, target.x, target.y, crit ? 6 : 3, dir);
      }
      if (this.audio && this._hitSoundsThisTick < 2) {
        this._hitSoundsThisTick++;
        this.audio.play(crit ? 'crit' : 'hit');
      }
      if (crit && this.camera && amount >= (target.maxHp || Infinity) * 0.25) this.camera.shake(0.12);
      const killed = wasAlive && !target.isAlive();
      if (pl && !opts.noProc) {
        // Lebensraub nur aus eigenen Treffern (Patch 0.2: nicht mehr aus Schaden von Verbündeten/Folgeeffekten)
        const ls = pl.getLifesteal();
        if (ls > 0) pl.heal(amount * ls);
        if (pl.equipment) this._itemProcs(target, amount, crit, killed);
      }
      if (talentHit) this.talentFx.onHit(target, amount, crit, killed, opts);
      else if (this.talentFx && opts.source === 'ally') this.talentFx.onAllyHit(target, amount, crit, killed, opts);
      return amount;
    }

    // Zustände aus Angriffen des Spielers und seiner Verbündeten: Schaden über Zeit wächst mit dem
    // Spielerschaden (Patch 0.2) und mit Talenten; Dauer ebenfalls über Talente. Keine Allokation (Zwischenspeicher).
    applyStatusFromPlayer(target, effects, opts) {
      const pl = this.player;
      if (!pl || !pl.classDef) {
        target.applyStatus(effects, opts && opts.element);
        return;
      }
      const s = this._statusScratch || (this._statusScratch = {
        burn: { dps: 0, duration: 0, stacks: 0 }, poison: { dps: 0, duration: 0, stacks: 0 }, bleed: { dps: 0, duration: 0, stacks: 0 },
        slow: { factor: 1, duration: 0 }, stun: { duration: 0, freeze: false }, mark: null,
      });
      const out = this._statusOut || (this._statusOut = {});
      for (const k in out) out[k] = undefined;
      const dmg = pl.getDamageMultiplier();
      const dot = pl._talent('dotDamage');
      for (let i = 0; i < DOT_KINDS.length; i++) {
        const k = DOT_KINDS[i];
        const e = effects[k];
        if (!e) continue;
        const keys = DOT_KEYS[k];
        const o = s[k];
        o.dps = e.dps * dmg * (1 + dot + pl._talent(keys.damage));
        o.duration = e.duration * (1 + pl._talent(keys.duration));
        o.stacks = Math.max(e.stacks || 0, pl._talent(keys.stacks));
        out[k] = o;
      }
      if (effects.slow) {
        s.slow.factor = Math.max(0.05, effects.slow.factor * (1 - pl._talent('slowStrength')));
        s.slow.duration = effects.slow.duration * (1 + pl._talent('slowDuration'));
        out.slow = s.slow;
      }
      // Talent „Lähmgift“: Gift verlangsamt zusätzlich
      const ps = out.poison ? pl._talent('poisonSlow') : 0;
      if (ps > 0 && !out.slow) {
        s.slow.factor = Math.max(0.05, 1 - ps);
        s.slow.duration = out.poison.duration;
        out.slow = s.slow;
      }
      if (effects.stun) {
        s.stun.duration = effects.stun.duration * (1 + pl._talent('stunDuration'));
        s.stun.freeze = !!effects.stun.freeze;
        out.stun = s.stun;
      }
      if (effects.mark) {
        // Talent „Fluchkunde“: Markierungen/Flüche halten länger
        const md = pl._talent('markDuration');
        if (md) {
          const m = s.mark || (s.mark = { id: '', duration: 0, taken: 1, dealt: 1, color: '' });
          Object.assign(m, effects.mark);
          m.duration = effects.mark.duration * (1 + md);
          out.mark = m;
        } else {
          out.mark = effects.mark;
        }
      }
      target.applyStatus(out, opts && opts.element);
      if (this.talentFx && target.isAlive()) this.talentFx.onStatusApplied(target, out, opts);
    }

    // Passive Effekte der MIMO-Items
    _itemProcs(target, amount, crit, killed) {
      const pl = this.player;
      const P = G.itemData.passives;
      if (pl.hasPassive('starfall') && Math.random() < P.starfall.chance) {
        this.spawnEffect('explosion', target.x, target.y, P.starfall.radius, 0.4, '#ffe14a');
        this.hitArea(target.x, target.y, P.starfall.radius, amount * P.starfall.damage, this._procOpts);
      }
      if (crit && pl.hasPassive('bigBang') && Math.random() < P.bigBang.chance) {
        this.spawnEffect('explosion', target.x, target.y, P.bigBang.radius, 0.5, '#ff7ad9');
        this.hitArea(target.x, target.y, P.bigBang.radius, amount * P.bigBang.damage, this._procOpts);
      }
      if (killed && pl.hasPassive('prism')) {
        pl.heal(pl.maxHp * P.prism.heal);
        pl.restoreMana(P.prism.mana);
      }
    }

    // Alle Ziele im Kreis. Gibt die Anzahl getöteter Ziele zurück.
    hitArea(x, y, radius, damage, opts) {
      let kills = 0;
      for (let g = 0; g < this.targetGroups.length; g++) {
        const group = this.targetGroups[g];
        for (let i = 0; i < group.length; i++) {
          const t = group[i];
          if (!t.isAlive()) continue;
          const dx = t.x - x;
          const dy = t.y - y;
          const r = radius + t.radius;
          if (dx * dx + dy * dy > r * r) continue;
          this.dealDamage(t, damage, opts);
          if (!t.isAlive()) kills++;
        }
      }
      return kills;
    }

    // Alle Ziele im Kreisbogen (halfArc in Bogenmaß). Gibt die Anzahl getöteter Ziele zurück.
    hitArc(x, y, angle, range, halfArc, damage, opts) {
      let kills = 0;
      for (let g = 0; g < this.targetGroups.length; g++) {
        const group = this.targetGroups[g];
        for (let i = 0; i < group.length; i++) {
          const t = group[i];
          if (!t.isAlive()) continue;
          const dx = t.x - x;
          const dy = t.y - y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist - t.radius > range) continue;
          // Ziele, die den Spieler berühren, werden immer getroffen; sonst Winkel prüfen
          // (mit Zuschlag für den Zielradius, damit Ränder des Bogens fair sind).
          if (dist > t.radius) {
            const diff = Math.abs(G.classVisuals.normalizeAngle(Math.atan2(dy, dx) - angle));
            if (diff > halfArc + Math.asin(t.radius / dist)) continue;
          }
          this.dealDamage(t, damage, opts);
          if (!t.isAlive()) kills++;
        }
      }
      return kills;
    }

    // Alle Ziele entlang einer Linie mit Breite width. Gibt die Anzahl getöteter Ziele zurück.
    hitLine(x1, y1, x2, y2, width, damage, opts) {
      let kills = 0;
      const sx = x2 - x1;
      const sy = y2 - y1;
      const len2 = sx * sx + sy * sy;
      for (let g = 0; g < this.targetGroups.length; g++) {
        const group = this.targetGroups[g];
        for (let i = 0; i < group.length; i++) {
          const t = group[i];
          if (!t.isAlive()) continue;
          let u = len2 > 0 ? ((t.x - x1) * sx + (t.y - y1) * sy) / len2 : 0;
          if (u < 0) u = 0;
          else if (u > 1) u = 1;
          const cx = x1 + sx * u - t.x;
          const cy = y1 + sy * u - t.y;
          const r = width / 2 + t.radius;
          if (cx * cx + cy * cy > r * r) continue;
          this.dealDamage(t, damage, opts);
          if (!t.isAlive()) kills++;
        }
      }
      return kills;
    }

    // Nächstes lebendes Ziel zu (x, y) innerhalb maxDist, das nicht in exclude steht
    nearestTarget(x, y, maxDist, exclude) {
      let best = null;
      let bestD = maxDist * maxDist;
      for (let g = 0; g < this.targetGroups.length; g++) {
        const group = this.targetGroups[g];
        for (let i = 0; i < group.length; i++) {
          const t = group[i];
          if (!t.isAlive() || (exclude && exclude.includes(t))) continue;
          const dx = t.x - x;
          const dy = t.y - y;
          const d = dx * dx + dy * dy;
          if (d <= bestD) {
            bestD = d;
            best = t;
          }
        }
      }
      return best;
    }

    spawnEffect(kind, x, y, radius, duration, color) {
      const e = this.effects.acquire();
      if (!e) return;
      e.kind = kind;
      e.x = x;
      e.y = y;
      e.radius = radius;
      e.time = 0;
      e.duration = duration;
      e.color = color || '#fff3c4';
      if (kind === 'explosion') {
        // Explosion: Druckwelle (zweiter, schnellerer Ring) + Trümmer + Klang
        const w = this.effects.acquire();
        if (w) {
          w.kind = 'shockwave';
          w.x = x;
          w.y = y;
          w.radius = radius * 1.6;
          w.time = 0;
          w.duration = duration * 1.2;
          w.color = '#ffffff';
        }
        if (this.particles) {
          this.particles.burst('spark', x, y, 6, e.color);
          this.particles.burst('smoke', x, y, 3);
        }
        if (this.audio) this.audio.play('explosion', 0.6);
      }
    }

    // Zielsuchende Geschosse (Talente): drehen sich zum nächsten Ziel in der Nähe (homing = Drehrate in rad/s)
    _steer(p, dt) {
      const t = this.nearestTarget(p.x, p.y, 450, p.hitList.length ? p.hitList : null);
      if (!t) return;
      const want = Math.atan2(t.y - p.y, t.x - p.x);
      const cur = Math.atan2(p.dirY, p.dirX);
      let diff = want - cur;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      const step = Math.max(-p.homing * dt, Math.min(p.homing * dt, diff));
      p.dirX = Math.cos(cur + step);
      p.dirY = Math.sin(cur + step);
    }

    // Erstes noch nicht getroffene Ziel auf dem Weg des Projektils in diesem Tick (Strecken-Test,
    // damit schnelle Pfeile nicht durch kleine Ziele "durchtunneln").
    _findProjectileHit(p) {
      const segX = p.x - p.prevX;
      const segY = p.y - p.prevY;
      const segLenSq = segX * segX + segY * segY;
      for (let g = 0; g < this.targetGroups.length; g++) {
        const group = this.targetGroups[g];
        for (let i = 0; i < group.length; i++) {
          const t = group[i];
          if (!t.isAlive() || (p.hitList.length > 0 && p.hitList.includes(t))) continue;
          let u = segLenSq > 0 ? ((t.x - p.prevX) * segX + (t.y - p.prevY) * segY) / segLenSq : 0;
          if (u < 0) u = 0;
          else if (u > 1) u = 1;
          const cx = p.prevX + segX * u - t.x;
          const cy = p.prevY + segY * u - t.y;
          const r = p.radius + t.radius;
          if (cx * cx + cy * cy <= r * r) return t;
        }
      }
      return null;
    }

    update(dt) {
      this._hitSoundsThisTick = 0;
      const list = this.projectiles.active;
      const P = this.particles;
      const impacts = this._impactQueue || (this._impactQueue = []);
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        if (p.homing > 0) this._steer(p, dt);
        const alive = p.update(dt);
        // Talente: Bodenspur (z. B. brennender Boden hinter dem Feuerball)
        if (p.trail && this.onTrail) {
          p.trailDist += p.speed * dt;
          if (p.trailDist >= p.trail.every) {
            p.trailDist = 0;
            this.onTrail(p.trail, p.x, p.y);
          }
        }
        // Flugspur je Element (Glut, Frost, Funken, Regenbogen …)
        if (P && p.element) {
          p.trailTimer -= dt;
          if (p.trailTimer <= 0) {
            p.trailTimer = 0.035;
            const el = G.effectData.elements[p.element];
            if (el && el.trail) P.emit(el.trail, p.x - p.dirX * 6, p.y - p.dirY * 6, null, Math.atan2(-p.dirY, -p.dirX), 1.4);
          }
        }
        const target = this._findProjectileHit(p);
        if (target) {
          if (p.splashRadius > 0) {
            this.hitArea(p.x, p.y, p.splashRadius, p.damage, p);
            this.spawnEffect('explosion', p.x, p.y, p.splashRadius, 0.3, EXPLOSION_COLORS[p.kind] || '#fff3c4');
          } else {
            this.dealDamage(target, p.damage, p);
            this.spawnEffect('spark', p.x, p.y, 10, 0.15, p.element && G.effectData && G.effectData.elements[p.element] && p.element !== 'rainbow' ? G.effectData.elements[p.element].color : undefined);
          }
          p.hitList.push(target);
          // Talente: Wirkung beim ersten Aufprall (Splitter, Giftwolke …) – nach der Schleife ausführen
          if (p.onImpact && this.onImpact) {
            impacts.push({ spec: p.onImpact, x: p.x, y: p.y, damage: p.damage, dirX: p.dirX, dirY: p.dirY, target });
            p.onImpact = null;
          }
          if (p.pierce === 0) {
            this.projectiles.releaseAt(i);
            continue;
          }
          if (p.pierce > 0) p.pierce--;
        }
        const outside = p.x < 0 || p.y < 0 || p.x > this.world.width || p.y > this.world.height;
        if (!alive || outside) {
          if (p.kind === 'magicBolt') this.spawnEffect('fizzle', p.x, p.y, 14, 0.2, '#b9a3ff');
          this.projectiles.releaseAt(i);
        }
      }
      for (let k = 0; k < impacts.length; k++) this.onImpact(impacts[k]);
      impacts.length = 0;

      const effects = this.effects.active;
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i];
        e.time += dt;
        if (e.time >= e.duration) this.effects.releaseAt(i);
      }

      for (let i = 0; i < this.targets.length; i++) this.targets[i].update(dt);
      this.damageNumbers.update(dt);
    }

    // Unter dem Spieler: Ziele
    renderTargets(ctx) {
      for (let i = 0; i < this.targets.length; i++) this.targets[i].render(ctx);
    }

    // Über dem Spieler: Projektile, Effekte, Zahlen
    renderEffects(ctx, alpha) {
      const list = this.projectiles.active;
      for (let i = 0; i < list.length; i++) list[i].render(ctx, alpha);

      const effects = this.effects.active;
      for (let i = 0; i < effects.length; i++) {
        const e = effects[i];
        const t = e.time / e.duration;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (0.4 + 0.6 * t), 0, TAU);
        if (e.kind === 'explosion') {
          ctx.fillStyle = G.enemyVisuals ? G.enemyVisuals.hexAlpha(e.color, 0.35) : 'rgba(140, 100, 255, 0.35)';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = e.color;
          ctx.stroke();
        } else if (e.kind === 'shockwave') {
          ctx.globalAlpha = (1 - t) * 0.6;
          ctx.lineWidth = 2 + 4 * (1 - t);
          ctx.strokeStyle = e.color;
          ctx.stroke();
        } else {
          ctx.lineWidth = 2;
          ctx.strokeStyle = e.color;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      this.damageNumbers.render(ctx);
    }
  }

  G.CombatSystem = CombatSystem;
})();
