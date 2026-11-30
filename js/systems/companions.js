// Begleiter: Besitz, aktiver Begleiter, Folgen, Angreifen, Einsammeln, Item-Finden, passive Boni.
// Freischaltung über Shop (Glüglü), Bosse oder Erfolge. Wird gespeichert.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  class CompanionSystem {
    constructor({ data, player, combat, enemySystem, pickups, progression, world }) {
      this.data = data;
      this.player = player;
      this.combat = combat;
      this.enemySystem = enemySystem;
      this.pickups = pickups;
      this.progression = progression;
      this.world = world;
      this.onUnlock = null; // (def, quelle) => void
      this.entity = { x: 0, y: 0, prevX: 0, prevY: 0, radius: data.radius, facing: 0, anim: 0, cooldown: 0, lunge: 0 };
      this._opts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, noProc: true };
      this._collector = { x: 0, y: 0, radius: 0, magnet: 0, types: null };
      this.reset();
    }

    reset() {
      this.owned = {};
      this.activeId = null;
    }

    // ---------- Besitz & Freischaltung ----------

    isOwned(id) {
      return !!this.owned[id];
    }

    active() {
      return this.activeId ? this.data.byId[this.activeId] : null;
    }

    unlockText(def) {
      const u = def.unlock;
      switch (u.type) {
        case 'shop': return `Im Shop für ${u.price.toLocaleString('de-DE')} Glüglü`;
        case 'boss': return `Besiege ${G.enemies[u.bossId].name}`;
        case 'challenge': {
          const c = G.questData.challenges.find((x) => x.id === u.id);
          return `Herausforderung „${c ? c.name : u.id}“ (${c ? c.text : ''})`;
        }
        case 'secret': return 'Geheimer Erfolg';
        default: return '';
      }
    }

    unlock(id, source) {
      if (this.owned[id] || !this.data.byId[id]) return false;
      this.owned[id] = true;
      if (!this.activeId) this.setActive(id);
      if (this.onUnlock) this.onUnlock(this.data.byId[id], source);
      return true;
    }

    // Boss-/Erfolgs-Freischaltungen prüfen (nach Bosssieg, Erfolg, Laden)
    // ctx: { bossKills: {id: n}, challengesDone: {id}, secretsDone: {id} }
    checkUnlocks(ctx) {
      for (const def of this.data.companions) {
        if (this.owned[def.id]) continue;
        const u = def.unlock;
        if (u.type === 'boss' && ctx.bossKills && ctx.bossKills[u.bossId]) this.unlock(def.id, 'boss');
        if (u.type === 'challenge' && ctx.challengesDone && ctx.challengesDone[u.id]) this.unlock(def.id, 'challenge');
        if (u.type === 'secret' && ctx.secretsDone && ctx.secretsDone[u.id]) this.unlock(def.id, 'secret');
      }
    }

    buyError(id) {
      const def = this.data.byId[id];
      if (!def || def.unlock.type !== 'shop') return 'Nicht im Shop erhältlich.';
      if (this.owned[id]) return 'Bereits freigeschaltet.';
      if (this.progression.glueglue < def.unlock.price) return 'Nicht genug Glüglü.';
      return null;
    }

    buy(id) {
      if (this.buyError(id)) return false;
      this.progression.glueglue -= this.data.byId[id].unlock.price;
      this.unlock(id, 'shop');
      return true;
    }

    setActive(id) {
      if (id !== null && !this.owned[id]) return false;
      this.activeId = id;
      this.snapToPlayer();
      if (this.pickups) this.pickups.collectors.length = 0;
      return true;
    }

    snapToPlayer() {
      const e = this.entity;
      e.x = e.prevX = this.player.x - 40;
      e.y = e.prevY = this.player.y + 20;
      e.cooldown = 0.5;
    }

    // ---------- Boni (vom Player abgefragt) ----------

    _passive(key) {
      const def = this.active();
      return def && def.passive && def.passive[key] ? def.passive[key] : 0;
    }

    damageMult() { return 1 + this._passive('damageMult'); }
    moveSpeedMult() { return 1 + this._passive('moveSpeedMult'); }
    critChanceAdd() { return this._passive('critChanceAdd'); }
    armorAdd() { return this._passive('armorAdd'); }
    glueglueMult() { return 1 + this._passive('glueglueMult'); }

    // Bonus für Item-Drops: { chance, rarity }
    dropBonus() {
      const def = this.active();
      return def && def.itemFind ? def.itemFind : { chance: 0, rarity: 0 };
    }

    // ---------- Update ----------

    _nearestEnemy(x, y, range) {
      let best = null;
      let bestD = range * range;
      const list = this.enemySystem.enemies;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (!t.alive) continue;
        const dx = t.x - x;
        const dy = t.y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      return best;
    }

    update(dt) {
      const def = this.active();
      const e = this.entity;
      const p = this.player;
      e.prevX = e.x;
      e.prevY = e.y;
      if (!def || !p.classDef || p.dead) {
        if (this.pickups) this.pickups.collectors.length = 0;
        return;
      }
      e.anim += dt;
      if (e.lunge > 0) e.lunge -= dt;

      const a = def.attack;
      // Nahkampf-Begleiter jagen Gegner in der Nähe des Spielers, sonst folgen alle dem Spieler
      const prey = a.kind === 'melee' ? this._nearestEnemy(p.x, p.y, a.aggro || 280) : null;
      let tx;
      let ty;
      if (prey) {
        const ang = Math.atan2(e.y - prey.y, e.x - prey.x);
        const stop = prey.radius + e.radius + a.range * 0.5;
        tx = prey.x + Math.cos(ang) * stop;
        ty = prey.y + Math.sin(ang) * stop;
      } else {
        // Platz schräg hinter dem Spieler
        const back = p.aimAngle + Math.PI + 0.7;
        tx = p.x + Math.cos(back) * 46;
        ty = p.y + Math.sin(back) * 46;
      }
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 700) {
        this.snapToPlayer(); // zu weit weg (z. B. Sprung/Teleport)
      } else if (dist > 4) {
        const speed = def.speed * (dist > 200 ? 1.8 : 1);
        const step = Math.min(dist, speed * dt);
        e.x += (dx / dist) * step;
        e.y += (dy / dist) * step;
        if (e.lunge <= 0) e.facing = Math.atan2(dy, dx);
      }

      // Passive Heilung
      const regen = this._passive('hpRegen');
      if (regen > 0) p.heal(p.maxHp * regen * dt);

      // Einsammeln
      if (this.pickups) {
        this.pickups.collectors.length = 0;
        if (def.collector) {
          const c = this._collector;
          c.x = e.x;
          c.y = e.y;
          c.radius = def.collector.radius;
          c.magnet = def.collector.magnet;
          c.types = def.collector.types;
          this.pickups.collectors.push(c);
        }
      }

      // Angreifen
      e.cooldown -= dt;
      if (e.cooldown > 0) return;
      const target = a.kind === 'melee' ? prey : this._nearestEnemy(e.x, e.y, a.range);
      if (!target) return;
      if (a.kind === 'melee') {
        const gap = Math.sqrt((target.x - e.x) ** 2 + (target.y - e.y) ** 2) - target.radius - e.radius;
        if (gap > a.range) return; // noch nicht nah genug
      }
      e.cooldown = a.cooldown;
      const angle = Math.atan2(target.y - e.y, target.x - e.x);
      e.facing = angle;
      e.lunge = 0.2;
      const o = this._opts;
      o.critChance = p.getCritChance();
      o.critMultiplier = p.getCritMultiplier();
      o.effects = a.effects || null;
      const damage = a.damage * p.getDamageMultiplier();
      if (a.kind === 'projectile') {
        this.combat.fireProjectiles(a.projectile, e, angle, 1, 0, damage, 'companion', o);
      } else {
        // Nahkampf: zubeißen (alle Gegner im kleinen Bogen vor dem Begleiter)
        this.combat.hitArc(e.x, e.y, angle, a.range + target.radius + e.radius, (a.arc * Math.PI) / 360, damage, o);
        this.combat.spawnEffect('spark', target.x, target.y, 14, 0.2, def.visual.glow);
      }
    }

    // ---------- Darstellung ----------

    render(ctx, alpha) {
      const def = this.active();
      if (!def || !this.player.classDef) return;
      const e = this.entity;
      const v = def.visual;
      const x = e.prevX + (e.x - e.prevX) * alpha;
      let y = e.prevY + (e.y - e.prevY) * alpha;
      const floating = v.shape === 'crystal' || v.shape === 'dragon';
      if (floating) y -= 8 + Math.sin(e.anim * 3) * 3;
      const ha = G.enemyVisuals.hexAlpha;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x, e.y + 8, e.radius, e.radius * 0.4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = ha(v.glow, 0.18 + 0.08 * Math.sin(e.anim * 4));
      ctx.beginPath();
      ctx.arc(x, y, e.radius * 1.8, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.translate(x, y);
      if (v.ghost) ctx.globalAlpha = 0.65;
      if (e.lunge > 0) ctx.scale(1.12, 1.12);
      ctx.rotate(e.facing);
      G.enemyVisuals.SHAPES[v.shape](ctx, e.radius, e.anim, v);
      ctx.restore();
    }

    // ---------- Speichern ----------

    serialize() {
      return { owned: Object.keys(this.owned), active: this.activeId };
    }

    deserialize(d) {
      this.reset();
      if (Array.isArray(d.owned)) for (const id of d.owned) if (this.data.byId[id]) this.owned[id] = true;
      this.activeId = d.active && this.owned[d.active] ? d.active : null;
    }
  }

  G.CompanionSystem = CompanionSystem;
})();
