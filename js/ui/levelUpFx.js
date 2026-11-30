// Auffällige Levelaufstiegs-Animation: Lichtsäule, Ringe und Funken am Spieler,
// goldenes Aufleuchten des Bildschirms. Alles gepoolt, nur Canvas.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const DURATION = 1.6;
  const SPARKS = 48;

  class LevelUpFx {
    constructor() {
      this.time = DURATION; // inaktiv
      this.sparks = new G.Pool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0, hue: 0 }), SPARKS, SPARKS * 2);
    }

    get active() {
      return this.time < DURATION;
    }

    trigger(x, y) {
      this.time = 0;
      for (let i = 0; i < SPARKS; i++) {
        const s = this.sparks.acquire();
        if (!s) break;
        const a = Math.random() * TAU;
        const speed = 80 + Math.random() * 220;
        s.x = x;
        s.y = y;
        s.vx = Math.cos(a) * speed;
        s.vy = Math.sin(a) * speed - 120;
        s.life = 0.7 + Math.random() * 0.8;
        s.size = 2 + Math.random() * 3;
        s.hue = Math.random() < 0.5 ? 0 : 1;
      }
    }

    clear() {
      this.time = DURATION;
      this.sparks.releaseAll();
    }

    update(dt) {
      if (this.time < DURATION) this.time += dt;
      const list = this.sparks.active;
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.sparks.releaseAt(i);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 180 * dt; // leichte Schwerkraft
        s.vx *= 0.98;
      }
    }

    // In Weltkoordinaten (nach dem Spieler zeichnen)
    renderWorld(ctx, px, py) {
      const t = this.time;
      if (t < DURATION) {
        const k = t / DURATION;
        // Lichtsäule
        // weich ein- und ausblenden (statt hartem Einsetzen)
        const fadeIn = Math.min(1, t / 0.12);
        const alpha = Math.max(0, 1 - k) * (1 - k) * 0.6 * fadeIn;
        ctx.fillStyle = `rgba(255, 225, 120, ${alpha})`;
        const w = 46 * (1 - k * 0.5) * (0.4 + 0.6 * fadeIn);
        const h = 260 * (0.3 + 0.7 * fadeIn);
        ctx.fillRect(px - w / 2, py - h, w, h);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.fillRect(px - w / 6, py - h, w / 3, h);
        // Drei Ringe nacheinander
        for (let r = 0; r < 3; r++) {
          const rk = (t - r * 0.18) / 0.9;
          if (rk <= 0 || rk >= 1) continue;
          const ek = 1 - (1 - rk) * (1 - rk); // easeOut
          ctx.beginPath();
          ctx.arc(px, py, 20 + ek * 140, 0, TAU);
          ctx.lineWidth = 6 * (1 - rk);
          ctx.strokeStyle = `rgba(255, 210, 63, ${1 - rk})`;
          ctx.stroke();
        }
      }
      const list = this.sparks.active;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        ctx.globalAlpha = Math.min(1, s.life * 2);
        ctx.fillStyle = s.hue ? '#ffd23f' : '#fff6c0';
        ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      }
      ctx.globalAlpha = 1;
    }

    // In Bildschirmkoordinaten (goldenes Aufleuchten)
    renderScreen(ctx, viewW, viewH) {
      if (this.time >= 0.5) return;
      const a = (1 - this.time / 0.5) * 0.28;
      ctx.fillStyle = `rgba(255, 215, 90, ${a})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  G.LevelUpFx = LevelUpFx;
})();
