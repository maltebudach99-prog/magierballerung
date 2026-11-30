// Beschworene Verbündete: Klassenbestie (dauerhaft), Schattendiener aus Seelen und gerufene Wesen
// (zeitlich begrenzt). Alle gepoolt, Verhalten über js/systems/allyAI.js, Angriffe mit noProc.
// Schattenseelen: besiegte Gegner hinterlassen kurz eine Seele, wenn die Klasse sie sammelt.
// Daten: js/data/summons.js. Nicht gespeichert (wie Geschosse) – die Bestie entsteht automatisch neu.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  class SummonSystem {
    constructor({ data, player, combat, enemySystem }) {
      this.data = data;
      this.player = player;
      this.combat = combat;
      this.enemySystem = enemySystem;
      this.particles = null; // optional: G.ParticleSystem
      this.onMessage = null; // (text) => void
      this.pool = new G.Pool(
        () => ({ kind: '', def: null, visual: null, x: 0, y: 0, prevX: 0, prevY: 0, radius: 10, facing: 0, anim: 0, cooldown: 0, lunge: 0, life: 0, maxLife: 0, power: 1, focus: null, fade: 0, category: '' }),
        8,
        data.servants.maxHard + 8
      );
      this.souls = new G.Pool(() => ({ x: 0, y: 0, life: 0, enemyId: '', category: '', age: 0 }), 8, data.souls.max);
      // Treffer der Verbündeten: noProc (keine Item-Effekte/Lebensraub), Quelle 'ally' für Talente
      this._opts = { critChance: 0, critMultiplier: 1, guaranteedCrit: false, effects: null, extraCritMult: 0, executeThreshold: 0, executeMultiplier: 1, noProc: true, source: 'ally', allyKind: '' };
      this.talentFx = null; // optional: Talent-Ereignisse (Diener erweckt/verschwunden)
      this._env = {
        player, combat, opts: this._opts, homeX: 0, homeY: 0, damageMult: 1, speedMult: 1, focus: null,
        snap: (e) => this._snap(e),
        get enemies() { return enemySystem.enemies; },
      };
      this._servantDefs = new Map(); // Gegner-ID → Werte/Aussehen des Dieners (einmal gebaut)
      this.bossSoulTime = 0;         // > 0: Bosse/Mini-Bosse hinterlassen ebenfalls eine Seele
    }

    get active() {
      return this.pool.active;
    }

    // ---------- Abfragen ----------

    beast() {
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) if (list[i].kind === 'beast') return list[i];
      return null;
    }

    count(kind) {
      let n = 0;
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) if (!kind || list[i].kind === kind) n++;
      return n;
    }

    collectsSouls() {
      const c = this.player.classDef;
      return !!(c && c.summons && c.summons.souls);
    }

    // ---------- Seelen ----------

    // Vom EnemySystem bei jedem besiegten Gegner (nur Nekromant sammelt Seelen)
    onEnemyKilled(e) {
      if (!this.collectsSouls() || e.noReward) return;
      const cat = e.def.category;
      if ((cat === 'boss' || cat === 'miniboss') && this.bossSoulTime <= 0) return; // Bosse nur über späten Meilenstein
      if (!this.data.servants.byCategory[cat]) return;
      let s = this.souls.acquire();
      if (!s) {
        // Älteste Seele ersetzen (Liste ist voll)
        this.souls.releaseAt(0);
        s = this.souls.acquire();
      }
      s.x = e.x;
      s.y = e.y;
      s.life = this.data.souls.life * ((cat === 'boss' || cat === 'miniboss') ? 1.6 : 1);
      s.enemyId = e.def.id;
      s.category = cat;
      s.age = 0;
      if (this.particles) this.particles.burst('soul', e.x, e.y, 8);
    }

    // Seelen im Umkreis erwecken. Gibt die Anzahl neuer Diener zurück.
    raiseSouls(x, y, radius, maxServants, duration, power) {
      const cap = Math.min(maxServants, this.data.servants.maxHard);
      let raised = 0;
      const list = this.souls.active;
      for (let i = list.length - 1; i >= 0 && this.count('servant') < cap; i--) {
        const s = list[i];
        const dx = s.x - x;
        const dy = s.y - y;
        if (dx * dx + dy * dy > radius * radius) continue;
        const def = this._servantDef(s.enemyId);
        const boss = s.category === 'boss' || s.category === 'miniboss';
        const servant = this._spawn('servant', def, s.x, s.y, boss ? Math.min(duration, 8) : duration, power);
        if (servant) {
          raised++;
          servant.category = s.category;
          if (this.talentFx) this.talentFx.event('servantRaised', servant);
        }
        this.souls.releaseAt(i);
      }
      return raised;
    }

    // Diener-Werte aus dem Gegnertyp ableiten (abgeschwächt), Aussehen schwarz-violett
    _servantDef(enemyId) {
      let d = this._servantDefs.get(enemyId);
      if (d) return d;
      const ed = G.enemies[enemyId];
      const S = this.data.servants;
      const pal = S.palette;
      const v = Object.assign({}, ed.visual, { body: pal.body, skin: pal.skin, accent: pal.accent, eyes: pal.eyes, glow: pal.glow, aura: null, flames: false });
      d = {
        name: `Schattendiener (${ed.name})`,
        speed: Math.max(160, ed.speed * S.speedFactor),
        radius: Math.max(8, Math.min(22, ed.radius * S.radiusFactor)),
        attack: S.byCategory[ed.category] || S.byCategory.normal,
        visual: Object.freeze(v),
      };
      this._servantDefs.set(enemyId, d);
      return d;
    }

    // ---------- Beschwören ----------

    // Feste Gestalt (Rudelwolf, Schattenritter) count-mal am Punkt beschwören
    conjure(defId, count, x, y, duration, power) {
      const def = this.data.defs[defId];
      if (!def) return 0;
      let n = 0;
      for (let k = 0; k < count; k++) {
        const a = (TAU * k) / Math.max(1, count) + Math.random() * 0.5;
        if (this._spawn('conjured', def, x + Math.cos(a) * 30, y + Math.sin(a) * 30, duration, power)) n++;
      }
      return n;
    }

    _spawn(kind, def, x, y, duration, power) {
      if (kind !== 'beast' && this.count() - (this.beast() ? 1 : 0) >= this.data.servants.maxHard) return null;
      const s = this.pool.acquire();
      if (!s) return null;
      s.kind = kind;
      s.def = def;
      s.visual = def.visual;
      s.x = s.prevX = x;
      s.y = s.prevY = y;
      s.radius = def.radius || 10;
      s.facing = Math.random() * TAU;
      s.anim = Math.random() * 5;
      s.cooldown = 0.4 + Math.random() * 0.3;
      s.lunge = 0;
      // Talent: Diener/gerufene Wesen halten länger
      const t = this.player._talent ? this.player._talent('minionDuration') : 0;
      s.life = s.maxLife = kind === 'beast' ? duration : duration * (1 + t);
      s.category = '';
      s.power = power || 1;
      s.focus = null;
      s.fade = 0;
      if (this.particles) this.particles.burst(kind === 'beast' ? 'dust' : 'shadowSmoke', x, y, 10);
      return s;
    }

    // ---------- Klassenbestie ----------

    // Befehl „Fass!“: Bestie springt auf das Ziel und richtet sofort Schaden an
    commandBeast(target, damage, radius, opts) {
      const b = this.beast();
      if (!b || !target || !target.alive) return false;
      if (this.particles) this.particles.burst('dust', b.x, b.y, 8);
      const ang = Math.atan2(b.y - target.y, b.x - target.x);
      b.x = b.prevX = target.x + Math.cos(ang) * (target.radius + b.radius);
      b.y = b.prevY = target.y + Math.sin(ang) * (target.radius + b.radius);
      b.facing = ang + Math.PI;
      b.lunge = 0.35;
      b.focus = target;
      b.cooldown = 0.3;
      opts.noProc = true;    // Biss der Bestie: wie alle Verbündeten-Treffer (opts wird von _fillOpts neu gesetzt)
      opts.source = 'ally';
      opts.allyKind = 'beast';
      this.combat.hitArea(target.x, target.y, radius, damage, opts);
      this.combat.spawnEffect('explosion', target.x, target.y, radius, 0.3, '#ffb36b');
      return true;
    }

    _syncBeast() {
      const c = this.player.classDef;
      const want = c && c.summons && c.summons.beast && !this.player.dead ? c.summons.beast : null;
      const b = this.beast();
      if (want && !b) {
        const def = this.data.defs[want];
        this._spawn('beast', def, this.player.x - 36, this.player.y + 18, Infinity, 1);
      } else if (!want && b) {
        this.pool.releaseAt(this.pool.active.indexOf(b));
      }
    }

    // ---------- Update / Darstellung ----------

    _snap(e) {
      e.x = e.prevX = this.player.x - 36 + (Math.random() - 0.5) * 30;
      e.y = e.prevY = this.player.y + 18 + (Math.random() - 0.5) * 30;
    }

    // Nach Laden, Tod, Weltwechsel: alles Beschworene weg (Bestie kommt von selbst zurück)
    clear() {
      this.pool.releaseAll();
      this.souls.releaseAll();
      this.bossSoulTime = 0;
    }

    update(dt) {
      const p = this.player;
      if (this.bossSoulTime > 0) this.bossSoulTime -= dt;
      const souls = this.souls.active;
      for (let i = souls.length - 1; i >= 0; i--) {
        const s = souls[i];
        s.life -= dt;
        s.age += dt;
        if (s.life <= 0) {
          this.souls.releaseAt(i);
          continue;
        }
        if (this.particles) this.particles.maybe(dt * 6, 'shadowSmoke', s.x + (Math.random() - 0.5) * 16, s.y + 4);
      }
      if (!p.classDef || p.dead) {
        // Beim Tod verschwinden zeitlich begrenzte Wesen, die Bestie wartet
        for (let i = this.pool.active.length - 1; i >= 0; i--) {
          const s = this.pool.active[i];
          s.prevX = s.x;
          s.prevY = s.y;
          if (s.kind !== 'beast' || !p.classDef) this.pool.releaseAt(i);
        }
        return;
      }
      this._syncBeast();

      const b = p.buffs || {};
      const env = this._env;
      const list = this.pool.active;
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        s.prevX = s.x;
        s.prevY = s.y;
        s.life -= dt;
        if (s.life <= 0) {
          if (this.particles) this.particles.burst('shadowSmoke', s.x, s.y, 8);
          if (this.talentFx) this.talentFx.event('allyExpired', s); // z. B. Talent „Knochenbersten“
          this.pool.releaseAt(i);
          continue;
        }
        if (s.focus && !s.focus.alive) s.focus = null;
        // Platz um den Spieler (Diener im Kreis verteilt, Bestie schräg hinten)
        const slot = s.kind === 'beast' ? p.aimAngle + Math.PI + 0.7 : (TAU * i) / Math.max(1, list.length) + p.aimAngle * 0.2;
        const dist = s.kind === 'beast' ? 46 : 58;
        env.homeX = p.x + Math.cos(slot) * dist;
        env.homeY = p.y + Math.sin(slot) * dist;
        env.focus = s.focus;
        const beast = s.kind === 'beast';
        const minionBuff = beast ? (b.beastDamageMult || 1) : (b.minionDamageMult || 1);
        // Talente: Diener-/Bestienschaden und -tempo
        const tDmg = p._talent ? p._talent(beast ? 'beastDamage' : 'minionDamage') : 0;
        const tSpd = p._talent ? p._talent(beast ? 'beastSpeed' : 'minionSpeed') : 0;
        env.damageMult = s.power * minionBuff * (1 + tDmg);
        env.speedMult = (beast ? (b.beastSpeedMult || 1) : (b.minionSpeedMult || 1)) * (1 + tSpd);
        env.opts.allyKind = s.kind;
        G.allyAI.update(s, s.def, dt, env);
        // Schattenaura der Diener (Partikel zählen zum Qualitäts-Limit)
        if (this.particles && s.kind !== 'beast' && s.visual.glow === this.data.servants.palette.glow) {
          this.particles.maybe(dt * 2, 'shadowSmoke', s.x, s.y + s.radius * 0.5);
        }
      }
    }

    render(ctx, alpha) {
      const souls = this.souls.active;
      for (let i = 0; i < souls.length; i++) {
        const s = souls[i];
        const k = Math.min(1, s.life / 1.2) * Math.min(1, s.age / 0.3);
        const pulse = 0.5 + 0.5 * Math.sin(s.age * 6);
        ctx.globalAlpha = 0.55 * k;
        ctx.fillStyle = '#3a1a66';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 6, 15 + pulse * 3, 6 + pulse, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.9 * k;
        ctx.fillStyle = '#8f6bff';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 6 - pulse * 4, 4 + pulse * 1.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#6fd3ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 6 - pulse * 4, 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const b = this.player.buffs || {};
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const fadeIn = Math.min(1, (s.maxLife - s.life) / 0.3);
        const fadeOut = s.life === Infinity ? 1 : Math.min(1, s.life / 0.6);
        const scale = s.kind === 'beast' ? (b.beastScale || 1) : 1;
        G.allyAI.render(ctx, s, s.visual, alpha, { alpha: Math.min(fadeIn || 1, fadeOut), scale });
      }
    }
  }

  G.SummonSystem = SummonSystem;
})();
