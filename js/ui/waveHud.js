// Wellen-HUD auf dem Canvas: aktuelle Welle (groß), Einblendungen, Boss-Lebensbalken,
// Richtungspfeile zu den letzten Gegnern. Kein DOM im Game Loop.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const BANNER_DURATION = 2.8;
  const BOSS_INTRO_DURATION = 3;

  function outlinedText(ctx, text, x, y, fill, strokeWidth) {
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  class WaveHud {
    constructor() {
      this.queue = [];
      this.banner = null;
      this.bossIntro = null; // { name, title, time } – große Namenseinblendung beim Boss-Auftritt
    }

    // Boss-Auftritt: Name fährt mit Balken von den Seiten ein (unabhängig von den Bannern)
    showBossIntro(name, title) {
      this.bossIntro = { name, title: title || '', time: 0 };
    }

    showBanner(title, subtitle, color) {
      const b = { title, subtitle: subtitle || '', color: color || '#ffffff', time: 0 };
      if (this.banner) this.queue.push(b);
      else this.banner = b;
    }

    clearBanners() {
      this.queue.length = 0;
      this.banner = null;
      this.bossIntro = null;
    }

    update(dt) {
      if (this.bossIntro) {
        this.bossIntro.time += dt;
        if (this.bossIntro.time >= BOSS_INTRO_DURATION) this.bossIntro = null;
      }
      if (!this.banner) return;
      this.banner.time += dt;
      if (this.banner.time >= BANNER_DURATION) this.banner = this.queue.shift() || null;
    }

    render(ctx, viewW, viewH, waves, enemySystem, camera, worldName, scale) {
      this._scale = scale || 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      if (worldName) {
        ctx.font = 'bold 12px system-ui, sans-serif';
        outlinedText(ctx, worldName.toUpperCase(), viewW / 2, 13, '#c9d1d9', 3);
      }

      // Aktuelle Welle (oben Mitte, groß)
      const boss = waves.isBossWave(waves.wave);
      ctx.font = 'bold 34px system-ui, sans-serif';
      outlinedText(ctx, G.t('wave.title', { wave: waves.wave }), viewW / 2, 46, boss ? '#ff7a5a' : '#ffffff', 5);
      ctx.font = '14px system-ui, sans-serif';
      let info = '';
      if (waves.state === 'countdown') info = G.t('wave.countdown', { seconds: Math.ceil(waves.countdown) });
      else if (waves.state === 'active') info = G.t('wave.remaining', { count: waves.remainingEnemies() });
      if (info) outlinedText(ctx, info, viewW / 2, 66, '#c9d1d9', 3);

      // Großer Lebensbalken für Boss / Mini-Boss
      const f = enemySystem.featured;
      if (f && f.alive) {
        const isBoss = f.def.category === 'boss';
        const w = Math.min(isBoss ? 620 : 420, viewW - (viewW < 700 ? 160 : 40)); // schmal: Platz für die Buttons rechts
        const h = isBoss ? 20 : 14;
        const x = (viewW - w) / 2;
        const y = 92;
        ctx.font = `bold ${isBoss ? 18 : 15}px system-ui, sans-serif`;
        const label = f.enraged ? G.t('wave.bossEnraged', { name: f.def.name }) : f.def.name;
        outlinedText(ctx, label, viewW / 2, y - 6, isBoss ? '#ffb07a' : '#ffd23f', 4);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        ctx.fillStyle = '#3a1010';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = f.enraged ? '#ff3b3b' : isBoss ? '#d6452f' : '#e0a030';
        ctx.fillRect(x, y, (w * f.hp) / f.maxHp, h);
        // Markierung für die Wut-Schwelle
        if (f.def.enrage && !f.enraged) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
          ctx.fillRect(x + w * f.def.enrage.threshold - 1, y, 2, h);
        }
        ctx.font = '12px system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        outlinedText(ctx, `${Math.ceil(f.hp)} / ${f.maxHp}`, viewW / 2, y + h / 2 + 1, '#ffffff', 3);
        ctx.textBaseline = 'alphabetic';
      }

      // Pfeile zu den letzten Gegnern außerhalb des Bildschirms
      if (waves.state === 'active' && waves.queue.length === 0 && enemySystem.aliveCount() <= 5) {
        this._renderIndicators(ctx, viewW, viewH, enemySystem, camera);
      }

      // Boss-Auftritt: dunkle Balken oben/unten, Name groß in der unteren Bildhälfte
      const bi = this.bossIntro;
      if (bi) {
        const t = bi.time;
        const inK = Math.min(1, t / 0.4);
        const outK = Math.min(1, (BOSS_INTRO_DURATION - t) / 0.5);
        const k = Math.max(0, Math.min(inK, outK));
        const ease = 1 - (1 - k) * (1 - k);
        const barH = 46 * ease;
        ctx.fillStyle = `rgba(0, 0, 0, ${0.55 * k})`;
        ctx.fillRect(0, 0, viewW, barH);
        ctx.fillRect(0, viewH - barH, viewW, barH);
        ctx.save();
        ctx.globalAlpha = k;
        const slide = (1 - ease) * 120;
        ctx.font = 'bold 44px system-ui, sans-serif';
        outlinedText(ctx, bi.name, viewW / 2 - slide, viewH * 0.68, '#ff7a5a', 7);
        ctx.fillStyle = `rgba(255, 122, 90, ${0.8 * k})`;
        const lw = Math.min(360, viewW * 0.5) * ease;
        ctx.fillRect(viewW / 2 - lw / 2 + slide, viewH * 0.68 + 12, lw, 3);
        if (bi.title) {
          ctx.font = 'bold 18px system-ui, sans-serif';
          outlinedText(ctx, bi.title, viewW / 2 + slide, viewH * 0.68 + 38, '#ffffff', 4);
        }
        ctx.restore();
      }

      // Einblendung (Mitte)
      const b = this.banner;
      if (b) {
        const t = b.time;
        const alpha = Math.min(1, t / 0.3, (BANNER_DURATION - t) / 0.6);
        const scale = 1 + Math.max(0, 0.3 - t) * 1.2;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(viewW / 2, viewH * 0.36);
        ctx.scale(scale, scale);
        ctx.font = 'bold 64px system-ui, sans-serif';
        outlinedText(ctx, b.title, 0, 0, b.color, 8);
        if (b.subtitle) {
          ctx.font = 'bold 24px system-ui, sans-serif';
          outlinedText(ctx, b.subtitle, 0, 40, '#ffffff', 5);
        }
        ctx.restore();
      }
    }

    _renderIndicators(ctx, viewW, viewH, enemySystem, camera) {
      const list = enemySystem.enemies;
      const cx = viewW / 2;
      const cy = viewH / 2;
      const margin = 28;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        const sx = (e.x - camera.renderX) / this._scale; // HUD kann verkleinert sein
        const sy = (e.y - camera.renderY) / this._scale;
        if (sx >= 0 && sx <= viewW && sy >= 0 && sy <= viewH) continue;
        const ang = Math.atan2(sy - cy, sx - cx);
        // Schnittpunkt mit dem Bildschirmrand
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const tx = dx !== 0 ? (cx - margin) / Math.abs(dx) : Infinity;
        const ty = dy !== 0 ? (cy - margin) / Math.abs(dy) : Infinity;
        const d = Math.min(tx, ty);
        ctx.save();
        ctx.translate(cx + dx * d, cy + dy * d);
        ctx.rotate(ang);
        ctx.fillStyle = e.def.category === 'boss' || e.def.category === 'miniboss' ? '#ff7a3a' : '#ff4a4a';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-8, -9);
        ctx.lineTo(-8, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  G.WaveHud = WaveHud;
})();
