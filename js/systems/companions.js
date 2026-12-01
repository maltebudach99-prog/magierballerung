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
      this._opts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, noProc: true, source: 'ally', allyKind: 'companion' };
      this._collector = { x: 0, y: 0, radius: 0, magnet: 0, types: null };
      this._env = {
        player, combat, opts: this._opts, homeX: 0, homeY: 0, damageMult: 1, speedMult: 1, focus: null,
        snap: () => this.snapToPlayer(),
        get enemies() { return enemySystem.enemies; },
      };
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
        case 'shop': return G.t('companions.unlockShop', { price: u.price.toLocaleString('de-DE') });
        case 'boss': return G.t('companions.unlockBoss', { name: G.enemies[u.bossId].name });
        case 'challenge': {
          const c = G.questData.challenges.find((x) => x.id === u.id);
          return G.t('companions.unlockChallenge', { name: c ? c.name : u.id, text: c ? c.text : '' });
        }
        case 'secret': return G.t('quest.kindSecret');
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
      if (!def || def.unlock.type !== 'shop') return G.t('error.notInShop');
      if (this.owned[id]) return G.t('error.alreadyOwned');
      if (this.progression.glueglue < def.unlock.price) return G.t('error.noGlueglue');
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
      // Folgen, jagen, angreifen: gemeinsame Logik aller Verbündeten (js/systems/allyAI.js)
      const env = this._env;
      const back = p.aimAngle + Math.PI + 0.7; // Platz schräg hinter dem Spieler
      env.homeX = p.x + Math.cos(back) * 46;
      env.homeY = p.y + Math.sin(back) * 46;
      env.damageMult = 1 + (p._talent ? p._talent('companionDamage') : 0); // Talent z. B. „Wildes Herz“
      G.allyAI.update(e, def, dt, env);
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

    }

    // ---------- Darstellung ----------

    render(ctx, alpha) {
      const def = this.active();
      if (!def || !this.player.classDef) return;
      G.allyAI.render(ctx, this.entity, def.visual, alpha);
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
