// Gegner-Instanz. Wird nur über den Pool im EnemySystem erzeugt und per spawn() neu belegt.
// Erfüllt die Ziel-Schnittstelle des CombatSystems: x, y, radius, isAlive(), takeDamage(amount).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const MAX_ACTIONS = 8;
  let nextSerial = 1;

  class Enemy {
    constructor() {
      this.cooldowns = new Float32Array(MAX_ACTIONS); // pro Aktion (attack = 0, abilities = 1…)
      this.def = null;
      this.alive = false;
      this.markTaken = 1;
      this.markDealt = 1;
    }

    // scaling: { hpMult, damageMult, rewardMult }
    spawn(def, x, y, scaling, options) {
      this.def = def;
      this.serial = nextSerial++;
      this.x = this.prevX = x;
      this.y = this.prevY = y;
      this.radius = def.radius;
      this.maxHp = Math.round(def.hp * scaling.hpMult);
      this.hp = this.maxHp;
      this.damage = def.damage * scaling.damageMult;
      // Tempo pro Welle (Patch 0.3.2): höchstens bis zum Deckel, schnelle Gegner werden nie langsamer
      this.speed = scaling.speedMult ? Math.max(def.speed, Math.min(def.speed * scaling.speedMult, scaling.speedCap || Infinity)) : def.speed;
      this.scaling = scaling;
      this.alive = true;
      this.noReward = false;
      this.summoned = !!(options && options.summoned);
      this.ownerSerial = options && options.ownerSerial ? options.ownerSerial : 0;

      this.facing = 0;
      this.animTime = Math.random() * 10;
      this.flash = 0;
      this.knockX = 0;   // Rückschlag-Geschwindigkeit (klingt schnell ab)
      this.knockY = 0;
      this.spawnAge = 0; // für die Erscheinen-Animation
      this.strafeDir = Math.random() < 0.5 ? -1 : 1;
      this.strafeTimer = 1 + Math.random() * 2;

      // Zustandsautomat: move | windup | charge | channel | recover
      this.state = 'move';
      this.stateTime = 0;
      this.stateDuration = 0;
      this.action = null;
      this.chargeDirX = 0;
      this.chargeDirY = 0;
      this.chargeHit = false;
      this.channelTimer = 0;
      this.channelAngle = 0;
      this.channelShots = 0;

      // Startverzögerung, damit nicht alle Gegner im selben Moment angreifen
      for (let i = 0; i < MAX_ACTIONS; i++) this.cooldowns[i] = 0.5 + Math.random();

      // Boss
      // Zustände durch Spielerangriffe
      this.burnTime = 0;
      this.burnDps = 0;
      this.poisonTime = 0;
      this.poisonDps = 0;
      this.bleedTime = 0;
      this.bleedDps = 0;
      this.slowTime = 0;
      this.slowFactor = 1;
      this.stunTime = 0;
      this.dotAccum = 0;
      this.dotTextTimer = 0;
      // Talente (Patch 0.2): Stapel, eingefroren, Markierungen/Flüche, Zähler pro Ziel
      this.burnStacks = 0;
      this.poisonStacks = 0;
      this.bleedStacks = 0;
      this.burnBase = 0;
      this.poisonBase = 0;
      this.bleedBase = 0;
      this.frozenTime = 0;       // Betäubung durch Eis = eingefroren
      this.marks = null;         // { id: { time, taken, dealt, color } } – nur angelegt, wenn markiert
      this.markCount = 0;
      this.markTaken = 1;        // Faktor auf erlittenen Schaden (Markierungen)
      this.markDealt = 1;        // Faktor auf verursachten Schaden (Flüche)
      this.lastHitSplash = false; // letzter Treffer war eine Explosion (Talent „Kettenreaktion“)
      this.talentCounters = null; // Zähler einzelner Talente pro Ziel (z. B. „3× verlangsamt in 4 s“)
      this.target = null;         // Ziel: Spieler oder Verbündeter (Patch 0.3, Wahl in EnemySystem.targetFor)
      this.targetGen = 0;         // Generation des Verbündeten beim Anvisieren (Pool-Wiederverwendung erkennen)
      this.retargetTimer = Math.random() * 0.5; // versetzt, damit nicht alle Gegner im selben Tick wählen

      this.patternList = def.patterns || null;
      this.patternIndex = 0;
      this.patternTimer = 1.5;
      this.enraged = false;
      this.cooldownMult = 1;
    }

    isAlive() {
      return this.alive;
    }

    takeDamage(amount) {
      if (!this.alive) return;
      this.hp -= amount;
      this.flash = 0.1;
      if (this.hp <= 0) {
        this.hp = 0;
        this.alive = false;
      }
    }

    // Leichter Rückschlag weg von (fromX, fromY). Bosse kaum, Ansturm gar nicht.
    knockback(fromX, fromY, force) {
      if (!this.alive || this.state === 'charge') return;
      const cat = this.def.category;
      const k = cat === 'boss' ? 0.1 : cat === 'miniboss' ? 0.25 : cat === 'elite' || cat === 'strong' ? 0.5 : 1;
      const dx = this.x - fromX;
      const dy = this.y - fromY;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      this.knockX += (dx / d) * force * k;
      this.knockY += (dy / d) * force * k;
      const sp = Math.sqrt(this.knockX * this.knockX + this.knockY * this.knockY);
      const cap = Math.max(400, force); // starke Stöße (Fähigkeiten) dürfen weiter schleudern
      if (sp > cap) {
        this.knockX *= cap / sp;
        this.knockY *= cap / sp;
      }
    }

    heal(amount) {
      if (this.alive) this.hp = Math.min(this.maxHp, this.hp + amount);
    }

    // Schaden über Zeit: stärkster Wert zählt; mit `stacks: N` stapelt er bis N-mal (dps × Stapel)
    _dot(kind, e) {
      const timeKey = kind + 'Time';
      const baseKey = kind + 'Base';
      const stackKey = kind + 'Stacks';
      const active = this[timeKey] > 0;
      this[baseKey] = active ? Math.max(this[baseKey], e.dps) : e.dps; // stärkster Grundwert
      if (e.stacks > 1) this[stackKey] = active ? Math.min(e.stacks, this[stackKey] + 1) : 1;
      else if (!active) this[stackKey] = 1;
      this[kind + 'Dps'] = this[baseKey] * this[stackKey];
      this[timeKey] = Math.max(this[timeKey], e.duration);
    }

    // Markierung/Fluch: { id, duration, taken?, dealt?, color? } – erhöht erlittenen bzw. senkt verursachten Schaden
    applyMark(m) {
      if (!this.alive) return;
      if (!this.marks) this.marks = {};
      let cur = this.marks[m.id];
      if (!cur) {
        cur = this.marks[m.id] = { time: 0, taken: 1, dealt: 1, color: '#ffd23f' };
        this.markCount++;
      }
      cur.time = Math.max(cur.time, m.duration);
      cur.taken = m.taken || 1;
      cur.dealt = m.dealt || 1;
      if (m.color) cur.color = m.color;
      this._recomputeMarks();
    }

    _recomputeMarks() {
      let t = 1;
      let d = 1;
      if (this.marks) {
        for (const id in this.marks) {
          const m = this.marks[id];
          if (m.time > 0) {
            t *= m.taken;
            d *= m.dealt;
          }
        }
      }
      this.markTaken = t;
      this.markDealt = d;
    }

    hasMark(id) {
      return !!(this.marks && this.marks[id] && this.marks[id].time > 0);
    }

    // Zustand prüfen (für Talente): burn | poison | bleed | slow | stun | frozen | marked | <Markierungs-id>
    hasStatus(name) {
      switch (name) {
        case 'burn': return this.burnTime > 0;
        case 'poison': return this.poisonTime > 0;
        case 'bleed': return this.bleedTime > 0;
        case 'slow': return this.slowTime > 0;
        case 'stun': return this.stunTime > 0;
        case 'frozen': return this.frozenTime > 0 && this.stunTime > 0;
        case 'marked': return this.markCount > 0 && (this.markTaken !== 1 || this.markDealt !== 1);
        default: return this.hasMark(name);
      }
    }

    // effects: { burn|poison|bleed: { dps, duration, stacks? }, slow: { factor, duration }, stun: { duration, freeze? },
    //            mark: { id, duration, taken?, dealt? } }; element 'ice' + Betäubung = eingefroren.
    // Bosse/Mini-Bosse: Betäubung 30 %, Verlangsamung halb so stark, angekündigte Angriffe werden nicht abgebrochen.
    applyStatus(effects, element) {
      if (!this.alive) return;
      const resistant = this.def.category === 'boss' || this.def.category === 'miniboss';
      if (effects.burn) this._dot('burn', effects.burn);
      if (effects.poison) this._dot('poison', effects.poison);
      if (effects.bleed) this._dot('bleed', effects.bleed);
      if (effects.slow) {
        const f = resistant ? 1 - (1 - effects.slow.factor) * 0.5 : effects.slow.factor;
        this.slowFactor = this.slowTime > 0 ? Math.min(this.slowFactor, f) : f;
        this.slowTime = Math.max(this.slowTime, effects.slow.duration);
      }
      if (effects.stun) {
        const d = effects.stun.duration * (resistant ? 0.3 : 1);
        if (d > this.stunTime) this.stunTime = d;
        if (effects.stun.freeze || element === 'ice') this.frozenTime = Math.max(this.frozenTime, d);
        // Betäubung bricht eine angekündigte Aktion ab (Ansturm/Kanal laufen aus) – nicht bei Bossen/Mini-Bossen,
        // sonst ließen sie sich mit häufigen kurzen Betäubungen dauerhaft unterbrechen (Patch 0.2)
        if (this.state === 'windup' && !resistant) {
          this.state = 'move';
          this.action = null;
        }
      }
      if (effects.mark) this.applyMark(effects.mark);
    }
  }

  Enemy.MAX_ACTIONS = MAX_ACTIONS;
  G.Enemy = Enemy;
})();
