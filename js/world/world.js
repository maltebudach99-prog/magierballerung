// Spielwelt: Größe und Boden-Darstellung. Gezeichnet werden nur sichtbare Kacheln (Culling).
// Aussehen (Bodenfarben, Dekoration) kommt aus dem Thema der aktuellen Arena (js/data/worlds.js).
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  // Zeichenfunktionen für Dekorationen (Mittelpunkt x/y, Größe s, Zeit t, Variante v 0…1)
  const DECOR = {
    tree(ctx, x, y, s, t, v) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 4, y + 6, s * 0.8, s * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = v > 0.5 ? '#1f4a22' : '#24532a';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.75, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2f6b33';
      ctx.beginPath();
      ctx.arc(x - s * 0.2, y - s * 0.2, s * 0.45, 0, TAU);
      ctx.fill();
    },
    flower(ctx, x, y, s, t, v) {
      const colors = ['#ff7ad9', '#ffd23f', '#9fe0ff', '#ffffff'];
      ctx.fillStyle = colors[Math.floor(v * colors.length)];
      for (let k = 0; k < 5; k++) {
        const a = (TAU * k) / 5;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#ffb020';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, TAU);
      ctx.fill();
    },
    bush(ctx, x, y, s) {
      ctx.fillStyle = '#28572b';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(x - s * 0.3 + k * s * 0.3, y + (k % 2) * 3, s * 0.32, 0, TAU);
        ctx.fill();
      }
    },
    lava(ctx, x, y, s, t, v) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 2 + v * 10);
      ctx.strokeStyle = `rgba(255, ${Math.floor(90 + 80 * pulse)}, 20, ${0.6 + 0.4 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - s, y - s * 0.3);
      ctx.lineTo(x - s * 0.3, y + s * 0.1);
      ctx.lineTo(x + s * 0.2, y - s * 0.2);
      ctx.lineTo(x + s, y + s * 0.4);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 140, 30, ${0.25 * pulse})`;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.7, 0, TAU);
      ctx.fill();
    },
    rock(ctx, x, y, s, t, v) {
      ctx.fillStyle = v > 0.5 ? '#2a1a14' : '#33231b';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.6, y + s * 0.3);
      ctx.lineTo(x - s * 0.3, y - s * 0.4);
      ctx.lineTo(x + s * 0.4, y - s * 0.3);
      ctx.lineTo(x + s * 0.6, y + s * 0.35);
      ctx.closePath();
      ctx.fill();
    },
    skull(ctx, x, y) {
      ctx.fillStyle = '#d8d0bc';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fill();
      ctx.fillRect(x - 4, y + 3, 8, 4);
      ctx.fillStyle = '#1a1010';
      ctx.fillRect(x - 3.5, y - 2, 2.5, 2.5);
      ctx.fillRect(x + 1, y - 2, 2.5, 2.5);
    },
    iceCrystal(ctx, x, y, s, t, v) {
      ctx.fillStyle = 'rgba(200, 235, 255, 0.85)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + (k - 1) * 0.5;
        const len = s * (0.7 + (k === 1 ? 0.4 : 0));
        ctx.beginPath();
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        ctx.lineTo(x + 3, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    },
    snowPile(ctx, x, y, s) {
      ctx.fillStyle = '#f2f8ff';
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.8, s * 0.35, 0, 0, TAU);
      ctx.fill();
    },
    frozenRock(ctx, x, y, s) {
      ctx.fillStyle = '#7f9fbf';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.45, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e8f6ff';
      ctx.beginPath();
      ctx.arc(x - 2, y - s * 0.2, s * 0.25, Math.PI, TAU);
      ctx.fill();
    },
    deadTree(ctx, x, y, s) {
      ctx.strokeStyle = '#2b2236';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + s * 0.5);
      ctx.lineTo(x, y - s * 0.4);
      ctx.moveTo(x, y - s * 0.1);
      ctx.lineTo(x - s * 0.4, y - s * 0.5);
      ctx.moveTo(x, y - s * 0.2);
      ctx.lineTo(x + s * 0.45, y - s * 0.6);
      ctx.stroke();
    },
    wisp(ctx, x, y, s, t, v) {
      const a = 0.4 + 0.4 * Math.sin(t * 3 + v * 20);
      ctx.fillStyle = `rgba(160, 90, 255, ${a * 0.3})`;
      ctx.beginPath();
      ctx.arc(x, y - Math.sin(t * 2 + v * 9) * 4, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(220, 190, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y - Math.sin(t * 2 + v * 9) * 4, 3, 0, TAU);
      ctx.fill();
    },
    crystal(ctx, x, y, s, t, v) {
      const glow = 0.5 + 0.5 * Math.sin(t * 2 + v * 12);
      ctx.fillStyle = `rgba(127, 227, 255, ${0.15 + 0.2 * glow})`;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = v > 0.5 ? '#7fe3ff' : '#c79bff';
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.8);
      ctx.lineTo(x + s * 0.3, y);
      ctx.lineTo(x, y + s * 0.35);
      ctx.lineTo(x - s * 0.3, y);
      ctx.closePath();
      ctx.fill();
    },
    crystalCluster(ctx, x, y, s, t, v) {
      DECOR.crystal(ctx, x - 6, y, s * 0.7, t, v);
      DECOR.crystal(ctx, x + 6, y + 2, s * 0.55, t, 1 - v);
    },
    gem(ctx, x, y, s, t, v) {
      ctx.fillStyle = ['#ff7ad9', '#ffd23f', '#5ee08a'][Math.floor(v * 3)];
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.fill();
    },
    star(ctx, x, y, s, t, v) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + v * 30));
      ctx.fillStyle = G.itemVisuals ? G.itemVisuals.HUES[Math.floor(v * 36)] : '#ffffff';
      ctx.globalAlpha = tw;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const r = k % 2 === 0 ? 7 : 2.5;
        const a = (Math.PI * k) / 4 - Math.PI / 2;
        if (k === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    },
    rainbowCrystal(ctx, x, y, s, t, v) {
      const hue = G.itemVisuals ? G.itemVisuals.HUES[G.itemVisuals.hue(t, v * 360)] : '#ff7ad9';
      ctx.fillStyle = hue;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.8);
      ctx.lineTo(x + s * 0.32, y);
      ctx.lineTo(x, y + s * 0.4);
      ctx.lineTo(x - s * 0.32, y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    },
    planet(ctx, x, y, s, t, v) {
      ctx.fillStyle = v > 0.5 ? '#3a2a7a' : '#6a2a5a';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 210, 120, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.75, s * 0.2, -0.4, 0, TAU);
      ctx.stroke();
    },
  };

  class World {
    constructor(cfg) {
      this.width = cfg.width;
      this.height = cfg.height;
      this.tileSize = cfg.tileSize;
      this.cols = Math.ceil(cfg.width / cfg.tileSize);
      this.rows = Math.ceil(cfg.height / cfg.tileSize);
      this.defaultColors = cfg.colors; // Standardfarben (ohne Thema)
      this.colors = cfg.colors;
      this.theme = null;
      this.background = null;
      this.time = 0;
    }

    // Thema einer Arena übernehmen (null = Standard)
    setTheme(theme) {
      this.theme = theme;
      this.colors = theme ? theme.ground : this.defaultColors;
      this.background = theme ? theme.background : null;
    }

    // Deterministische Variation pro Kachel (gleiche Kachel = gleiche Farbe, ohne Speicher).
    isVariantTile(col, row) {
      let h = (col * 374761393 + row * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) & 7) < 3;
    }

    _hash(col, row) {
      let h = (col * 73856093) ^ (row * 19349663) ^ 0x5bd1e995;
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    render(ctx, camX, camY, viewW, viewH, time) {
      const ts = this.tileSize;
      const startCol = Math.max(0, Math.floor(camX / ts));
      const startRow = Math.max(0, Math.floor(camY / ts));
      const endCol = Math.min(this.cols - 1, Math.floor((camX + viewW) / ts));
      const endRow = Math.min(this.rows - 1, Math.floor((camY + viewH) / ts));
      const t = time || 0;

      // Grundfläche des sichtbaren Weltausschnitts in einem Schritt
      const x0 = Math.max(0, camX);
      const y0 = Math.max(0, camY);
      const x1 = Math.min(this.width, camX + viewW);
      const y1 = Math.min(this.height, camY + viewH);
      ctx.fillStyle = this.colors.base;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

      // Varianten gesammelt zeichnen (nur ein fillStyle-Wechsel)
      ctx.fillStyle = this.colors.variant;
      for (let row = startRow; row <= endRow; row++) {
        for (let col = startCol; col <= endCol; col++) {
          if (this.isVariantTile(col, row)) ctx.fillRect(col * ts, row * ts, ts, ts);
        }
      }

      // Dekoration der Arena (nur sichtbare Kacheln)
      const deco = this.theme && this.theme.decorations;
      if (deco) {
        for (let row = startRow; row <= endRow; row++) {
          for (let col = startCol; col <= endCol; col++) {
            const h = this._hash(col, row);
            if (h >= deco.density) continue;
            const v = h / deco.density; // 0…1, für Art und Variante
            const kind = deco.kinds[Math.floor(v * deco.kinds.length) % deco.kinds.length];
            const ox = (this._hash(row, col) - 0.5) * ts * 0.5;
            DECOR[kind](ctx, col * ts + ts / 2 + ox, row * ts + ts / 2, ts * 0.35, t, (v * 7.3) % 1);
          }
        }
      }

      ctx.lineWidth = 8;
      const border = this.colors.border;
      ctx.strokeStyle = border === 'rainbow' && G.itemVisuals ? G.itemVisuals.HUES[G.itemVisuals.hue(t, 0)] : border;
      ctx.strokeRect(0, 0, this.width, this.height);
    }
  }

  G.World = World;
  G.worldDecorations = DECOR;
})();
