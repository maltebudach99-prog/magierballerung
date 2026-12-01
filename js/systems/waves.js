// Wellensystem: stellt Wellen aus den Gegnerdaten zusammen, lässt Gegner außerhalb des
// Bildschirms erscheinen, erkennt Wellenende, Bosswellen und Niederlage. Wird gespeichert.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  // Tempo der langsamsten Klasse (Deckel für das Gegnertempo pro Welle) – einmal aus den Klassendaten
  let slowestClassSpeed = 0;
  function slowestSpeed() {
    if (!slowestClassSpeed && G.classes) slowestClassSpeed = Math.min(...Object.values(G.classes).map((c) => c.stats.speed));
    return slowestClassSpeed || Infinity;
  }

  class WaveSystem {
    // callbacks: onWaveStart(wave, info), onWaveComplete(wave), onDefeat(wave)
    constructor({ config, enemySystem, player, camera, world, callbacks }) {
      this.cfg = config;
      this.enemySystem = enemySystem;
      this.player = player;
      this.camera = camera;
      this.world = world;
      this.callbacks = callbacks || {};
      this.worlds = null; // optional: WorldSystem (Monsterauswahl, Boss, Schwierigkeit, Belohnungen)
      this.queue = [];
      this.scaling = this.scalingFor(1);
      this._spawnPos = { x: 0, y: 0 };
      this.encircleTimer = 0;     // > 0: Sekunden bis zur Umzingelung dieser Welle
      this.encircleWarned = false;
      this.lastEncircleWave = -10;
      this.reset();
    }

    reset() {
      this.wave = 1;
      this.bestWave = 0; // höchste abgeschlossene Welle
      this.prepare(this.cfg.firstCountdown);
    }

    // Countdown bis zum (Neu-)Start der aktuellen Welle
    prepare(seconds) {
      this.state = 'countdown';
      this.countdown = seconds;
      this.queue.length = 0;
      this.encircleTimer = 0;
    }

    // ---------- Formeln (rein, testbar) ----------

    // Leben/Schaden rechnen mit dem Wellen-Versatz der Welt (waveOffset), Belohnungen mit der echten Welle.
    // damageMult = Standardgegner (× normalDamageFactor), bossDamageMult = Bosse/Mini-Bosse (ohne diesen Faktor).
    scalingFor(wave) {
      const s = this.cfg.scaling;
      const w = wave - 1;
      const e = w + (this.worlds ? this.worlds.waveOffset() : 0);
      const enemyDamage = (1 + s.damagePerWave * e) * (G.balance ? G.balance.enemyDamage : 1);
      const scaling = {
        hpMult: (1 + s.hpPerWave * e) * (G.balance ? G.balance.enemyHp : 1), // globaler Faktor: js/data/balance.js
        damageMult: enemyDamage * (s.normalDamageFactor || 1),
        bossDamageMult: enemyDamage,
        rewardMult: 1 + s.rewardPerWave * w,
        bossHpMult: (1 + s.bossHpPerWave * e) * (G.balance ? G.balance.enemyHp : 1),
        speedMult: 1 + (s.speedPerWave || 0) * e,                           // Gegnertempo pro Welle (Enemy.spawn)
        speedCap: s.speedCapFactor ? s.speedCapFactor * slowestSpeed() : Infinity,
        itemLevel: wave, // Gegenstandsstufe der Drops
        rarityBoost: 0,  // bessere Item-Seltenheit (Welt-Belohnung)
      };
      if (this.worlds) {
        const diff = this.worlds.difficulty();
        const rew = this.worlds.rewards();
        scaling.hpMult *= diff.hp;
        scaling.bossHpMult *= diff.hp;
        scaling.damageMult *= diff.damage;
        scaling.bossDamageMult *= diff.damage;
        scaling.rewardMult *= rew.multiplier;
        scaling.itemLevel += rew.itemLevelBonus;
        scaling.rarityBoost = rew.rarityBoost;
      }
      return scaling;
    }

    // Welle, nach der sich die Gegner-Freischaltung richtet (in schwereren Welten höher)
    effectiveWave(wave) {
      return wave + (this.worlds ? this.worlds.tierOffset() : 0);
    }

    budgetFor(wave) {
      const b = this.cfg.budget;
      return b.base + b.linear * wave + b.quadratic * wave * wave;
    }

    isBossWave(wave) {
      return wave % this.cfg.bossEvery === 0;
    }

    isMiniBossWave(wave) {
      return wave % this.cfg.bossEvery === this.cfg.miniBossOffset;
    }

    bossFor(wave) {
      if (this.worlds) return this.worlds.bossId(); // jede Welt hat ihren eigenen Boss
      const rot = this.cfg.bossRotation;
      return rot[(wave / this.cfg.bossEvery - 1) % rot.length];
    }

    maxAliveFor(wave) {
      const s = this.cfg.spawn;
      return Math.min(s.maxAliveCap, s.maxAliveBase + s.maxAlivePerWave * (wave - 1));
    }

    // Zusammensetzung einer Welle: { boss, miniboss, enemies: [ids] }
    compose(wave) {
      let budget = this.budgetFor(wave);
      let boss = null;
      let miniboss = null;
      if (this.isBossWave(wave)) {
        boss = this.bossFor(wave);
        budget *= this.cfg.bossWaveBudgetFactor;
      } else if (this.isMiniBossWave(wave)) {
        const eff = this.effectiveWave(wave);
        let pool;
        if (this.worlds) {
          const list = this.worlds.minibossIds().map((id) => G.enemies[id]);
          pool = list.filter((d) => d.spawn.minWave <= eff);
          if (pool.length === 0) pool = list.slice(0, 1);
        } else {
          pool = Object.values(G.enemies).filter((d) => d.category === 'miniboss' && d.spawn.minWave <= wave);
        }
        if (pool.length > 0) {
          // Neuester freigeschalteter Mini-Boss ist am wahrscheinlichsten
          pool.sort((a, b) => a.spawn.minWave - b.spawn.minWave);
          miniboss = Math.random() < 0.6 ? pool[pool.length - 1].id : pool[Math.floor(Math.random() * pool.length)].id;
          budget *= this.cfg.miniBossWaveBudgetFactor;
        }
      }

      let candidates;
      if (this.worlds) {
        // Monsterauswahl der Welt; freigeschaltet nach "effektiver" Welle
        const eff = this.effectiveWave(wave);
        const pool = this.worlds.enemyPool().map((id) => G.enemies[id]).filter((d) => d && d.spawn && d.spawn.threat);
        candidates = pool.filter((d) => d.spawn.minWave <= eff);
        if (candidates.length === 0) candidates = pool.slice().sort((a, b) => a.spawn.threat - b.spawn.threat).slice(0, 2);
      } else {
        candidates = Object.values(G.enemies).filter((d) => d.spawn && d.spawn.threat && d.spawn.minWave <= wave);
      }
      const enemies = [];
      let guard = 500;
      while (budget > 0 && guard-- > 0) {
        const affordable = candidates.filter((d) => d.spawn.threat <= budget);
        if (affordable.length === 0) break;
        let total = 0;
        for (const d of affordable) total += d.spawn.weight;
        let roll = Math.random() * total;
        let pick = affordable[affordable.length - 1];
        for (const d of affordable) {
          roll -= d.spawn.weight;
          if (roll <= 0) {
            pick = d;
            break;
          }
        }
        enemies.push(pick.id);
        budget -= pick.spawn.threat;
      }
      // Mischen, damit Typen nicht blockweise kommen
      for (let i = enemies.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = enemies[i];
        enemies[i] = enemies[j];
        enemies[j] = t;
      }
      return { boss, miniboss, enemies };
    }

    // ---------- Ablauf ----------

    startWave() {
      const comp = this.compose(this.wave);
      this.scaling = this.scalingFor(this.wave);
      this.queue = comp.enemies;
      this.spawnTimer = 0.5;
      this.enemySystem.maxAlive = this.maxAliveFor(this.wave);
      this.state = 'active';

      const featuredId = comp.boss || comp.miniboss;
      this._planEncircle(!!featuredId);
      if (featuredId) {
        const pos = this._findSpawnPosition(G.enemies[featuredId].radius);
        this.enemySystem.spawnEnemy(featuredId, pos.x, pos.y, this.scaling);
      }
      if (this.callbacks.onWaveStart) {
        this.callbacks.onWaveStart(this.wave, {
          boss: comp.boss ? G.enemies[comp.boss] : null,
          miniboss: comp.miniboss ? G.enemies[comp.miniboss] : null,
          count: comp.enemies.length + (featuredId ? 1 : 0),
        });
      }
    }

    update(dt) {
      if (this.state === 'defeat') return;
      if (this.player.dead) {
        this._defeat();
        return;
      }
      if (this.state === 'countdown') {
        this.countdown -= dt;
        if (this.countdown <= 0) this.startWave();
        return;
      }

      // active
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.queue.length > 0) {
        const s = this.cfg.spawn;
        const group = Math.min(s.groupMax, 1 + Math.floor((this.wave - 1) / s.groupPerWaves));
        for (let k = 0; k < group && this.queue.length > 0 && this.enemySystem.canSpawnMore(); k++) {
          const id = this.queue.pop();
          const pos = this._findSpawnPosition(G.enemies[id].radius);
          this.enemySystem.spawnEnemy(id, pos.x, pos.y, this.scaling);
        }
        this.spawnTimer = Math.max(s.intervalMin, s.intervalStart - s.intervalPerWave * (this.wave - 1));
      }
      if (this.encircleTimer > 0) this._updateEncircle(dt);

      if (this.queue.length === 0 && this.enemySystem.aliveCount() === 0) this._complete();
    }

    // ---------- Umzingelung ----------

    // Beim Wellenstart: kommt in dieser Welle eine Umzingelung? (Daten: cfg.encircle)
    _planEncircle(bossWave) {
      const c = this.cfg.encircle;
      this.encircleTimer = 0;
      this.encircleWarned = false;
      if (!c || bossWave || this.wave < c.fromWave || this.wave - this.lastEncircleWave < 2) return;
      if (this.queue.length < c.countMin || Math.random() >= c.chance) return;
      this.encircleTimer = c.delay;
      this.lastEncircleWave = this.wave;
    }

    _updateEncircle(dt) {
      const c = this.cfg.encircle;
      this.encircleTimer -= dt;
      if (!this.encircleWarned && this.encircleTimer <= c.warning) {
        this.encircleWarned = true;
        if (this.callbacks.onEncircleWarning) this.callbacks.onEncircleWarning();
      }
      if (this.encircleTimer <= 0) {
        this.encircleTimer = 0;
        this.encircle();
      }
    }

    // Ring aus Gegnern der Warteschlange gleichmäßig um den Spieler. Gibt die Anzahl zurück.
    encircle() {
      const c = this.cfg.encircle;
      const p = this.player;
      const want = Math.min(this.queue.length, c.countMin + Math.floor(Math.random() * (c.countMax - c.countMin + 1)));
      const offset = Math.random() * TAU;
      let n = 0;
      for (let k = 0; k < want && this.enemySystem.canSpawnMore(); k++) {
        const id = this.queue.pop();
        const r = G.enemies[id].radius;
        const ang = offset + (TAU * k) / want;
        const x = Math.max(r, Math.min(this.world.width - r, p.x + Math.cos(ang) * c.radius));
        const y = Math.max(r, Math.min(this.world.height - r, p.y + Math.sin(ang) * c.radius));
        this.enemySystem.spawnEnemy(id, x, y, this.scaling);
        n++;
      }
      return n;
    }

    _complete() {
      const finished = this.wave;
      this.bestWave = Math.max(this.bestWave, finished);
      this.player.heal(this.player.maxHp * this.cfg.waveClearHeal);
      this.wave++;
      this.prepare(this.cfg.breakDuration);
      if (this.callbacks.onWaveComplete) this.callbacks.onWaveComplete(finished);
    }

    _defeat() {
      this.state = 'defeat';
      this.queue.length = 0;
      this.enemySystem.clear();
      if (this.callbacks.onDefeat) this.callbacks.onDefeat(this.wave);
    }

    restartWave() {
      this.prepare(this.cfg.restartCountdown);
    }

    remainingEnemies() {
      return this.queue.length + this.enemySystem.aliveCount();
    }

    // Knapp außerhalb des sichtbaren Bereichs, mit Mindestabstand zum Spieler
    _findSpawnPosition(radius) {
      const s = this.cfg.spawn;
      const cam = this.camera;
      const p = this.player;
      const ring = Math.sqrt(cam.viewWidth * cam.viewWidth + cam.viewHeight * cam.viewHeight) / 2 + s.edgeMargin;
      const out = this._spawnPos;
      let best = -1;
      for (let tries = 0; tries < 12; tries++) {
        const ang = Math.random() * TAU;
        const x = Math.max(radius, Math.min(this.world.width - radius, p.x + Math.cos(ang) * ring));
        const y = Math.max(radius, Math.min(this.world.height - radius, p.y + Math.sin(ang) * ring));
        const d = Math.hypot(x - p.x, y - p.y);
        if (d > best) {
          best = d;
          out.x = x;
          out.y = y;
        }
        if (d >= s.minDistance) break;
      }
      return out;
    }

    serialize() {
      return { wave: this.wave, bestWave: this.bestWave };
    }

    deserialize(d) {
      this.wave = Number.isInteger(d.wave) && d.wave >= 1 ? d.wave : 1;
      this.bestWave = Number.isInteger(d.bestWave) && d.bestWave >= 0 ? d.bestWave : 0;
      this.prepare(this.cfg.firstCountdown); // angefangene Wellen starten nach dem Laden neu
    }
  }

  G.WaveSystem = WaveSystem;
})();
