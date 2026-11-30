// Wetter- und Partikeleffekte der Arenen (Blätter, Glühwürmchen, Glut, Asche, Schnee, Nebel,
// Schimmer, Funkeln, Kosmos). Partikel liegen in Bildschirmkoordinaten, verschieben sich mit der
// Kamera (Parallaxe) und werden am Rand umgebrochen. Gepoolt, keine Allokation pro Frame.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  // Verhalten je Art: Geschwindigkeit (vx, vy), Größe, Parallaxe
  const KINDS = {
    leaf: { vx: [20, 50], vy: [25, 55], size: [3, 6], parallax: 0.9, colors: ['#5f9e3a', '#8bbf4a', '#c98a2a', '#a6c95a'] },
    firefly: { vx: [-12, 12], vy: [-12, 12], size: [1.5, 3], parallax: 0.7, colors: ['#e8ff7a', '#c9ff6a'] },
    ember: { vx: [-15, 15], vy: [-70, -35], size: [1.5, 3.5], parallax: 0.8, colors: ['#ff7a1a', '#ffb020', '#ff4a1a'] },
    ash: { vx: [-10, 10], vy: [12, 28], size: [1.5, 3], parallax: 0.6, colors: ['#7a6e68', '#5a504c'] },
    snow: { vx: [-25, 5], vy: [35, 80], size: [1.5, 4], parallax: 0.85, colors: ['#ffffff', '#e8f4ff'] },
    fog: { vx: [8, 22], vy: [-3, 3], size: [120, 220], parallax: 0.4, colors: ['rgba(60, 20, 90, 0.12)', 'rgba(20, 10, 40, 0.14)'] },
    mote: { vx: [-8, 8], vy: [-20, -6], size: [1.5, 3], parallax: 0.7, colors: ['#b98bff', '#7a4dff'] },
    sparkle: { vx: [-4, 4], vy: [-6, 2], size: [2, 4.5], parallax: 0.75, colors: ['#ffffff', '#9fe0ff', '#c79bff'] },
    cosmic: { vx: [-18, 18], vy: [-18, 18], size: [1.5, 4], parallax: 0.6, colors: null },
  };

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  class WeatherSystem {
    constructor() {
      this.pool = new G.Pool(() => ({ kind: '', x: 0, y: 0, vx: 0, vy: 0, size: 0, phase: 0, color: '', hue: 0 }), 64, 256);
      this.effects = [];
      this.time = 0;
      this.lastCamX = null;
      this.lastCamY = null;
      this.viewW = 1;
      this.viewH = 1;
      this.tint = null;
      this.vignette = 0;
      this._vignetteGrad = null;
      this._vignetteKey = '';
    }

    // Wetter einer Arena setzen (theme.weather: [{ kind, count }])
    // Effektqualität: Anteil der Wetterteilchen (0..1)
    setDensity(d) {
      if (this.density === d) return;
      this.density = d;
      if (this._theme !== undefined) this.setTheme(this._theme, this.viewW, this.viewH);
    }

    setTheme(theme, viewW, viewH) {
      this._theme = theme;
      if (this.density === undefined) this.density = 1;
      this.pool.releaseAll();
      this.viewW = viewW || this.viewW;
      this.viewH = viewH || this.viewH;
      this.effects = theme ? theme.weather : [];
      this.tint = theme ? theme.tint : null;
      this.vignette = theme ? theme.vignette || 0 : 0;
      this._vignetteKey = '';
      for (const e of this.effects) {
        const n = Math.max(1, Math.round(e.count * this.density));
        for (let i = 0; i < n; i++) this._spawn(e.kind, true);
      }
      this.lastCamX = null;
    }

    _spawn(kind, anywhere) {
      const p = this.pool.acquire();
      if (!p) return;
      const k = KINDS[kind];
      p.kind = kind;
      p.vx = rand(k.vx[0], k.vx[1]);
      p.vy = rand(k.vy[0], k.vy[1]);
      p.size = rand(k.size[0], k.size[1]);
      p.phase = Math.random() * TAU;
      p.color = k.colors ? k.colors[Math.floor(Math.random() * k.colors.length)] : '';
      p.hue = Math.floor(Math.random() * 36);
      p.x = Math.random() * this.viewW;
      p.y = anywhere ? Math.random() * this.viewH : (p.vy >= 0 ? -10 : this.viewH + 10);
    }

    resize(viewW, viewH) {
      this.viewW = viewW;
      this.viewH = viewH;
      this._vignetteKey = '';
    }

    update(dt, camX, camY) {
      this.time += dt;
      let dx = 0;
      let dy = 0;
      if (this.lastCamX !== null) {
        dx = camX - this.lastCamX;
        dy = camY - this.lastCamY;
        if (Math.abs(dx) > 400 || Math.abs(dy) > 400) dx = dy = 0; // Kamerasprung (Laden/Teleport)
      }
      this.lastCamX = camX;
      this.lastCamY = camY;
      const W = this.viewW;
      const H = this.viewH;
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const k = KINDS[p.kind];
        p.phase += dt;
        let vx = p.vx;
        if (p.kind === 'leaf' || p.kind === 'snow') vx += Math.sin(p.phase * 2) * 15;
        if (p.kind === 'firefly') {
          p.vx += (Math.random() - 0.5) * 30 * dt;
          p.vy += (Math.random() - 0.5) * 30 * dt;
        }
        p.x += vx * dt - dx * k.parallax;
        p.y += p.vy * dt - dy * k.parallax;
        const m = p.kind === 'fog' ? p.size : 12;
        if (p.x < -m) p.x += W + 2 * m;
        else if (p.x > W + m) p.x -= W + 2 * m;
        if (p.y < -m) p.y += H + 2 * m;
        else if (p.y > H + m) p.y -= H + 2 * m;
      }
    }

    // In Bildschirmkoordinaten nach der Welt zeichnen
    render(ctx) {
      const list = this.pool.active;
      const hues = G.itemVisuals ? G.itemVisuals.HUES : null;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        switch (p.kind) {
          case 'leaf':
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.phase * 2);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, TAU);
            ctx.fill();
            ctx.restore();
            break;
          case 'firefly':
          case 'mote': {
            const a = 0.35 + 0.65 * Math.abs(Math.sin(p.phase * 2.5));
            ctx.globalAlpha = a * 0.35;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 3.5, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = 1;
            break;
          }
          case 'ember':
            ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(p.phase * 4));
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size);
            ctx.globalAlpha = 1;
            break;
          case 'fog':
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, TAU);
            ctx.fill();
            break;
          case 'sparkle': {
            const a = Math.max(0, Math.sin(p.phase * 1.7));
            if (a < 0.05) break;
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size / 2, p.y - 0.5, p.size, 1);
            ctx.fillRect(p.x - 0.5, p.y - p.size / 2, 1, p.size);
            ctx.globalAlpha = 1;
            break;
          }
          case 'cosmic':
            ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(p.phase * 1.5));
            ctx.fillStyle = hues ? hues[(p.hue + Math.floor(this.time * 6)) % 36] : '#ffffff';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = 1;
            break;
          default: // ash, snow
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, TAU);
            ctx.fill();
        }
      }

      // Farbschleier und Vignette der Arena
      if (this.tint) {
        ctx.fillStyle = this.tint;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }
      if (this.vignette > 0) {
        const key = `${this.viewW}x${this.viewH}:${this.vignette}`;
        if (key !== this._vignetteKey) {
          const r = Math.hypot(this.viewW, this.viewH) / 2;
          const g = ctx.createRadialGradient(this.viewW / 2, this.viewH / 2, r * 0.45, this.viewW / 2, this.viewH / 2, r);
          g.addColorStop(0, 'rgba(0, 0, 0, 0)');
          g.addColorStop(1, `rgba(0, 0, 0, ${this.vignette})`);
          this._vignetteGrad = g;
          this._vignetteKey = key;
        }
        ctx.fillStyle = this._vignetteGrad;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }
    }
  }

  G.WeatherSystem = WeatherSystem;
  G.weatherKinds = KINDS;
})();
