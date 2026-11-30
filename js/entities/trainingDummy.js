// Übungspuppe: nimmt Schaden, zeigt Lebensbalken, füllt sich nach kurzer Pause wieder auf.
// Erfüllt die Ziel-Schnittstelle des CombatSystems: x, y, radius, isAlive(), takeDamage(amount).
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  class TrainingDummy {
    constructor(x, y, cfg) {
      this.x = x;
      this.y = y;
      this.radius = cfg.radius;
      this.maxHp = cfg.maxHp;
      this.hp = cfg.maxHp;
      this.regenDelay = cfg.regenDelay;
      this.sinceHit = Infinity;
      this.flash = 0;
    }

    isAlive() {
      return true; // Puppen gehen nicht kaputt
    }

    takeDamage(amount) {
      this.hp = Math.max(0, this.hp - amount);
      this.sinceHit = 0;
      this.flash = 0.1;
    }

    // Puppen zeigen nur Schaden über Zeit (Brennen/Gift/Blutung); Verlangsamung/Betäubung wirkungslos
    applyStatus(effects) {
      for (const key of ['burn', 'poison', 'bleed']) {
        const e = effects[key];
        if (!e) continue;
        this.dot = this.dot || {};
        const cur = this.dot[key];
        this.dot[key] = { dps: cur && cur.time > 0 ? Math.max(cur.dps, e.dps) : e.dps, time: Math.max(cur ? cur.time : 0, e.duration) };
      }
    }

    update(dt) {
      this.sinceHit += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.dot) {
        for (const key in this.dot) {
          const d = this.dot[key];
          if (d.time <= 0) continue;
          d.time -= dt;
          this.hp = Math.max(0, this.hp - d.dps * dt);
          this.sinceHit = 0;
        }
      }
      if (this.hp < this.maxHp && this.sinceHit >= this.regenDelay) this.hp = this.maxHp;
    }

    render(ctx) {
      const r = this.radius;
      // Holzpfahl mit Strohkopf
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, TAU);
      ctx.fillStyle = this.flash > 0 ? '#ffffff' : '#c9a35b';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#6b4a1f';
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.x - r - 6, this.y);
      ctx.lineTo(this.x + r + 6, this.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(this.x, this.y, r * 0.35, 0, TAU);
      ctx.fillStyle = '#b5302a';
      ctx.fill();

      if (this.hp < this.maxHp) {
        const w = 40;
        const bx = this.x - w / 2;
        const by = this.y - r - 14;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(bx - 1, by - 1, w + 2, 7);
        ctx.fillStyle = '#e5534b';
        ctx.fillRect(bx, by, (w * this.hp) / this.maxHp, 5);
      }
    }
  }

  G.TrainingDummy = TrainingDummy;
})();
