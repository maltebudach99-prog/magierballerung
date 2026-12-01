// Spielfigur: Bewegung, Klasse, Zielen, Angriffe auslösen, Darstellung.
// Klassenwerte kommen aus js/data/classes.js, das Aussehen aus js/entities/classVisuals.js.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class Player {
    constructor(cfg, worldWidth, worldHeight) {
      this.cfg = cfg;
      this.worldWidth = worldWidth;
      this.worldHeight = worldHeight;
      this.radius = cfg.radius;
      this.x = 0;
      this.y = 0;
      this.prevX = 0;
      this.prevY = 0;

      this.classId = null;
      this.classDef = null;
      this.maxHp = 0;
      this.hp = 0;
      this.maxMana = 0;
      this.mana = 0;

      this.aimAngle = 0;        // aktuelle Blickrichtung (Bogenmaß) zur Maus
      this.attackAngle = 0;     // Richtung des letzten Angriffs (für die Animation)
      this.attackCooldown = 0;  // Sekunden bis zum nächsten möglichen Angriff
      this.attackAnim = 0;      // verbleibende Animationszeit des letzten Angriffs
      this.noManaTimer = 0;

      // Kampfzustand
      this.dead = false;
      this.hurtFlash = 0;       // rotes Aufblitzen nach Treffer
      this.poisonTime = 0;
      this.poisonDps = 0;
      this.slowTime = 0;
      this.slowFactor = 1;

      // Wertequellen (alle optional):
      //   bonusSource  Fortschritt: hpMultiplier(), damageMultiplier(), armorBonus(), manaBonus()
      //   upgrades     Verbesserungen beim Stufenaufstieg (js/systems/upgrades.js)
      //   skillTree    Normalangriff-Verbesserungen (js/systems/skillTree.js)
      //   buffs        aktive Stärkungen, vom AbilitySystem jeden Tick gesetzt
      this.bonusSource = null;
      this.upgrades = null;
      this.skillTree = null;
      this.equipment = null;       // Inventar: totals() mit Werten und passiven Effekten der Ausrüstung
      this.companion = null;       // Begleiter: damageMult(), moveSpeedMult(), critChanceAdd(), armorAdd()
      this.prestige = null;        // Prestige-Boni: damageMult(), hpMult(), moveSpeedMult(), critChanceAdd(), cooldownMult()
      this.mastery = null;         // Klassen-Meisterschaft: damageMult(), hpMult()
      this.talents = null;         // Talente: stat(name) – damage, attackSpeed, critChance, critDamage, armor, hp, …
      this.talentFx = null;        // Talent-Kampfwirkung: beforeDamaged(betrag) → true = abgewehrt
      this.onPassive = null;       // (text) => void, Hinweis bei ausgelösten passiven Effekten
      this.shieldCooldown = 0;     // Kosmischer Schild
      this.lastStandCooldown = 0;  // Letzter Widerstand
      this.passiveInvuln = 0;
      this.buffs = { damageMult: 1, attackSpeedMult: 1, damageTakenMult: 1, moveSpeedMult: 1, lifesteal: 0, invulnerable: false, minionDamageMult: 1, minionSpeedMult: 1, beastDamageMult: 1, beastSpeedMult: 1, beastScale: 1, aura: null, basicOverride: null, transformScale: 1 };
      this.movementLocked = false; // Sprung/Rolle bewegt den Spieler selbst
      this.nextAttackCrit = false;
      this.nextAttackCritBonus = 0; // Talent: zusätzlicher Krit-Schaden für den garantierten Krit
      this.shield = 0;             // Talent-Schild (fängt Schaden ab), läuft nach shieldTime ab
      this.shieldTime = 0;
      this.invisibleTime = 0;      // Talent: Gegner verlieren dich
      this.undyingTime = 0;        // Talent: kann in dieser Zeit nicht unter 1 Leben fallen
      this.renderLift = 0;         // Höhe beim Sprung (nur Darstellung)
      this.onDamaged = null;    // (betrag) => void, z. B. Schadenszahl anzeigen

      // Darstellung: Laufanimation und sichtbare Ausrüstung (js/entities/equipmentLook.js)
      this.walkPhase = 0;
      this.moving = false;
      this._dustTimer = 0;
      this.look = null;          // aktuelles Ausrüstungsaussehen (null = bisheriges Klassenaussehen)
      this._lookVersion = -1;
      this._lookClass = null;
      this.lookTime = 0;
      this.renderScale = 1;      // Auflösung für den Ausrüstungs-Cache (Pixeldichte)
      this.particles = null;     // optional: G.ParticleSystem

      this.reset();
    }

    reset() {
      this.clearClass();
      this.setPosition(this.worldWidth / 2, this.worldHeight / 2);
    }

    // ---------- Berechnete Werte ----------

    // Werte der Ausrüstung (oder null)
    _gear() {
      return this.equipment ? this.equipment.totals() : null;
    }

    hasPassive(id) {
      const g = this._gear();
      return !!g && g.passives.has(id);
    }

    getDamageMultiplier() {
      let m = this.bonusSource ? this.bonusSource.damageMultiplier() : 1;
      if (this.upgrades) m *= this.upgrades.damageMult();
      const g = this._gear();
      if (g) {
        // Magieschaden zählt für Klassen, deren Angriffe magisch sind (Magier)
        const magic = this.classDef && this.classDef.attack.damageType === 'magic' ? g.magicDamage : 0;
        m *= 1 + (g.damage + magic) / 100;
      }
      if (this.companion) m *= this.companion.damageMult();
      if (this.prestige) m *= this.prestige.damageMult();
      if (this.mastery) m *= this.mastery.damageMult(); // Klassen-Meisterschaft (höchstens +5 % Boni je Klasse)
      if (this.talents) m *= 1 + this.talents.stat('damage');
      if (G.balance) m *= G.balance.playerDamage; // globaler Balance-Faktor (js/data/balance.js)
      return m * this.buffs.damageMult;
    }

    // Wert aus den Talenten (0 ohne Talentsystem)
    _talent(name) {
      return this.talents ? this.talents.stat(name) : 0;
    }

    getAttackSpeedMultiplier() {
      const g = this._gear();
      return (this.upgrades ? this.upgrades.attackSpeedMult() : 1) * (g ? 1 + g.attackSpeed / 100 : 1) * (1 + this._talent('attackSpeed')) * this.buffs.attackSpeedMult;
    }

    getCritChance() {
      const base = this.classDef ? this.classDef.stats.critChance : 0;
      const g = this._gear();
      const comp = this.companion ? this.companion.critChanceAdd() : 0;
      const pres = this.prestige ? this.prestige.critChanceAdd() : 0;
      return Math.min(0.95, base + (this.upgrades ? this.upgrades.critChanceAdd() : 0) + (g ? g.critChance / 100 : 0) + comp + pres + this._talent('critChance'));
    }

    getCritMultiplier() {
      const base = this.classDef ? this.classDef.stats.critMultiplier : 1;
      const g = this._gear();
      return base + (this.upgrades ? this.upgrades.critMultAdd() : 0) + (g ? g.critDamage / 100 : 0) + this._talent('critDamage');
    }

    getMoveSpeed() {
      const base = this.classDef ? this.classDef.stats.speed : 0;
      const g = this._gear();
      let gear = g ? 1 + g.moveSpeed / 100 : 1;
      if (g && g.passives.has('phase')) gear += G.itemData.passives.phase.moveSpeed;
      const comp = this.companion ? this.companion.moveSpeedMult() : 1;
      const pres = this.prestige ? this.prestige.moveSpeedMult() : 1;
      return base * (this.upgrades ? this.upgrades.moveSpeedMult() : 1) * gear * comp * pres * (1 + this._talent('moveSpeed')) * this.buffs.moveSpeedMult * this.slowFactor;
    }

    getArmor() {
      const base = this.classDef ? this.classDef.stats.armor : 0;
      const level = this.bonusSource && this.bonusSource.armorBonus ? this.bonusSource.armorBonus() : 0;
      const g = this._gear();
      return base + level + (this.upgrades ? this.upgrades.armorAdd() : 0) + (g ? g.armor : 0) + (this.companion ? this.companion.armorAdd() : 0) + this._talent('armor');
    }

    getCooldownMultiplier() {
      const m = (this.upgrades ? this.upgrades.cooldownMult() : 1) * (this.prestige ? this.prestige.cooldownMult() : 1) * Math.max(0.3, 1 - this._talent('cooldown'));
      return this.hasPassive('cooldownSurge') ? m * G.itemData.passives.cooldownSurge.cooldownMult : m;
    }

    getManaCostMultiplier() {
      const m = Math.max(0.2, 1 - this._talent('manaCost'));
      return this.hasPassive('infinity') ? m * G.itemData.passives.infinity.manaCostMult : m;
    }

    getManaRegen() {
      const base = this.classDef ? this.classDef.stats.manaRegen : 0;
      return base * (this.upgrades ? this.upgrades.manaRegenMult() : 1) * (1 + this._talent('manaRegen'));
    }

    getLifesteal() {
      return (this.upgrades ? this.upgrades.lifesteal() : 0) + this.buffs.lifesteal + this._talent('lifesteal');
    }

    // Normalangriff inkl. Verbesserungen aus dem Fähigkeitenbaum (Verwandlung ersetzt ihn für die Dauer)
    getBasicAttack() {
      if (this.buffs.basicOverride) return this.buffs.basicOverride;
      if (this.skillTree && this.skillTree.classId === this.classId) return this.skillTree.getBasicAttack();
      return this.classDef.attack;
    }

    // Element der angelegten Waffe (färbt Normalangriffe), null = Standardfarben
    getWeaponElement() {
      this.refreshLook();
      return this.look ? this.look.element : null;
    }

    // Aussehen neu bauen, wenn sich Ausrüstung/Transmog/Klasse geändert hat (sonst nichts tun)
    refreshLook() {
      const inv = this.equipment;
      if (!inv || !G.equipmentLook || !this.classId) {
        this.look = null;
        return;
      }
      if (inv.version === this._lookVersion && this._lookClass === this.classId) return;
      this._lookVersion = inv.version;
      this._lookClass = this.classId;
      this.look = G.equipmentLook.build(this.classId, (slot) => (inv.appearanceItem ? inv.appearanceItem(slot) : inv.equippedItem(slot)));
    }

    // Partikel der Ausrüstung (Glut, Frost, Runen, Sterne …) – nur im Update, nicht beim Zeichnen
    _emitLookParticles(dt) {
      const P = this.particles;
      const look = this.look;
      if (!P || !look || this.dead) return;
      const r = this.radius;
      for (let i = 0; i < look.fx.length; i++) {
        const f = look.fx[i];
        if (Math.random() >= f.rate * dt * P.density) continue;
        let x;
        let y;
        if (f.slot === 'weapon') {
          const d = r + 12;
          x = this.x + Math.cos(this.aimAngle) * d + Math.cos(this.aimAngle + 1.57) * r * 0.6;
          y = this.y + Math.sin(this.aimAngle) * d + Math.sin(this.aimAngle + 1.57) * r * 0.6;
        } else {
          const a = Math.random() * Math.PI * 2;
          const rr = f.slot === 'set' || f.slot === 'aura' ? r + 8 : r * Math.random();
          x = this.x + Math.cos(a) * rr;
          y = this.y + Math.sin(a) * rr;
        }
        P.emit(f.kind, x, y, f.color || null);
      }
    }

    consumeNextAttackCrit() {
      const v = this.nextAttackCrit;
      this.nextAttackCrit = false;
      return v;
    }

    consumeNextAttackCritBonus() {
      const v = this.nextAttackCritBonus;
      this.nextAttackCritBonus = 0;
      return v;
    }

    // Schild aus Talenten (Betrag, Dauer); ein neuer Schild ersetzt einen schwächeren
    addShield(amount, duration) {
      if (amount > this.shield) this.shield = amount;
      this.shieldTime = Math.max(this.shieldTime, duration);
    }

    _computeMaxHp() {
      const mult = (this.bonusSource ? this.bonusSource.hpMultiplier() : 1) * (this.prestige ? this.prestige.hpMult() : 1) * (this.mastery ? this.mastery.hpMult() : 1) * (1 + this._talent('hp')) * (G.balance ? G.balance.playerHp : 1);
      const g = this._gear();
      return Math.round(this.classDef.stats.maxHp * mult) + (this.upgrades ? this.upgrades.hpFlat() : 0) + (g ? Math.round(g.hp) : 0);
    }

    _computeMaxMana() {
      const base = this.classDef.stats.maxMana;
      if (base <= 0) return 0;
      const g = this._gear();
      const own = (base + (this.bonusSource && this.bonusSource.manaBonus ? this.bonusSource.manaBonus() : 0)) * (1 + this._talent('mana'));
      return Math.round(own) + (g ? Math.round(g.mana) : 0);
    }

    // Nach Stufenaufstieg/Trophäe/Verbesserung: max. Leben und Mana neu berechnen
    refreshBonuses(healFull) {
      if (!this.classDef) return;
      const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
      this.maxHp = this._computeMaxHp();
      this.hp = healFull ? this.maxHp : Math.max(1, Math.round(this.maxHp * ratio * 10) / 10);
      this.maxMana = this._computeMaxMana();
      if (healFull) this.mana = this.maxMana;
      else this.mana = Math.min(this.mana, this.maxMana);
    }

    // Schaden nach Rüstung und Stärkungen. Gibt den tatsächlich erlittenen Schaden zurück.
    // attacker: angreifender Gegner bei Nahkampf/Ansturm (für Talente wie „Dornenpanzer“), sonst leer
    takeDamage(amount, effect, attacker) {
      if (this.dead || !this.classDef || this.buffs.invulnerable || this.passiveInvuln > 0) return 0;
      const P = G.itemData ? G.itemData.passives : null;
      // Passive Effekte der Ausrüstung (MIMO)
      if (this.hasPassive('phase') && Math.random() < P.phase.dodge) {
        if (this.onPassive) this.onPassive(G.t('msg.dodged'), 'phase');
        return 0;
      }
      if (this.hasPassive('cosmicShield') && this.shieldCooldown <= 0) {
        this.shieldCooldown = P.cosmicShield.cooldown;
        if (this.onPassive) this.onPassive(G.t('msg.blocked'), 'cosmicShield');
        return 0;
      }
      if (this.talentFx && this.talentFx.beforeDamaged(amount)) return 0; // z. B. Talent „Parade“
      const armor = this.getArmor();
      let dealt = amount * (1 - armor / (armor + this.cfg.armorConstant)) * this.buffs.damageTakenMult * Math.max(0.1, 1 + this._talent('damageTaken'));
      // Talente: Teil des Schadens vom Mana abziehen, dann Schild
      const ms = this._talent('manaShield');
      if (ms > 0 && this.mana > 0) {
        const fromMana = Math.min(this.mana, dealt * ms);
        this.mana -= fromMana;
        dealt -= fromMana;
      }
      if (this.shield > 0) {
        const absorbed = Math.min(this.shield, dealt);
        this.shield -= absorbed;
        dealt -= absorbed;
      }
      // Talente „Treuer Gefährte“/„Seelenbund“: die Bestie fängt einen Teil ab (Patch 0.3)
      if (this.allies && dealt > 0) dealt -= this.allies.absorbForPlayer(dealt, attacker || null);
      this.hp -= dealt;
      if (this.undyingTime > 0 && this.hp < 1) this.hp = 1;
      this.hurtFlash = 0.15;
      if (effect) this.applyEffect(effect);
      if (this.onDamaged) this.onDamaged(dealt);
      if (this.talentFx) this.talentFx.onHurt(dealt, attacker || null);
      if (this.hp <= 0) this._lethal();
      return dealt;
    }

    // Tödlicher Schaden: Talente (z. B. „Phönixfeder“), dann "Letzter Widerstand" (einmal alle 90 s)
    _lethal() {
      if (this.talentFx && this.talentFx.onLethal()) return;
      if (this.hasPassive('lastStand') && this.lastStandCooldown <= 0) {
        const p = G.itemData.passives.lastStand;
        this.hp = 1;
        this.lastStandCooldown = p.cooldown;
        this.passiveInvuln = p.invuln;
        this.poisonTime = 0;
        if (this.onPassive) this.onPassive(G.t('msg.lastStand'), 'lastStand');
        return;
      }
      this._die();
    }

    applyEffect(effect) {
      // Gleiche Effekte stapeln nicht, sondern werden aufgefrischt (stärkster Wert zählt)
      if (effect.poison && this._talent('poisonImmune') <= 0) {
        this.poisonDps = this.poisonTime > 0 ? Math.max(this.poisonDps, effect.poison.dps) : effect.poison.dps;
        this.poisonTime = Math.max(this.poisonTime, effect.poison.duration);
      }
      if (effect.slow && this._talent('slowImmune') <= 0) {
        this.slowFactor = this.slowTime > 0 ? Math.min(this.slowFactor, effect.slow.factor) : effect.slow.factor;
        this.slowTime = Math.max(this.slowTime, effect.slow.duration);
      }
    }

    // Geteilter Schaden (Talent „Seelenbund“: Treffer an der Bestie) – ohne Rüstung, Schild und Talent-Auslöser
    takeSharedDamage(amount) {
      if (this.dead || !this.classDef || this.buffs.invulnerable || this.passiveInvuln > 0 || amount <= 0) return 0;
      this.hp -= amount;
      if (this.undyingTime > 0 && this.hp < 1) this.hp = 1;
      this.hurtFlash = 0.15;
      if (this.hp <= 0) this._lethal();
      return amount;
    }

    heal(amount) {
      if (this.dead || !this.classDef) return 0;
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + amount * (1 + this._talent('healingReceived')));
      const healed = this.hp - before;
      if (this.allies && healed > 0) this.allies.onPlayerHealed(healed); // „Seelenbund“: Bestie heilt mit
      return healed;
    }

    restoreMana(amount) {
      if (this.maxMana > 0) this.mana = Math.min(this.maxMana, this.mana + amount);
    }

    _die() {
      this.hp = 0;
      this.dead = true;
      this.poisonTime = 0;
      this.slowTime = 0;
      this.slowFactor = 1;
    }

    revive() {
      if (!this.classDef) return;
      this.dead = false;
      this.hp = this.maxHp;
      this.mana = this.maxMana;
      this.poisonTime = 0;
      this.slowTime = 0;
      this.slowFactor = 1;
      this.attackCooldown = 0;
      this.attackAnim = 0;
      this.movementLocked = false;
      this.nextAttackCrit = false;
      this.renderLift = 0;
      this.shieldCooldown = 0;
      this.lastStandCooldown = 0;
      this.passiveInvuln = 0;
      this.nextAttackCritBonus = 0;
      this.shield = this.shieldTime = 0;
      this.invisibleTime = 0;
      this.undyingTime = 0;
    }

    clearClass() {
      this.classId = null;
      this.classDef = null;
      this.maxHp = this.hp = 0;
      this.maxMana = this.mana = 0;
      this.attackCooldown = 0;
      this.attackAnim = 0;
      this.dead = false;
      this.poisonTime = 0;
      this.slowTime = 0;
      this.slowFactor = 1;
      this.movementLocked = false;
      this.nextAttackCrit = false;
      this.renderLift = 0;
    }

    setClass(classId) {
      const def = G.classes[classId];
      if (!def) throw new Error(`Unbekannte Klasse: ${classId}`);
      this.classId = classId;
      this.classDef = def;
      this.maxHp = this.hp = this._computeMaxHp();
      this.maxMana = this.mana = this._computeMaxMana();
      this.attackCooldown = 0;
      this.attackAnim = 0;
      this.dead = false;
    }

    setPosition(x, y) {
      this.x = clamp(x, this.radius, this.worldWidth - this.radius);
      this.y = clamp(y, this.radius, this.worldHeight - this.radius);
      this.prevX = this.x;
      this.prevY = this.y;
    }

    // aim: Mausposition in WELT-Koordinaten (bereits um die Kamera korrigiert).
    update(dt, input, aim, combat) {
      this.prevX = this.x;
      this.prevY = this.y;
      const def = this.classDef;
      if (!def || this.dead) return;

      // Zustände: Gift (ignoriert Rüstung), Verlangsamung
      if (this.hurtFlash > 0) this.hurtFlash -= dt;
      if (this.shieldCooldown > 0) this.shieldCooldown -= dt;
      if (this.lastStandCooldown > 0) this.lastStandCooldown -= dt;
      if (this.passiveInvuln > 0) this.passiveInvuln -= dt;
      if (this.hasPassive('infinity')) this.heal(this.maxHp * G.itemData.passives.infinity.regen * dt);
      // Talente: Regeneration (Anteil max. Leben pro Sekunde), Schild, Unsichtbarkeit, Unbeugsam
      const regen = this._talent('hpRegen');
      if (regen > 0 && !this.dead) this.heal(this.maxHp * regen * dt);
      if (this.shieldTime > 0) {
        this.shieldTime -= dt;
        if (this.shieldTime <= 0) this.shield = 0;
      }
      if (this.invisibleTime > 0) this.invisibleTime -= dt;
      if (this.undyingTime > 0) this.undyingTime -= dt;
      if (this.poisonTime > 0) {
        this.poisonTime -= dt;
        this.hp -= this.poisonDps * dt;
        if (this.hp <= 0) {
          this._lethal();
          if (this.dead) return;
        }
      }
      if (this.slowTime > 0) {
        this.slowTime -= dt;
        if (this.slowTime <= 0) this.slowFactor = 1;
      }

      // Bewegung – unabhängig vom Angriff, also auch während des Angriffs möglich
      // (außer bei Sprung/Rolle: dann bewegt das AbilitySystem den Spieler)
      const axis = input.readMoveAxis();
      this.moveDirX = axis.x;
      this.moveDirY = axis.y;
      if (!this.movementLocked) {
        const speed = this.getMoveSpeed();
        this.x = clamp(this.x + axis.x * speed * dt, this.radius, this.worldWidth - this.radius);
        this.y = clamp(this.y + axis.y * speed * dt, this.radius, this.worldHeight - this.radius);
        // Laufanimation + Staubwolken (nur Darstellung)
        this.moving = axis.x !== 0 || axis.y !== 0;
        if (this.moving) {
          this.walkPhase += dt * speed * 0.055;
          this._dustTimer -= dt;
          if (this._dustTimer <= 0 && this.particles) {
            this._dustTimer = 0.18;
            this.particles.emit('dust', this.x - axis.x * this.radius * 0.6, this.y - axis.y * this.radius * 0.6 + this.radius * 0.5);
          }
        } else {
          this.walkPhase *= 0.8; // Füße zurück in Ruhestellung
        }
      } else {
        this.moving = false;
      }
      this.lookTime += dt;
      this.refreshLook();
      this._emitLookParticles(dt);

      // Zielen: Winkel von der (neuen) Spielerposition zum Mauspunkt in der Welt
      const dx = aim.x - this.x;
      const dy = aim.y - this.y;
      if (dx !== 0 || dy !== 0) this.aimAngle = Math.atan2(dy, dx);

      if (this.maxMana > 0) this.mana = Math.min(this.maxMana, this.mana + this.getManaRegen() * dt);
      if (this.attackAnim > 0) this.attackAnim -= dt;
      if (this.noManaTimer > 0) this.noManaTimer -= dt;

      // Angriff: Abklingzeit wird exakt fortgeschrieben, damit die Angriffsrate bei
      // gedrückter Maustaste nicht von der Tick-Länge abhängt.
      this.attackCooldown -= dt;
      const attack = this.getBasicAttack();
      if (input.mouse.leftDown && this.attackCooldown <= 0 && !this.movementLocked) {
        const manaCost = attack.manaCost * this.getManaCostMultiplier();
        if (this.mana >= manaCost) {
          this.mana -= manaCost;
          this.attackCooldown += attack.cooldown / this.getAttackSpeedMultiplier();
          this.attackAngle = this.aimAngle;
          this.attackAnim = attack.animTime;
          combat.performAttack(this);
        } else {
          this.attackCooldown = 0;
          if (this.noManaTimer <= 0) {
            combat.showText(this.x, this.y - this.radius - 14, G.t('msg.noMana'), 'info');
            this.noManaTimer = this.cfg.noManaHintInterval;
          }
        }
      } else if (this.attackCooldown < 0) {
        this.attackCooldown = 0;
      }
    }

    // 0 = Angriff gerade ausgelöst … 1 = Animation fertig; -1 = keine Animation aktiv
    attackProgress() {
      if (!this.classDef || this.attackAnim <= 0) return -1;
      return 1 - this.attackAnim / this.classDef.attack.animTime;
    }

    render(ctx, alpha) {
      const x = this.prevX + (this.x - this.prevX) * alpha;
      let y = this.prevY + (this.y - this.prevY) * alpha;

      // Sprung: Schatten am Boden, Figur angehoben
      if (this.renderLift > 0) {
        ctx.beginPath();
        ctx.ellipse(x, y + this.radius * 0.6, this.radius, this.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fill();
        y -= this.renderLift;
      }

      if (!this.classDef) {
        ctx.beginPath();
        ctx.arc(x, y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.cfg.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = this.cfg.outline;
        ctx.stroke();
        return;
      }

      if (this.dead) ctx.globalAlpha = 0.4;
      else if (this.invisibleTime > 0) ctx.globalAlpha = 0.3; // Talent: unsichtbar
      else if (this.buffs.invulnerable) ctx.globalAlpha = 0.6;
      // Talent-Schild: heller Ring, Dicke nach verbleibendem Schild
      if (this.shield > 0) {
        ctx.beginPath();
        ctx.arc(x, y, this.radius + 8, 0, Math.PI * 2);
        ctx.lineWidth = 2 + Math.min(4, (this.shield / Math.max(1, this.maxHp)) * 20);
        ctx.strokeStyle = 'rgba(200, 230, 255, 0.85)';
        ctx.stroke();
      }
      // Zustandsringe: grün = vergiftet, blau = verlangsamt
      if (this.poisonTime > 0 || this.slowTime > 0) {
        ctx.beginPath();
        ctx.arc(x, y, this.radius + 6, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = this.poisonTime > 0 ? 'rgba(125, 220, 58, 0.8)' : 'rgba(111, 195, 255, 0.8)';
        ctx.stroke();
      }
      // Aura aktiver Stärkungen (z. B. Schattenmonarch: violettes Leuchten)
      if (this.buffs.aura && G.enemyVisuals) {
        const pulse = 0.5 + 0.5 * Math.sin(this.lookTime * 5);
        ctx.beginPath();
        ctx.arc(x, y, this.radius + 10 + pulse * 4, 0, Math.PI * 2);
        ctx.fillStyle = G.enemyVisuals.hexAlpha(this.buffs.aura, 0.18 + 0.12 * pulse);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = G.enemyVisuals.hexAlpha(this.buffs.aura, 0.7);
        ctx.stroke();
      }
      // Leichtes Wippen beim Laufen
      const bob = this.moving ? Math.abs(Math.sin(this.walkPhase)) * 1.5 : 0;
      // Verwandlung (Talente): Figur größer zeichnen
      const tScale = this.buffs.transformScale || 1;
      if (tScale !== 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(tScale, tScale);
        ctx.translate(-x, -y);
      }
      // Ausrüstung auch bei pausiertem Spiel sofort zeigen (nur Versionsvergleich, baut nur bei Änderung neu)
      this.refreshLook();
      if (this.look && G.equipmentLook) {
        // Ebenen: Auren → Füße → Waffe → Körper (Cache) → Schild/Bogen → Schimmer
        G.equipmentLook.draw(ctx, this.look, this.classDef, x, y - bob, this.radius, this.aimAngle, this.attackAngle, this.attackProgress(), {
          time: this.lookTime,
          walk: this.walkPhase,
          res: this.renderScale,
        });
      } else {
        if (G.equipmentLook) G.equipmentLook.drawPlainFeet(ctx, this.classDef, x, y, this.radius, this.aimAngle, this.walkPhase);
        G.classVisuals.draw(ctx, this.classDef, x, y - bob, this.radius, this.aimAngle, this.attackAngle, this.attackProgress());
      }
      if (tScale !== 1) ctx.restore();
      if (this.hurtFlash > 0) {
        ctx.beginPath();
        ctx.arc(x, y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 60, 60, 0.5)';
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    serialize() {
      return {
        x: Math.round(this.x * 100) / 100,
        y: Math.round(this.y * 100) / 100,
        classId: this.classId,
        hp: Math.round(this.hp * 10) / 10,
        mana: Math.round(this.mana * 10) / 10,
      };
    }

    deserialize(data) {
      if (!data || !Number.isFinite(data.x) || !Number.isFinite(data.y)) {
        throw new Error('Ungültige Spielerposition');
      }
      if (data.classId == null) {
        this.clearClass();
      } else if (Object.prototype.hasOwnProperty.call(G.classes, data.classId)) {
        this.setClass(data.classId);
        if (Number.isFinite(data.hp)) this.hp = clamp(data.hp, 1, this.maxHp);
        if (Number.isFinite(data.mana)) this.mana = clamp(data.mana, 0, this.maxMana);
      } else {
        throw new Error(`Unbekannte Klasse: ${data.classId}`);
      }
      this.setPosition(data.x, data.y);
    }
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  G.Player = Player;
})();
