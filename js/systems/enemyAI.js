// Gegner-KI: Bewegung (Verhalten), Auswahl und Ausführung von Aktionen (Angriffe, Fähigkeiten,
// Boss-Muster). Arbeitet nur mit Daten aus js/data/enemies.js und der EnemySystem-Schnittstelle:
//   sys.player, sys.world, sys.spawnHostile(), sys.spawnGroundAoe(), sys.spawnEnemy(),
//   sys.countMinions(), sys.canSpawnMore(), sys.spawnEffect(), sys.onBossEnrage()
//   Patch 0.3 (optional): sys.targetFor(e, dt), sys.damageTarget(), sys.hitArea(), sys.touching() –
//   Ziel ist der Spieler oder ein Verbündeter (e.target); Flächenangriffe treffen alle.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  const RECOVER = Object.freeze({
    melee: 0.25, shoot: 0.2, explode: 0, charge: 0.5, blink: 0.3,
    summon: 0.3, nova: 0.3, slam: 0.4, spiral: 0.3, barrage: 0.3,
  });

  // Aktuelles Ziel (Spieler oder Verbündeter, gesetzt in update über sys.targetFor)
  function target(e, sys) {
    return e.target || sys.player;
  }

  function hitTarget(sys, t, amount, effect, attacker) {
    return sys.damageTarget ? sys.damageTarget(t, amount, effect, attacker) : t.takeDamage(amount, effect, attacker);
  }

  // Flächenschaden um (x, y): Spieler und Verbündete
  function hitArea(sys, x, y, radius, amount, effect, attacker) {
    if (sys.hitArea) return sys.hitArea(x, y, radius, amount, effect, attacker);
    const p = sys.player;
    const dx = p.x - x;
    const dy = p.y - y;
    return dx * dx + dy * dy <= (radius + p.radius) * (radius + p.radius) ? p.takeDamage(amount, effect, attacker) : 0;
  }

  function clampToWorld(e, world) {
    const r = e.radius;
    if (e.x < r) e.x = r;
    else if (e.x > world.width - r) e.x = world.width - r;
    if (e.y < r) e.y = r;
    else if (e.y > world.height - r) e.y = world.height - r;
  }

  // ---------- Bewegung ----------

  function chaseStopDistance(e, p) {
    const a = e.def.attack;
    if (a.type === 'melee') return e.radius + p.radius + a.range * 0.8;
    if (a.type === 'explode') return e.radius + p.radius + a.triggerRange * 0.5;
    return e.radius + p.radius;
  }

  function moveBehavior(e, dt, p, dx, dy, dist) {
    const def = e.def;
    const nx = dist > 0 ? dx / dist : 0;
    const ny = dist > 0 ? dy / dist : 0;
    let mx = 0;
    let my = 0;
    let speedFactor = 1;

    switch (def.behavior) {
      case 'zigzag': {
        if (dist > chaseStopDistance(e, p)) {
          const wave = Math.sin(e.animTime * 6) * 0.9;
          mx = nx - ny * wave;
          my = ny + nx * wave;
          const len = Math.sqrt(mx * mx + my * my) || 1;
          mx /= len;
          my /= len;
        }
        break;
      }
      case 'kite':
      case 'boss': {
        const m = def.movement;
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeDir = -e.strafeDir;
          e.strafeTimer = 1.5 + Math.random() * 2;
        }
        if (dist < m.minRange) {
          mx = -nx;
          my = -ny;
        } else if (dist > m.maxRange) {
          mx = nx;
          my = ny;
        } else {
          // Seitwärts kreisen, leicht Richtung Wunschabstand korrigieren
          const correction = (dist - m.preferredRange) / (m.maxRange - m.minRange);
          mx = -ny * e.strafeDir + nx * correction;
          my = nx * e.strafeDir + ny * correction;
          speedFactor = 0.6;
        }
        break;
      }
      default: // chase
        if (dist > chaseStopDistance(e, p)) {
          mx = nx;
          my = ny;
        }
    }

    const step = e.speed * speedFactor * e.slowFactor * dt;
    e.x += mx * step;
    e.y += my * step;
  }

  // ---------- Aktionen ----------

  function canUse(e, a, dist, sys) {
    const p = target(e, sys);
    switch (a.type) {
      case 'melee': return dist <= a.range + e.radius + p.radius;
      case 'shoot': return dist <= a.range;
      case 'explode': return dist <= a.triggerRange + e.radius + p.radius;
      case 'charge': return a.minRange === undefined || (dist >= a.minRange && dist <= a.maxRange);
      case 'blink':
        if (a.mode === 'away') return dist <= a.maxDist;
        return dist >= a.minDist;
      case 'summon': return sys.countMinions(e.serial) < a.maxMinions && sys.canSpawnMore();
      default: return dist <= (a.range || 600); // nova, slam, spiral, barrage
    }
  }

  function startAction(e, a, index, sys) {
    e.action = a;
    e.state = 'windup';
    e.stateTime = e.stateDuration = a.windup;
    if (index >= 0) e.cooldowns[index] = (a.cooldown || 0) * e.cooldownMult + a.windup;
    if (a.type === 'charge') {
      // Richtung wird zu Beginn festgelegt und angezeigt → Spieler kann ausweichen
      const t = target(e, sys);
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      e.chargeDirX = dx / len;
      e.chargeDirY = dy / len;
      e.facing = Math.atan2(dy, dx);
    }
  }

  function enterRecover(e, a) {
    e.state = 'recover';
    e.stateTime = e.stateDuration = RECOVER[a.type] || 0.2;
  }

  function actionDamage(e, a) {
    return e.damage * (a.damageMult || 1) * e.markDealt; // Flüche (Talente) senken den Schaden
  }

  function fire(e, sys, angle, a) {
    sys.spawnHostile(
      e.x + Math.cos(angle) * e.radius,
      e.y + Math.sin(angle) * e.radius,
      angle,
      a.projectile,
      actionDamage(e, a),
      a.effect || null
    );
  }

  function executeAction(e, sys) {
    const a = e.action;
    const p = target(e, sys);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const toPlayer = Math.atan2(dy, dx);

    switch (a.type) {
      case 'melee': {
        let dealt = 0;
        if (a.aoe) {
          // Rundumschlag: trifft Spieler und Verbündete im Umkreis
          dealt = hitArea(sys, e.x, e.y, a.aoe + e.radius, actionDamage(e, a), a.effect || null, e);
        } else if (dist <= a.range + e.radius + p.radius) {
          dealt = hitTarget(sys, p, actionDamage(e, a), a.effect || null, e); // e = Nahkampf-Angreifer (Talente)
        }
        if (a.lifesteal && dealt > 0) e.heal(dealt * a.lifesteal);
        sys.spawnEffect(a.aoe ? 'slam' : 'slash', a.aoe ? e.x : e.x + Math.cos(toPlayer) * e.radius, a.aoe ? e.y : e.y + Math.sin(toPlayer) * e.radius, a.aoe ? a.aoe + e.radius : a.range + 10, 0.25, '#ffffff');
        break;
      }
      case 'shoot': {
        const count = a.count || 1;
        const spread = (a.spread || 0) * DEG;
        for (let k = 0; k < count; k++) {
          const angle = count > 1 ? toPlayer - spread / 2 + (spread * k) / (count - 1) : toPlayer;
          fire(e, sys, angle, a);
        }
        break;
      }
      case 'explode': {
        hitArea(sys, e.x, e.y, a.radius, actionDamage(e, a), a.effect || null, null); // Explosion trifft alle
        sys.spawnEffect('explosion', e.x, e.y, a.radius, 0.35, '#ff7a1a');
        e.noReward = true; // selbst gesprengt = keine Belohnung
        e.hp = 0;
        e.alive = false;
        return;
      }
      case 'charge':
        e.state = 'charge';
        e.stateTime = e.stateDuration = a.duration;
        e.chargeHit = false;
        return;
      case 'blink': {
        let tx;
        let ty;
        const nx = dist > 0 ? dx / dist : 1;
        const ny = dist > 0 ? dy / dist : 0;
        if (a.mode === 'away') {
          tx = e.x - nx * a.distance;
          ty = e.y - ny * a.distance;
        } else if (a.mode === 'behind') {
          const look = p.aimAngle !== undefined ? p.aimAngle : p.facing || 0;
          tx = p.x - Math.cos(look) * (a.distance + e.radius);
          ty = p.y - Math.sin(look) * (a.distance + e.radius);
        } else {
          tx = p.x - nx * (a.distance + e.radius);
          ty = p.y - ny * (a.distance + e.radius);
        }
        sys.spawnEffect('blink', e.x, e.y, e.radius + 10, 0.3, e.def.visual.accent || e.def.visual.eyes);
        e.x = e.prevX = tx;
        e.y = e.prevY = ty;
        clampToWorld(e, sys.world);
        e.prevX = e.x;
        e.prevY = e.y;
        sys.spawnEffect('blink', e.x, e.y, e.radius + 10, 0.3, e.def.visual.accent || e.def.visual.eyes);
        break;
      }
      case 'summon': {
        const free = Math.min(a.count, a.maxMinions - sys.countMinions(e.serial));
        const minionDef = G.enemies[a.minion];
        for (let k = 0; k < free; k++) {
          const ang = (TAU * k) / Math.max(1, free) + Math.random() * 0.5;
          const d = e.radius + minionDef.radius + 16;
          sys.spawnEnemy(a.minion, e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d, e.scaling, { summoned: true, ownerSerial: e.serial });
        }
        sys.spawnEffect('summon', e.x, e.y, e.radius + 30, 0.5, e.def.visual.accent || '#9b59ff');
        break;
      }
      case 'nova': {
        const offset = Math.random() * TAU;
        for (let k = 0; k < a.count; k++) fire(e, sys, offset + (TAU * k) / a.count, a);
        break;
      }
      case 'slam': {
        for (let k = 0; k < a.count; k++) {
          let tx = p.x;
          let ty = p.y;
          if (k > 0) {
            const ang = Math.random() * TAU;
            const r = a.spread * (0.4 + 0.6 * Math.random());
            tx += Math.cos(ang) * r;
            ty += Math.sin(ang) * r;
          }
          sys.spawnGroundAoe(tx, ty, a.radius, a.delay, actionDamage(e, a), a.effect || null);
        }
        break;
      }
      case 'spiral':
        e.state = 'channel';
        e.stateTime = e.stateDuration = a.duration;
        e.channelTimer = 0;
        e.channelAngle = toPlayer;
        return;
      case 'barrage':
        e.state = 'channel';
        e.stateTime = e.stateDuration = a.shots * a.interval + 0.1;
        e.channelTimer = 0;
        e.channelShots = a.shots;
        return;
    }
    enterRecover(e, a);
  }

  function updateChannel(e, dt, sys) {
    const a = e.action;
    e.channelTimer -= dt;
    if (a.type === 'spiral') {
      while (e.channelTimer <= 0) {
        for (let k = 0; k < a.arms; k++) fire(e, sys, e.channelAngle + (TAU * k) / a.arms, a);
        e.channelTimer += a.interval;
        e.channelAngle += a.turnSpeed * a.interval;
      }
    } else if (e.channelTimer <= 0 && e.channelShots > 0) {
      const t = target(e, sys);
      const toPlayer = Math.atan2(t.y - e.y, t.x - e.x);
      fire(e, sys, toPlayer + (Math.random() - 0.5) * (a.spread || 0) * DEG, a);
      e.channelShots--;
      e.channelTimer = a.interval;
    }
    e.stateTime -= dt;
    if (e.stateTime <= 0 || (a.type === 'barrage' && e.channelShots <= 0 && e.channelTimer <= 0)) enterRecover(e, a);
  }

  function updateCharge(e, dt, sys) {
    const a = e.action;
    const step = a.speed * dt;
    e.x += e.chargeDirX * step;
    e.y += e.chargeDirY * step;
    const bx = e.x;
    const by = e.y;
    clampToWorld(e, sys.world);
    const hitWall = bx !== e.x || by !== e.y;
    if (!e.chargeHit) {
      // Ansturm = Nahkampf: trifft den Ersten, der im Weg steht (Spieler oder Verbündeter)
      let hit = null;
      if (sys.touching) hit = sys.touching(e.x, e.y, e.radius + 4);
      else {
        const p = sys.player;
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const reach = e.radius + p.radius + 4;
        if (dx * dx + dy * dy <= reach * reach) hit = p;
      }
      if (hit) {
        hitTarget(sys, hit, actionDamage(e, a), a.effect || null, e);
        e.chargeHit = true;
      }
    }
    e.stateTime -= dt;
    if (e.stateTime <= 0 || hitWall) enterRecover(e, a);
  }

  // ---------- Boss ----------

  function updateBossPatterns(e, dt, sys, dist) {
    const def = e.def;
    if (!e.enraged && def.enrage && e.hp <= e.maxHp * def.enrage.threshold) {
      e.enraged = true;
      e.cooldownMult = def.enrage.cooldownMultiplier;
      e.speed = def.speed * def.enrage.speedMultiplier;
      e.patternList = def.patterns.concat(def.enrage.extraPatterns);
      sys.onBossEnrage(e);
    }
    e.patternTimer -= dt;
    if (e.patternTimer > 0) return;
    // Nächstes ausführbares Muster suchen (z. B. Beschwörung überspringen, wenn genug Diener da sind)
    const list = e.patternList;
    for (let tries = 0; tries < list.length; tries++) {
      const a = list[e.patternIndex % list.length];
      e.patternIndex++;
      if (a.type !== 'summon' || canUse(e, a, dist, sys)) {
        startAction(e, a, -1, sys);
        return;
      }
    }
    e.patternTimer = def.patternPause * e.cooldownMult;
  }

  // ---------- Zustände ----------

  // Gibt true zurück, wenn der Gegner durch Schaden über Zeit gestorben ist.
  function updateStatuses(e, dt, sys) {
    let dps = 0;
    if (e.burnTime > 0) {
      e.burnTime -= dt;
      dps += e.burnDps;
    }
    if (e.poisonTime > 0) {
      e.poisonTime -= dt;
      dps += e.poisonDps;
    }
    if (e.bleedTime > 0) {
      e.bleedTime -= dt;
      dps += e.bleedDps;
      // Talent „Blutmond“: Blutungen heilen den Spieler um einen Teil ihres Schadens
      const p = sys.player;
      const leech = p && p._talent ? p._talent('bleedLeech') : 0;
      if (leech > 0) p.heal(e.bleedDps * dt * leech);
    }
    if (e.slowTime > 0) {
      e.slowTime -= dt;
      if (e.slowTime <= 0) e.slowFactor = 1;
    }
    if (e.frozenTime > 0) e.frozenTime -= dt;
    // Markierungen/Flüche aus Talenten laufen ab
    if (e.markCount > 0) {
      let changed = false;
      for (const id in e.marks) {
        const m = e.marks[id];
        if (m.time > 0) {
          m.time -= dt;
          if (m.time <= 0) changed = true;
        }
      }
      if (changed) e._recomputeMarks();
    }
    if (dps > 0) {
      const dmg = dps * dt;
      e.hp -= dmg;
      e.dotAccum += dmg;
      e.dotTextTimer -= dt;
      if (e.dotTextTimer <= 0 && e.dotAccum >= 1) {
        if (sys.showText) sys.showText(e.x, e.y - e.radius - 6, String(Math.round(e.dotAccum)), 'dot');
        e.dotAccum = 0;
        e.dotTextTimer = 0.5;
      }
      if (e.hp <= 0) {
        e.hp = 0;
        e.alive = false;
        return true;
      }
    }
    return false;
  }

  // ---------- Haupt-Update ----------

  function update(e, dt, sys) {
    const def = e.def;
    e.prevX = e.x;
    e.prevY = e.y;
    e.animTime += dt;
    if (e.flash > 0) e.flash -= dt;
    if (def.regen) e.heal(def.regen * e.scaling.hpMult * dt);
    for (let i = 0; i < e.cooldowns.length; i++) e.cooldowns[i] -= dt;

    // Zustände: Schaden über Zeit, Verlangsamung, Betäubung
    if (updateStatuses(e, dt, sys)) return; // gestorben
    if (e.stunTime > 0) {
      e.stunTime -= dt;
      if (e.state === 'charge' || e.state === 'channel') enterRecover(e, e.action);
      clampToWorld(e, sys.world);
      return;
    }

    // Unsichtbarer Spieler (Talente): normale Gegner verlieren ihn – keine neuen Angriffe, sie bleiben stehen.
    // Bosse und Mini-Bosse sehen weiter (faire Bosskämpfe); laufende Aktionen enden normal.
    // Ziel wählen: Spieler oder Verbündeter (Bosse/Mini-Bosse immer der Spieler)
    const p = sys.targetFor ? sys.targetFor(e, dt) : sys.player;
    if (p === sys.player && p.invisibleTime > 0 && e.state === 'move' && def.category !== 'boss' && def.category !== 'miniboss') {
      clampToWorld(e, sys.world);
      return;
    }

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (e.state !== 'charge' && !(e.state === 'windup' && e.action.type === 'charge')) {
      e.facing = Math.atan2(dy, dx);
    }

    switch (e.state) {
      case 'move':
        moveBehavior(e, dt, p, dx, dy, dist);
        if (def.behavior === 'boss') {
          updateBossPatterns(e, dt, sys, dist);
        } else {
          let started = false;
          for (let i = 0; i < def.abilities.length && !started; i++) {
            const a = def.abilities[i];
            if (e.cooldowns[i + 1] <= 0 && canUse(e, a, dist, sys)) {
              startAction(e, a, i + 1, sys);
              started = true;
            }
          }
          if (!started && e.cooldowns[0] <= 0 && canUse(e, def.attack, dist, sys)) startAction(e, def.attack, 0, sys);
        }
        break;
      case 'windup':
        e.stateTime -= dt;
        if (e.stateTime <= 0) executeAction(e, sys);
        break;
      case 'charge':
        updateCharge(e, dt, sys);
        break;
      case 'channel':
        updateChannel(e, dt, sys);
        break;
      case 'recover':
        e.stateTime -= dt;
        if (e.stateTime <= 0) {
          e.state = 'move';
          if (def.behavior === 'boss') e.patternTimer = def.patternPause * e.cooldownMult;
        }
        break;
    }
    clampToWorld(e, sys.world);
  }

  G.enemyAI = Object.freeze({ update, canUse, RECOVER });
})();
