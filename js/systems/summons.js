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
        () => ({ kind: '', def: null, visual: null, x: 0, y: 0, prevX: 0, prevY: 0, radius: 10, facing: 0, anim: 0, cooldown: 0, lunge: 0, life: 0, maxLife: 0, power: 1, focus: null, fade: 0, category: '', tag: '', scale: 1, lastTarget: null, slot: 0, hpFrac: 1, hpMult: 1, gen: 0, hurt: 0 }),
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
      this.beastDown = [0, 0];       // Sekunden bis zur Rückkehr der gefallenen Bestie (je Platz)
      // Talent „Dornenfell“: Rückschaden ohne Folgeeffekte
      this._thornOpts = { critChance: 0, critMultiplier: 1, noProc: true, source: 'talent', allyKind: 'beast' };
      this._renderOpts = { alpha: 1, scale: 1, armor: false, hurt: false };
    }

    // ---------- Leben (Patch 0.3: Gegner greifen Verbündete an) ----------
    // Leben wird als Anteil (hpFrac) gespeichert: wächst das Spielerleben, wächst das Leben der Verbündeten mit.

    allyMaxHp(s) {
      const beast = s.kind === 'beast';
      const share = s.def.hpShare || (s.category && this.data.servants.hpShare[s.category]) || this.data.servants.hpShare.normal;
      const t = this._talent(beast ? 'beastHp' : 'minionHp'); // Talente „Dickes Fell“, „Urkraft“, „Zähe Knochen“
      return Math.max(1, this.player.maxHp * share * s.hpMult * (1 + t));
    }

    allyArmor(s) {
      const A = this.data.allies;
      const base = this.player.getArmor ? this.player.getArmor() : 0;
      if (s.kind !== 'beast') return base * A.armorFactor;
      return base * A.beastArmorFactor * (1 + this._talent('beastArmor')); // Talent „Kriegsbestie“
    }

    allyHp(s) {
      return s.hpFrac * this.allyMaxHp(s);
    }

    _soulBond(s) {
      return s.kind === 'beast' && this._talent('beastSoulBond') > 0 && !this.player.dead;
    }

    // Gegner trifft einen Verbündeten. raw: Schaden schon verrechnet (vom Spieler abgefangen) → ohne Rüstung/Teilen.
    // Gibt den erlittenen Schaden zurück.
    damageAlly(s, amount, attacker, raw) {
      if (!s || s.hpFrac <= 0 || amount <= 0) return 0;
      const p = this.player;
      const max = this.allyMaxHp(s);
      let dealt = amount;
      if (!raw) {
        const armor = this.allyArmor(s);
        dealt = amount * (1 - armor / (armor + p.cfg.armorConstant));
        // Talent „Seelenbund“: die Hälfte trägt der Spieler
        if (this._soulBond(s) && p.takeSharedDamage) {
          const toPlayer = dealt * this.data.allies.soulBondShare;
          dealt -= toPlayer;
          p.takeSharedDamage(toPlayer);
        }
      }
      s.hpFrac -= dealt / max;
      s.hurt = 0.15;
      // Talent „Dornenfell“: Teil des Schadens auf den Angreifer zurück
      const thorns = s.kind === 'beast' ? this._talent('beastThorns') : 0;
      if (thorns > 0 && attacker && attacker.isAlive && attacker.isAlive()) {
        this.combat.dealDamage(attacker, Math.max(1, dealt * thorns), this._thornOpts);
      }
      if (s.hpFrac <= 0) {
        if (this._soulBond(s)) s.hpFrac = 1 / max; // stirbt nicht, solange du lebst
        else this._kill(s);
      }
      return dealt;
    }

    // Spieler wird getroffen: Bestie fängt einen Teil ab (Talente „Treuer Gefährte“, „Seelenbund“).
    // amount nach Rüstung des Spielers; gibt den abgefangenen Teil zurück.
    absorbForPlayer(amount, attacker) {
      const b = this.beast();
      if (!b || amount <= 0) return 0;
      const A = this.data.allies;
      const share = Math.min(A.maxShare, this._talent('beastShare') + (this._soulBond(b) ? A.soulBondShare : 0));
      if (share <= 0) return 0;
      let part = amount * share;
      // Seelenbund allein: die Bestie fängt nur ab, solange sie über 1 Leben hat
      if (this._soulBond(b)) part = Math.min(part, Math.max(0, this.allyHp(b) - 1));
      if (part <= 0) return 0;
      this.damageAlly(b, part, attacker, true);
      return part;
    }

    // Heilung des Spielers: mit „Seelenbund“ heilt die Bestie um denselben Anteil
    onPlayerHealed(amount) {
      if (amount <= 0) return;
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (this._soulBond(s)) s.hpFrac = Math.min(1, s.hpFrac + amount / Math.max(1, this.player.maxHp));
      }
    }

    // alle Verbündeten um einen Anteil heilen (z. B. Wellenende)
    healAll(fraction) {
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) list[i].hpFrac = Math.min(1, list[i].hpFrac + fraction);
    }

    // Verbündeter fällt: Bestie kehrt nach Zeit zurück, Diener/gerufene Wesen verschwinden
    _kill(s) {
      const i = this.pool.active.indexOf(s);
      if (i < 0) return;
      if (this.particles) this.particles.burst(s.kind === 'beast' ? 'dust' : 'shadowSmoke', s.x, s.y, 14);
      if (s.kind === 'beast') {
        const A = this.data.allies;
        const t = Math.max(A.minRespawn, A.beastRespawn + this._talent('beastRespawn')); // Talent „Wiederkehr“
        this.beastDown[s.slot] = t;
        if (this.combat && this.combat.showText) this.combat.showText(s.x, s.y - s.radius - 12, G.t('msg.beastDown', { seconds: Math.round(t) }), 'info');
      }
      this._release(i);
    }

    _release(i) {
      const s = this.pool.active[i];
      s.gen++;      // Gegner, die diesen Verbündeten anvisieren, erkennen so, dass er weg ist
      s.hpFrac = 0;
      this.pool.releaseAt(i);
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
      this._addSoul(e, 0, 0);
    }

    _addSoul(e, ox, oy) {
      const cat = e.def.category;
      let s = this.souls.acquire();
      if (!s) {
        // Älteste Seele ersetzen (Liste ist voll)
        this.souls.releaseAt(0);
        s = this.souls.acquire();
      }
      s.x = e.x + ox;
      s.y = e.y + oy;
      // Talent: Seelen bleiben länger liegen (Sekunden zusätzlich)
      s.life = this.data.souls.life * ((cat === 'boss' || cat === 'miniboss') ? 1.6 : 1) + this._talent('soulDuration');
      s.enemyId = e.def.id;
      s.category = cat;
      s.age = 0;
      if (this.particles) this.particles.burst('soul', s.x, s.y, 8);
    }

    // Seelen im Umkreis erwecken. Gibt die Anzahl neuer Diener zurück.
    // Obergrenze abgerundet (Talente können Bruchteile geben, z. B. „Legion“ +0,4 pro Punkt)
    raiseSouls(x, y, radius, maxServants, duration, power) {
      const cap = Math.min(Math.floor(maxServants), this.data.servants.maxHard);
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

    // Diener-Werte aus dem Gegnertyp ableiten (abgeschwächt). Aussehen: look 'shadow' (Standard) schwarz-violett,
    // look 'wild' (gezähmte Gegner des Bestienzähmers) mit den eigenen Farben und warmem Leuchten.
    _servantDef(enemyId, look) {
      const wild = look === 'wild';
      const key = wild ? 'wild:' + enemyId : enemyId;
      let d = this._servantDefs.get(key);
      if (d) return d;
      const ed = G.enemies[enemyId];
      const S = this.data.servants;
      const pal = wild ? S.wildPalette : S.palette;
      const v = wild
        ? Object.assign({}, ed.visual, { eyes: pal.eyes, glow: pal.glow, aura: null, flames: false })
        : Object.assign({}, ed.visual, { body: pal.body, skin: pal.skin, accent: pal.accent, eyes: pal.eyes, glow: pal.glow, aura: null, flames: false });
      d = {
        name: wild ? G.t('summons.tamedName', { name: ed.name }) : G.t('summons.servantName', { name: ed.name }),
        look: wild ? 'wild' : 'shadow',
        speed: Math.max(160, ed.speed * S.speedFactor),
        radius: Math.max(8, Math.min(22, ed.radius * S.radiusFactor)),
        attack: S.byCategory[ed.category] || S.byCategory.normal,
        visual: Object.freeze(v),
      };
      this._servantDefs.set(key, d);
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
      if (kind !== 'beast' && this.count() - this.count('beast') >= this.data.servants.maxHard) return null;
      if (kind !== 'beast' && this._talent('noServants') > 0) return null; // Talent „Einsamer Schatten“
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
      s.tag = '';
      s.scale = 1;
      s.lastTarget = null;
      s.slot = 0;
      s.hpFrac = 1;
      s.hpMult = 1;
      s.hurt = 0;
      s.gen++;
      if (this.particles) this.particles.burst(kind === 'beast' || def.look === 'wild' ? 'dust' : 'shadowSmoke', x, y, 10);
      return s;
    }

    _talent(name) {
      return this.player._talent ? this.player._talent(name) : 0;
    }

    // ---------- Für Talente ----------

    // Gibt es schon einen Verbündeten mit dieser Markierung (z. B. „Hauptmann“)?
    hasTag(tag) {
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) if (list[i].tag === tag) return true;
      return false;
    }

    // Diener direkt aus einem besiegten Gegner erwecken (z. B. „Seelenklinge“, „Ruf der Wildnis“)
    raiseFrom(enemy, duration, power, look) {
      if (!enemy || !enemy.def) return null;
      const cat = enemy.def.category;
      if (cat === 'boss' || cat === 'miniboss' || !this.data.servants.byCategory[cat]) return null;
      const s = this._spawn('servant', this._servantDef(enemy.def.id, look), enemy.x, enemy.y, duration, power);
      if (s) {
        s.category = cat;
        if (this.talentFx) this.talentFx.event('servantRaised', s);
      }
      return s;
    }

    // Zusätzliche Seele(n) am Gegner (z. B. „Verdammnis“)
    addSouls(enemy, count) {
      if (!enemy || !enemy.def || !this.data.servants.byCategory[enemy.def.category]) return;
      for (let k = 0; k < count; k++) this._addSoul(enemy, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30);
    }

    // Alle Diener/gerufenen Wesen sprengen (Fähigkeit „Opfergabe“) – gibt die Positionen zurück (x, y, x, y …)
    sacrifice() {
      const out = this._sacrificed || (this._sacrificed = []);
      out.length = 0;
      const list = this.pool.active;
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        if (s.kind === 'beast') continue;
        out.push(s.x, s.y);
        if (this.particles) this.particles.burst('shadowSmoke', s.x, s.y, 12);
        this._release(i);
      }
      return out;
    }

    // Bestie(n) sofort zum Spieler holen (z. B. „Schutzinstinkt“)
    recallBeasts() {
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) if (list[i].kind === 'beast') this._snap(list[i]);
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

    // Klassenbestie(n): 1 + Talent „Zwillingsbestie“ (extraBeast); die zweite ist kleiner
    _syncBeast() {
      const c = this.player.classDef;
      const want = c && c.summons && c.summons.beast && !this.player.dead ? c.summons.beast : null;
      const wantCount = want ? Math.min(2, 1 + Math.floor(this._talent('extraBeast'))) : 0;
      const have = this.count('beast');
      if (have < wantCount) {
        // fehlenden Platz besetzen – gefallene Bestien erst nach Ablauf ihrer Rückkehrzeit
        for (let slot = 0; slot < wantCount; slot++) {
          if (this.beastDown[slot] > 0 || this._beastInSlot(slot)) continue;
          const def = this.data.defs[want];
          const s = this._spawn('beast', def, this.player.x - 36, this.player.y + 18 + slot * 20, Infinity, 1);
          if (s) {
            s.slot = slot;
            if (slot > 0) {
              s.scale = 0.75;
              s.radius = Math.round(s.radius * 0.75);
            }
          }
          break;
        }
      } else if (have > wantCount) {
        const list = this.pool.active;
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i].kind === 'beast' && (wantCount === 0 || list[i].slot > 0)) {
            this._release(i);
            break;
          }
        }
      }
    }

    _beastInSlot(slot) {
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) if (list[i].kind === 'beast' && list[i].slot === slot) return true;
      return false;
    }

    // ---------- Update / Darstellung ----------

    _snap(e) {
      e.x = e.prevX = this.player.x - 36 + (Math.random() - 0.5) * 30;
      e.y = e.prevY = this.player.y + 18 + (Math.random() - 0.5) * 30;
    }

    // Nach Laden, Tod, Weltwechsel: alles Beschworene weg (Bestie kommt von selbst zurück)
    clear() {
      for (const s of this.pool.active) { s.gen++; s.hpFrac = 0; }
      this.pool.releaseAll();
      this.beastDown[0] = this.beastDown[1] = 0;
      this.souls.releaseAll();
      this.bossSoulTime = 0;
    }

    update(dt) {
      const p = this.player;
      if (this.bossSoulTime > 0) this.bossSoulTime -= dt;
      if (this.beastDown[0] > 0) this.beastDown[0] -= dt;
      if (this.beastDown[1] > 0) this.beastDown[1] -= dt;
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
        // Talent „Einsamer Schatten“: Seelen beim Darüberlaufen aufsammeln → Heilung
        const sh = this._talent('soulHeal');
        if (sh > 0 && p.classDef && !p.dead) {
          const r = p.radius + this.data.souls.pickRadius;
          if ((s.x - p.x) * (s.x - p.x) + (s.y - p.y) * (s.y - p.y) <= r * r) {
            p.heal(p.maxHp * sh);
            if (this.particles) this.particles.burst('soul', s.x, s.y, 6);
            this.souls.releaseAt(i);
          }
        }
      }
      if (!p.classDef || p.dead) {
        // Beim Tod verschwinden zeitlich begrenzte Wesen, die Bestie wartet
        for (let i = this.pool.active.length - 1; i >= 0; i--) {
          const s = this.pool.active[i];
          s.prevX = s.x;
          s.prevY = s.y;
          if (s.kind !== 'beast' || !p.classDef) this._release(i);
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
          this._release(i);
          continue;
        }
        if (s.focus && !s.focus.alive) s.focus = null;
        if (s.hurt > 0) s.hurt -= dt;
        if (s.kind === 'beast' && s.hpFrac < 1) s.hpFrac = Math.min(1, s.hpFrac + this.data.allies.beastRegen * dt);
        // Platz um den Spieler (Diener im Kreis verteilt, Bestie schräg hinten – zweite Bestie auf der anderen Seite)
        const slot = s.kind === 'beast' ? p.aimAngle + Math.PI + (s.slot > 0 ? -0.7 : 0.7) : (TAU * i) / Math.max(1, list.length) + p.aimAngle * 0.2;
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
        // Angriffstempo: wie Lauftempo, plus Talente nur fürs Angreifen; Krit-Schaden der Bestie (Talente)
        env.attackSpeedMult = env.speedMult * (1 + (beast ? this._talent('beastAttackSpeed') : this._talent('minionAttackSpeed')));
        env.critMultAdd = beast ? this._talent('beastCritDamage') : 0;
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
      const o = this._renderOpts;
      const armored = this._talent('beastArmor') > 0; // Talent „Kriegsbestie“: sichtbare Rüstungsteile
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const fadeIn = Math.min(1, (s.maxLife - s.life) / 0.3);
        const fadeOut = s.life === Infinity ? 1 : Math.min(1, s.life / 0.6);
        // Größe: Bestie wächst durch Stärkungen und Talente (z. B. „Uralte Bestie“), einzelne Wesen über s.scale
        const scale = (s.kind === 'beast' ? (b.beastScale || 1) * (1 + this._talent('beastScale')) : 1) * (s.scale || 1);
        o.alpha = Math.min(fadeIn || 1, fadeOut);
        o.scale = scale;
        o.armor = armored && s.kind === 'beast';
        o.hurt = s.hurt > 0;
        G.allyAI.render(ctx, s, s.visual, alpha, o);
        if (s.hpFrac < 1) this._renderHpBar(ctx, s, alpha, scale);
      }
    }

    // Kleiner Lebensbalken über beschädigten Verbündeten (reines Zeichnen, keine Allokation)
    _renderHpBar(ctx, s, alpha, scale) {
      const x = s.prevX + (s.x - s.prevX) * alpha;
      const y = s.prevY + (s.y - s.prevY) * alpha;
      const w = Math.max(22, s.radius * scale * 2);
      const top = y - s.radius * scale - 12;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(x - w / 2 - 1, top - 1, w + 2, 5);
      ctx.fillStyle = s.kind === 'beast' ? '#5ee08a' : '#a98bff';
      ctx.fillRect(x - w / 2, top, w * Math.max(0, s.hpFrac), 3);
    }
  }

  G.SummonSystem = SummonSystem;
})();
