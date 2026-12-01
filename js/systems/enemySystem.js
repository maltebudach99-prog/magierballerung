// Gegnersystem: Gegner (gepoolt), feindliche Geschosse, Boden-Flächenangriffe, Effekte,
// Belohnungen beim Tod. Die Entscheidungen der Gegner trifft js/systems/enemyAI.js.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  const HARD_CAP = 120;           // absolute Obergrenze (inkl. Beschwörungen)
  const PROJECTILE_DISTANCE = 900; // so weit fliegen feindliche Geschosse

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  class EnemySystem {
    // callbacks: onKilled(enemy), onBossEnrage(enemy), onBossDefeated(enemy)
    // showText(x, y, text, style): optional, für Schaden-über-Zeit-Zahlen
    // itemDropper: optional, ItemGenerator (rollDrops) für Item-Drops
    constructor({ world, player, progression, pickups, callbacks, showText, itemDropper }) {
      this.world = world;
      this.player = player;
      this.progression = progression;
      this.pickups = pickups;
      this.callbacks = callbacks || {};
      this.showText = showText || null;
      this.itemDropper = itemDropper || null;
      this.dropBonusProvider = null; // () => { chance, rarity } – z. B. vom Begleiter
      this.materialDropper = null;   // (gegnerDef) => [{ id, count }] – Crafting-Materialien
      this.maxAlive = 18;
      this.featured = null; // Boss oder Mini-Boss mit großem Lebensbalken
      this.particles = null; // optional: G.ParticleSystem (nur Anzeige)
      this.audio = null;     // optional: G.AudioSystem
      this.camera = null;    // optional: Bildschirmwackeln
      this.allies = null;    // optional: G.SummonSystem – Gegner greifen auch Verbündete an (Patch 0.3)

      this.pool = new G.Pool(() => new G.Enemy(), 32, HARD_CAP);
      this.hostile = new G.Pool(
        () => ({ kind: '', color: '', x: 0, y: 0, prevX: 0, prevY: 0, vx: 0, vy: 0, angle: 0, radius: 0, damage: 0, effect: null, life: 0 }),
        64,
        400
      );
      this.groundAoes = new G.Pool(
        () => ({ x: 0, y: 0, radius: 0, delay: 0, time: 0, damage: 0, effect: null }),
        8,
        48
      );
      this.effects = new G.Pool(
        () => ({ kind: '', x: 0, y: 0, radius: 0, time: 0, duration: 0, color: '' }),
        16,
        96
      );
    }

    get enemies() {
      return this.pool.active;
    }

    aliveCount() {
      return this.pool.active.length;
    }

    canSpawnMore() {
      return this.pool.active.length < this.maxAlive;
    }

    // ---------- Erzeugen ----------

    spawnEnemy(id, x, y, scaling, options) {
      const def = G.enemies[id];
      if (!def) throw new Error(`Unbekannter Gegnertyp: ${id}`);
      const e = this.pool.acquire();
      if (!e) return null;
      const isBossLike = def.category === 'boss' || def.category === 'miniboss';
      // Bosse/Mini-Bosse: eigenes Leben-Wachstum und Schaden ohne den Grundschaden-Faktor der Standardgegner
      const s = isBossLike && scaling.bossHpMult ? { hpMult: scaling.bossHpMult, damageMult: scaling.bossDamageMult || scaling.damageMult, rewardMult: scaling.rewardMult, itemLevel: scaling.itemLevel, rarityBoost: scaling.rarityBoost } : scaling;
      e.spawn(def, x, y, s, options);
      if (isBossLike) this.featured = e;
      if (this.particles) this.particles.burst('spawn', x, y, isBossLike ? 30 : 8, def.visual.aura || null);
      if (def.category === 'boss') {
        if (this.audio) this.audio.play('bossAppear');
        if (this.camera) this.camera.shake(0.6);
        if (this.callbacks.onBossSpawn) this.callbacks.onBossSpawn(e);
      }
      return e;
    }

    countMinions(ownerSerial) {
      let n = 0;
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) if (list[i].alive && list[i].ownerSerial === ownerSerial) n++;
      return n;
    }

    spawnHostile(x, y, angle, spec, damage, effect) {
      const h = this.hostile.acquire();
      if (!h) return;
      h.kind = spec.kind;
      h.color = spec.color;
      h.x = h.prevX = x;
      h.y = h.prevY = y;
      h.angle = angle;
      h.vx = Math.cos(angle) * spec.speed;
      h.vy = Math.sin(angle) * spec.speed;
      h.radius = spec.radius;
      h.damage = damage;
      h.effect = effect;
      h.life = PROJECTILE_DISTANCE / spec.speed;
    }

    spawnGroundAoe(x, y, radius, delay, damage, effect) {
      const g = this.groundAoes.acquire();
      if (!g) return;
      g.x = Math.max(0, Math.min(this.world.width, x));
      g.y = Math.max(0, Math.min(this.world.height, y));
      g.radius = radius;
      g.delay = delay;
      g.time = 0;
      g.damage = damage;
      g.effect = effect;
    }

    spawnEffect(kind, x, y, radius, duration, color) {
      const fx = this.effects.acquire();
      if (!fx) return;
      fx.kind = kind;
      fx.x = x;
      fx.y = y;
      fx.radius = radius;
      fx.time = 0;
      fx.duration = duration;
      fx.color = color;
    }

    onBossEnrage(e) {
      if (this.callbacks.onBossEnrage) this.callbacks.onBossEnrage(e);
    }

    // ---------- Ziele: Spieler oder Verbündete (Patch 0.3) ----------

    // Aktuelles Ziel des Gegners; neue Wahl alle allies.retarget Sekunden oder wenn das Ziel weg ist.
    // Gewicht = Bedrohung ÷ Abstand (Spieler ×1,5, Verbündeter, der diesen Gegner angreift, ×1,3).
    // Bosse und Mini-Bosse zielen immer auf den Spieler. Unsichtbarer Spieler: normale Gegner nehmen Verbündete.
    targetFor(e, dt) {
      const p = this.player;
      const allies = this.allies;
      const cat = e.def.category;
      if (!allies || cat === 'boss' || cat === 'miniboss' || allies.active.length === 0) {
        e.target = p;
        return p;
      }
      const t = e.target;
      const valid = t === p || (t !== null && t.gen === e.targetGen && t.hpFrac > 0);
      e.retargetTimer -= dt;
      if (valid && e.retargetTimer > 0) return t;
      const A = allies.data.allies;
      e.retargetTimer = A.retarget * (0.8 + Math.random() * 0.4);
      let best = p;
      let bestScore = 0;
      if (!p.dead && !(p.invisibleTime > 0)) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        bestScore = A.playerWeight / Math.max(40, Math.sqrt(dx * dx + dy * dy));
      }
      const list = allies.active;
      const r2 = A.aggroRange * A.aggroRange;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.hpFrac <= 0) continue;
        const dx = s.x - e.x;
        const dy = s.y - e.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        const score = (s.lastTarget === e ? A.attackerWeight : 1) / Math.max(40, Math.sqrt(d2));
        if (score > bestScore) {
          bestScore = score;
          best = s;
        }
      }
      e.target = best;
      e.targetGen = best === p ? 0 : best.gen;
      return best;
    }

    // Schaden an ein Ziel (Spieler oder Verbündeter). Gibt den erlittenen Schaden zurück.
    damageTarget(t, amount, effect, attacker) {
      if (t === this.player) return this.player.takeDamage(amount, effect, attacker);
      return this.allies ? this.allies.damageAlly(t, amount, attacker || null) : 0;
    }

    // Flächenschaden: Spieler und alle Verbündeten im Kreis (Rand des Ziels zählt, Faktor für den Spielerradius)
    hitArea(x, y, radius, amount, effect, attacker, playerRadiusFactor) {
      const p = this.player;
      let dealt = 0;
      const pr = p.radius * (playerRadiusFactor === undefined ? 1 : playerRadiusFactor);
      if (!p.dead && (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) <= (radius + pr) * (radius + pr)) {
        dealt += p.takeDamage(amount, effect, attacker);
      }
      if (this.allies) {
        const list = this.allies.active;
        for (let i = list.length - 1; i >= 0; i--) {
          const s = list[i];
          const r = radius + s.radius * (playerRadiusFactor === undefined ? 1 : playerRadiusFactor);
          if ((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) <= r * r) dealt += this.allies.damageAlly(s, amount, attacker || null);
        }
      }
      return dealt;
    }

    // Erstes berührtes Ziel im Kreis (Spieler zuerst) – z. B. für Ansturm
    touching(x, y, radius) {
      const p = this.player;
      if (!p.dead && (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) <= (radius + p.radius) * (radius + p.radius)) return p;
      if (!this.allies) return null;
      const list = this.allies.active;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const r = radius + s.radius;
        if ((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) <= r * r) return s;
      }
      return null;
    }

    clear() {
      this.pool.releaseAll();
      this.hostile.releaseAll();
      this.groundAoes.releaseAll();
      this.effects.releaseAll();
      this.featured = null;
    }

    // ---------- Tod & Belohnung ----------

    _handleDeath(e) {
      const def = e.def;
      if (e === this.featured) this.featured = null;
      if (!e.noReward) this._grantRewards(e);

      if (def.onDeath && def.onDeath.split) {
        const s = def.onDeath.split;
        for (let k = 0; k < s.count; k++) {
          const ang = (TAU * k) / s.count + Math.random();
          this.spawnEnemy(s.minion, e.x + Math.cos(ang) * 12, e.y + Math.sin(ang) * 12, e.scaling, { summoned: e.summoned });
        }
      }

      if (def.category === 'boss' || def.category === 'miniboss') {
        // Diener des Bosses verschwinden mit ihm (ohne Belohnung)
        const list = this.pool.active;
        for (let i = 0; i < list.length; i++) {
          if (list[i].ownerSerial === e.serial && list[i].alive) {
            list[i].alive = false;
            list[i].noReward = true;
            this.spawnEffect('blink', list[i].x, list[i].y, list[i].radius + 8, 0.3, '#ffffff');
          }
        }
      }

      this.spawnEffect('death', e.x, e.y, e.radius + 6, 0.35, def.visual.body);
      // Zerfall: Trümmer in Körperfarbe + Rauch
      if (this.particles) {
        const big = def.category === 'boss' || def.category === 'miniboss';
        this.particles.burst('debris', e.x, e.y, big ? 30 : 7 + Math.round(e.radius / 4), def.visual.body);
        this.particles.burst('smoke', e.x, e.y, big ? 10 : 2);
        if (big) this.particles.burst('confetti', e.x, e.y, def.category === 'boss' ? 40 : 15);
      }
      if (this.audio) this.audio.play('enemyDeath', def.category === 'boss' ? 1.4 : 1);
      if (def.category === 'boss' && this.camera) this.camera.shake(0.7);
      if (def.category === 'boss' && this.callbacks.onBossDefeated) this.callbacks.onBossDefeated(e);
      if (this.callbacks.onKilled) this.callbacks.onKilled(e);
    }

    _grantRewards(e) {
      const r = e.def.rewards;
      const mult = e.scaling.rewardMult;
      // Beschworene Gegner: wenig XP, keine Beute (verhindert Farmen von Beschwörern)
      if (e.summoned) {
        this.progression.addXp(Math.max(1, Math.round(r.xp * mult * 0.25)));
        return;
      }
      this.progression.addXp(Math.max(1, Math.round(r.xp * mult)));

      if (Math.random() < r.glueglueChance) {
        const total = Math.max(1, Math.round(randInt(r.glueglue[0], r.glueglue[1]) * mult));
        const pieces = e.def.bossReward ? e.def.bossReward.coinShower : 1;
        const per = Math.max(1, Math.floor(total / pieces));
        let rest = total;
        for (let k = 0; k < pieces && rest > 0; k++) {
          const value = k === pieces - 1 ? rest : Math.min(per, rest);
          rest -= value;
          this.pickups.spawn('coin', e.x, e.y, value, pieces > 1 ? 60 + e.radius : 0);
        }
      }
      if (Math.random() < r.healChance) this.pickups.spawn('heal', e.x, e.y, 0, 20);
      if (this.player.maxMana > 0 && Math.random() < r.manaChance) this.pickups.spawn('mana', e.x, e.y, 0, 20);

      if (this.itemDropper) {
        // Boni: Welt (bessere Seltenheit) + Begleiter (mehr/bessere Items)
        const extra = this.dropBonusProvider ? this.dropBonusProvider() : null;
        const bonus = {
          chanceMult: 1 + (extra ? extra.chance : 0),
          rarityBoost: (e.scaling.rarityBoost || 0) + (extra ? extra.rarity : 0),
        };
        const items = this.itemDropper.rollDrops(e.def, e.scaling.itemLevel || 1, this.player.classId, bonus);
        for (let k = 0; k < items.length; k++) this.pickups.spawnItem(items[k], e.x, e.y, items.length > 1 ? 50 : 0);
      }
      if (this.materialDropper) {
        const mats = this.materialDropper(e.def);
        for (let k = 0; k < mats.length; k++) this.pickups.spawnMaterial(mats[k].id, mats[k].count, e.x, e.y, mats.length > 1 ? 40 : 0);
      }

      if (e.def.bossReward && e.def.bossReward.trophy) this.progression.addTrophy(e.def.id);
    }

    // ---------- Update ----------

    update(dt) {
      const list = this.pool.active;
      const W = this.world.width;
      const H = this.world.height;
      const P = this.particles;
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (e.alive) {
          G.enemyAI.update(e, dt, this);
          e.spawnAge += dt;
          if (e.knockX !== 0 || e.knockY !== 0) {
            e.x = Math.max(e.radius, Math.min(W - e.radius, e.x + e.knockX * dt));
            e.y = Math.max(e.radius, Math.min(H - e.radius, e.y + e.knockY * dt));
            const decay = Math.exp(-12 * dt);
            e.knockX *= decay;
            e.knockY *= decay;
            if (Math.abs(e.knockX) + Math.abs(e.knockY) < 2) e.knockX = e.knockY = 0;
          }
          // Elite-/Boss-Aura: aufsteigende Funken
          if (P) {
            const cat = e.def.category;
            if (cat === 'elite') P.maybe(dt * 6, 'aura', e.x + (Math.random() - 0.5) * e.radius * 2, e.y + e.radius * 0.4, '#ffd23f');
            else if (cat === 'miniboss' || cat === 'boss') P.maybe(dt * 10, 'aura', e.x + (Math.random() - 0.5) * e.radius * 2, e.y + e.radius * 0.4, cat === 'boss' ? '#ff5a3a' : '#ff7a3a');
          }
        }
        if (!e.alive) {
          // _handleDeath hängt neue Gegner nur hinten an – e bleibt an Index i
          this._handleDeath(e);
          this.pool.releaseAt(i);
        }
      }
      this._separate();
      this._updateHostile(dt);
      this._updateGroundAoes(dt);

      const fx = this.effects.active;
      for (let i = fx.length - 1; i >= 0; i--) {
        fx[i].time += dt;
        if (fx[i].time >= fx[i].duration) this.effects.releaseAt(i);
      }
    }

    // Gegner schieben sich gegenseitig und vom Spieler weg (keine Stapel)
    _separate() {
      const list = this.pool.active;
      const p = this.player;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (!b.alive) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minD = a.radius + b.radius;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD || d2 < 0.0001) continue;
          const d = Math.sqrt(d2);
          const overlap = minD - d;
          const ma = a.radius * a.radius;
          const mb = b.radius * b.radius;
          const pa = (overlap * mb) / (ma + mb);
          const pb = overlap - pa;
          const nx = dx / d;
          const ny = dy / d;
          if (a.state !== 'charge') {
            a.x -= nx * pa;
            a.y -= ny * pa;
          }
          if (b.state !== 'charge') {
            b.x += nx * pb;
            b.y += ny * pb;
          }
        }
        if (a.state === 'charge') continue;
        const dx = a.x - p.x;
        const dy = a.y - p.y;
        const minD = a.radius + p.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD * minD && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          a.x += (dx / d) * (minD - d);
          a.y += (dy / d) * (minD - d);
        }
      }
    }

    _updateHostile(dt) {
      const list = this.hostile.active;
      const p = this.player;
      const W = this.world.width;
      const H = this.world.height;
      for (let i = list.length - 1; i >= 0; i--) {
        const h = list[i];
        h.prevX = h.x;
        h.prevY = h.y;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.life -= dt;
        if (!p.dead && segmentHitsCircle(h.prevX, h.prevY, h.x, h.y, p.x, p.y, h.radius + p.radius)) {
          p.takeDamage(h.damage, h.effect);
          this.spawnEffect('hit', h.x, h.y, 10, 0.15, h.color);
          this.hostile.releaseAt(i);
          continue;
        }
        // Verbündete fangen Geschosse ebenfalls ab
        const ally = this.allies ? this._allyOnSegment(h) : null;
        if (ally) {
          this.allies.damageAlly(ally, h.damage, null);
          this.spawnEffect('hit', h.x, h.y, 10, 0.15, h.color);
          this.hostile.releaseAt(i);
          continue;
        }
        if (h.life <= 0 || h.x < -50 || h.y < -50 || h.x > W + 50 || h.y > H + 50) this.hostile.releaseAt(i);
      }
    }

    _allyOnSegment(h) {
      const list = this.allies.active;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (segmentHitsCircle(h.prevX, h.prevY, h.x, h.y, s.x, s.y, h.radius + s.radius)) return s;
      }
      return null;
    }

    _updateGroundAoes(dt) {
      const list = this.groundAoes.active;
      for (let i = list.length - 1; i >= 0; i--) {
        const g = list[i];
        g.time += dt;
        if (g.time < g.delay) continue;
        this.hitArea(g.x, g.y, g.radius, g.damage, g.effect, null, 0.5); // Spieler und Verbündete
        this.spawnEffect('slam', g.x, g.y, g.radius, 0.3, '#ff6a3a');
        if (this.particles) this.particles.burst('debris', g.x, g.y, 8, '#8a5a3a');
        if (this.camera && g.radius >= 70) this.camera.shake(0.25); // große Bossangriffe
        this.groundAoes.releaseAt(i);
      }
    }

    // ---------- Darstellung ----------

    render(ctx, alpha, viewX, viewY, viewW, viewH) {
      const margin = 120;
      const x0 = viewX - margin;
      const y0 = viewY - margin;
      const x1 = viewX + viewW + margin;
      const y1 = viewY + viewH + margin;

      // Bodenmarkierungen (unter allem)
      const aoes = this.groundAoes.active;
      for (let i = 0; i < aoes.length; i++) G.enemyVisuals.drawGroundAoe(ctx, aoes[i]);

      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        const x = e.prevX + (e.x - e.prevX) * alpha;
        const y = e.prevY + (e.y - e.prevY) * alpha;
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        G.enemyVisuals.drawTelegraph(ctx, e, x, y);
        G.enemyVisuals.draw(ctx, e, x, y);
        if (e !== this.featured) G.enemyVisuals.drawOverhead(ctx, e, x, y);
      }

      const shots = this.hostile.active;
      for (let i = 0; i < shots.length; i++) {
        const h = shots[i];
        const x = h.prevX + (h.x - h.prevX) * alpha;
        const y = h.prevY + (h.y - h.prevY) * alpha;
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        G.enemyVisuals.drawProjectile(ctx, h, x, y);
      }

      const fx = this.effects.active;
      for (let i = 0; i < fx.length; i++) G.enemyVisuals.drawEffect(ctx, fx[i]);
    }
  }

  function segmentHitsCircle(ax, ay, bx, by, cx, cy, r) {
    const sx = bx - ax;
    const sy = by - ay;
    const len2 = sx * sx + sy * sy;
    let u = len2 > 0 ? ((cx - ax) * sx + (cy - ay) * sy) / len2 : 0;
    if (u < 0) u = 0;
    else if (u > 1) u = 1;
    const dx = ax + sx * u - cx;
    const dy = ay + sy * u - cy;
    return dx * dx + dy * dy <= r * r;
  }

  G.EnemySystem = EnemySystem;
})();
