// Partikelsystem (Weltkoordinaten): Glut, Rauch, Splitter, Funken, Staub, Trümmer, Sterne …
// Gepoolt, Obergrenze und Dichte je nach Effektqualität (js/data/effects.js).
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  class ParticleSystem {
    constructor({ data }) {
      this.data = data;
      this.pool = new G.Pool(
        () => ({ preset: null, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 1, color: '', rot: 0, vr: 0, hue: 0 }),
        128,
        1000
      );
      this.limit = 1000;
      this.density = 1;
      this.time = 0;
    }

    setQuality(preset) {
      this.limit = preset.particleLimit;
      this.density = preset.density;
      while (this.pool.active.length > this.limit) this.pool.releaseAt(this.pool.active.length - 1);
    }

    // Einzelnes Partikel. dir (optional): Grundrichtung in Bogenmaß, spread: Streuung
    emit(kind, x, y, color, dir, spread) {
      if (this.pool.active.length >= this.limit) return null;
      const preset = this.data.particles[kind];
      if (!preset) return null;
      const p = this.pool.acquire();
      if (!p) return null;
      const a = dir === undefined ? Math.random() * TAU : dir + (Math.random() - 0.5) * (spread || 0.8);
      const speed = rand(preset.speed[0], preset.speed[1]);
      p.preset = preset;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * speed;
      p.vy = Math.sin(a) * speed;
      p.maxLife = p.life = rand(preset.life[0], preset.life[1]);
      p.size = rand(preset.size[0], preset.size[1]);
      p.rot = a;
      p.vr = (Math.random() - 0.5) * 8;
      p.hue = Math.floor(Math.random() * 36);
      if (color) p.color = color;
      else if (preset.colors === 'rainbow') p.color = '';
      else p.color = preset.colors ? preset.colors[Math.floor(Math.random() * preset.colors.length)] : '#ffffff';
      return p;
    }

    // Mehrere Partikel (Anzahl wird mit der Qualitätsdichte skaliert)
    burst(kind, x, y, count, color, dir, spread) {
      const n = Math.max(1, Math.round(count * this.density));
      for (let i = 0; i < n; i++) this.emit(kind, x, y, color, dir, spread);
    }

    // Zufällig nur mit Wahrscheinlichkeit × Dichte (für Dauer-Effekte wie Auren)
    maybe(chance, kind, x, y, color) {
      if (Math.random() < chance * this.density) this.emit(kind, x, y, color);
    }

    clear() {
      this.pool.releaseAll();
    }

    update(dt) {
      this.time += dt;
      const list = this.pool.active;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.pool.releaseAt(i);
          continue;
        }
        const pr = p.preset;
        const drag = Math.exp(-pr.drag * dt);
        p.vx *= drag;
        p.vy = p.vy * drag + pr.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (pr.grow) p.size += pr.grow * dt;
      }
    }

    render(ctx, viewX, viewY, viewW, viewH) {
      const list = this.pool.active;
      if (!list.length) return;
      const hues = G.itemVisuals ? G.itemVisuals.HUES : null;
      const x0 = viewX - 40;
      const y0 = viewY - 40;
      const x1 = viewX + viewW + 40;
      const y1 = viewY + viewH + 40;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
        const k = p.life / p.maxLife;
        const pr = p.preset;
        ctx.globalAlpha = pr.shape === 'smoke' ? k : Math.min(1, k * 2);
        ctx.fillStyle = p.color || (hues ? hues[(p.hue + Math.floor(this.time * 8)) % 36] : '#ffffff');
        switch (pr.shape) {
          case 'square':
            ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
            break;
          case 'line':
          case 'shard': {
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = pr.shape === 'shard' ? 2.5 : 1.5;
            const len = p.size;
            const c = Math.cos(p.rot);
            const s = Math.sin(p.rot);
            ctx.beginPath();
            ctx.moveTo(p.x - c * len * 0.5, p.y - s * len * 0.5);
            ctx.lineTo(p.x + c * len * 0.5, p.y + s * len * 0.5);
            ctx.stroke();
            break;
          }
          case 'star': {
            const r = p.size;
            ctx.beginPath();
            for (let j = 0; j < 8; j++) {
              const rr = j % 2 === 0 ? r : r * 0.4;
              const a = p.rot + (Math.PI * j) / 4;
              if (j === 0) ctx.moveTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
              else ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
            }
            ctx.closePath();
            ctx.fill();
            break;
          }
          default: // circle, smoke
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, TAU);
            ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  G.ParticleSystem = ParticleSystem;
})();
