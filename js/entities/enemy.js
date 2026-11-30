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
      this.speed = def.speed;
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

    // effects: { burn|poison|bleed: { dps, duration }, slow: { factor, duration }, stun: { duration } }
    // Bosse/Mini-Bosse: Betäubung 30 %, Verlangsamung halb so stark.
    applyStatus(effects) {
      if (!this.alive) return;
      const resistant = this.def.category === 'boss' || this.def.category === 'miniboss';
      if (effects.burn) {
        this.burnDps = this.burnTime > 0 ? Math.max(this.burnDps, effects.burn.dps) : effects.burn.dps;
        this.burnTime = Math.max(this.burnTime, effects.burn.duration);
      }
      if (effects.poison) {
        this.poisonDps = this.poisonTime > 0 ? Math.max(this.poisonDps, effects.poison.dps) : effects.poison.dps;
        this.poisonTime = Math.max(this.poisonTime, effects.poison.duration);
      }
      if (effects.bleed) {
        this.bleedDps = this.bleedTime > 0 ? Math.max(this.bleedDps, effects.bleed.dps) : effects.bleed.dps;
        this.bleedTime = Math.max(this.bleedTime, effects.bleed.duration);
      }
      if (effects.slow) {
        const f = resistant ? 1 - (1 - effects.slow.factor) * 0.5 : effects.slow.factor;
        this.slowFactor = this.slowTime > 0 ? Math.min(this.slowFactor, f) : f;
        this.slowTime = Math.max(this.slowTime, effects.slow.duration);
      }
      if (effects.stun) {
        const d = effects.stun.duration * (resistant ? 0.3 : 1);
        if (d > this.stunTime) this.stunTime = d;
        // Betäubung bricht eine angekündigte Aktion ab (Ansturm/Kanal laufen aus)
        if (this.state === 'windup') {
          this.state = 'move';
          this.action = null;
        }
      }
    }
  }

  Enemy.MAX_ACTIONS = MAX_ACTIONS;
  G.Enemy = Enemy;
})();
