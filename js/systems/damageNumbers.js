// Aufsteigende Schadenszahlen und kurze Hinweise in der Welt (gepoolt).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const STYLES = Object.freeze({
    normal: Object.freeze({ font: 'bold 15px system-ui, sans-serif', color: '#ffffff', life: 0.7 }),
    crit: Object.freeze({ font: 'bold 22px system-ui, sans-serif', color: '#ffd23f', life: 0.9 }),
    info: Object.freeze({ font: 'bold 14px system-ui, sans-serif', color: '#8fc8ff', life: 0.9 }),
    player: Object.freeze({ font: 'bold 16px system-ui, sans-serif', color: '#ff5a5a', life: 0.8 }),
    heal: Object.freeze({ font: 'bold 15px system-ui, sans-serif', color: '#5ee08a', life: 0.9 }),
    gold: Object.freeze({ font: 'bold 13px system-ui, sans-serif', color: '#ffd23f', life: 0.9 }),
    dot: Object.freeze({ font: 'bold 12px system-ui, sans-serif', color: '#ffae5a', life: 0.6 }),
    'item-normal': Object.freeze({ font: 'bold 13px system-ui, sans-serif', color: '#c9d1d9', life: 1.4 }),
    'item-epic': Object.freeze({ font: 'bold 14px system-ui, sans-serif', color: '#b072ff', life: 1.6 }),
    'item-legendary': Object.freeze({ font: 'bold 16px system-ui, sans-serif', color: '#ffb020', life: 2 }),
    'item-mimo': Object.freeze({ font: 'bold 18px system-ui, sans-serif', color: '#ff7ad9', life: 2.6 }),
  });

  class DamageNumbers {
    constructor(maxCount) {
      this.pool = new G.Pool(
        () => ({ x: 0, y: 0, vx: 0, text: '', style: STYLES.normal, life: 0, pop: false }),
        32,
        maxCount
      );
      this.enabled = true; // Einstellung "Schadenszahlen" (Hinweise wie Item-Funde bleiben immer sichtbar)
    }

    spawn(x, y, text, styleName) {
      if (!this.enabled && (styleName === 'normal' || styleName === 'crit' || styleName === 'dot')) return;
      const n = this.pool.acquire();
      if (!n) return; // Limit erreicht: lieber eine Zahl weglassen als ruckeln
      n.x = x;
      n.y = y;
      n.vx = (Math.random() - 0.5) * 30;
      n.text = text;
      n.style = STYLES[styleName] || STYLES.normal;
      n.life = n.style.life;
      n.pop = styleName === 'crit';
    }

    update(dt) {
      const active = this.pool.active;
      for (let i = active.length - 1; i >= 0; i--) {
        const n = active[i];
        n.life -= dt;
        if (n.life <= 0) {
          this.pool.releaseAt(i);
          continue;
        }
        n.x += n.vx * dt;
        n.y -= 45 * dt;
      }
    }

    render(ctx) {
      const active = this.pool.active;
      if (active.length === 0) return;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      for (let i = 0; i < active.length; i++) {
        const n = active[i];
        ctx.globalAlpha = Math.min(1, n.life / (n.style.life * 0.4));
        ctx.font = n.style.font;
        ctx.fillStyle = n.style.color;
        if (n.pop) {
          // Krit: kurzes "Aufploppen" (groß → normal in den ersten 0,15 s)
          const age = n.style.life - n.life;
          const s = age < 0.15 ? 1.7 - (age / 0.15) * 0.7 : 1;
          ctx.save();
          ctx.translate(n.x, n.y);
          ctx.scale(s, s);
          ctx.strokeText(n.text, 0, 0);
          ctx.fillText(n.text, 0, 0);
          ctx.restore();
          continue;
        }
        ctx.strokeText(n.text, n.x, n.y);
        ctx.fillText(n.text, n.x, n.y);
      }
      ctx.globalAlpha = 1;
    }

    clear() {
      this.pool.releaseAll();
    }
  }

  G.DamageNumbers = DamageNumbers;
})();
