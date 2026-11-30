// Aussehen der Gegner, Angriffswarnungen (Telegraphs), feindliche Geschosse und Effekte.
// Formen werden über def.visual gesteuert (shape, Farben, Waffe, Kopfbedeckung, Extras).
// Lokale Koordinaten: +x = Blickrichtung.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const OUTLINE = 'rgba(0, 0, 0, 0.6)';

  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lw || 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function line(ctx, x1, y1, x2, y2, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function eyes(ctx, x, spread, size, color) {
    circle(ctx, x, -spread, size, color);
    circle(ctx, x, spread, size, color);
  }

  // ---------- Formen ----------

  function drawBlob(ctx, r, t, v) {
    const s = Math.sin(t * 6) * 0.08;
    ctx.save();
    ctx.scale(1 + s, 1 - s);
    circle(ctx, 0, 0, r, v.body, v.accent, 2.5);
    circle(ctx, -r * 0.3, -r * 0.35, r * 0.28, 'rgba(255, 255, 255, 0.35)');
    eyes(ctx, r * 0.35, r * 0.3, r * 0.14, v.eyes);
    ctx.restore();
  }

  function drawWeapon(ctx, r, v, t) {
    const hy = r * 0.8; // rechte Hand
    ctx.lineCap = 'round';
    switch (v.weapon) {
      case 'sword':
        line(ctx, r * 0.3, hy, r + 18, hy - 4, '#d9dee4', 3);
        line(ctx, r * 0.3, hy - 5, r * 0.3, hy + 5, '#8a6a2a', 3);
        break;
      case 'dagger':
        line(ctx, r * 0.4, hy, r + 8, hy, '#cfd6dc', 2.5);
        break;
      case 'axe':
        line(ctx, r * 0.1, hy, r + 16, hy, '#6b4a24', 3);
        ctx.fillStyle = '#b8c0c8';
        ctx.beginPath();
        ctx.moveTo(r + 10, hy);
        ctx.lineTo(r + 18, hy - 9);
        ctx.lineTo(r + 22, hy + 6);
        ctx.closePath();
        ctx.fill();
        break;
      case 'club':
        line(ctx, r * 0.1, hy, r + 22, hy, '#7a5530', 6);
        circle(ctx, r + 24, hy, 8, '#8a6238', OUTLINE, 2);
        break;
      case 'bow':
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r - 2, 0, r * 0.95, -1.1, 1.1);
        ctx.stroke();
        line(ctx, r - 2 + r * 0.95 * Math.cos(1.1), -r * 0.95 * Math.sin(1.1), r - 2 + r * 0.95 * Math.cos(1.1), r * 0.95 * Math.sin(1.1), '#eee', 1);
        break;
      case 'staff': {
        line(ctx, -r * 0.3, hy, r + 14, hy, '#5a3a1e', 3);
        const glow = 4 + Math.sin(t * 5) * 1.2;
        circle(ctx, r + 15, hy, glow + 4, hexAlpha(v.accent || '#ffffff', 0.3));
        circle(ctx, r + 15, hy, glow, v.accent || '#ffffff');
        break;
      }
      case 'claws':
        for (const side of [-1, 1]) {
          for (let k = -1; k <= 1; k++) line(ctx, r * 0.5, side * r * 0.8 + k * 3, r + 7, side * r * 0.8 + k * 4, '#e8e0d0', 1.5);
        }
        break;
    }
  }

  function drawHeadgear(ctx, r, v) {
    const hr = r * 0.55;
    switch (v.headgear) {
      case 'helmet':
        circle(ctx, 0, 0, hr, '#7d8590', OUTLINE, 2);
        line(ctx, -hr, 0, hr * 0.6, 0, '#5a626c', 3);
        break;
      case 'hood':
        circle(ctx, -hr * 0.2, 0, hr * 1.05, v.body, OUTLINE, 1.5);
        circle(ctx, hr * 0.25, 0, hr * 0.55, '#0b0b10');
        break;
      case 'horns':
        ctx.fillStyle = '#e8dcc0';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(hr * 0.1, s * hr * 0.6);
          ctx.quadraticCurveTo(hr * 1.4, s * hr * 1.6, hr * 1.5, s * hr * 0.7);
          ctx.lineTo(hr * 0.4, s * hr * 0.3);
          ctx.closePath();
          ctx.fill();
        }
        break;
      case 'ears':
        ctx.fillStyle = v.skin;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-hr * 0.1, s * hr * 0.6);
          ctx.lineTo(-hr * 0.6, s * hr * 1.9);
          ctx.lineTo(hr * 0.3, s * hr * 0.8);
          ctx.closePath();
          ctx.fill();
        }
        break;
      case 'tusks':
        ctx.fillStyle = '#f3ecd8';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(hr * 0.7, s * hr * 0.35);
          ctx.lineTo(hr * 1.35, s * hr * 0.5);
          ctx.lineTo(hr * 0.75, s * hr * 0.6);
          ctx.closePath();
          ctx.fill();
        }
        break;
      case 'witch':
        circle(ctx, 0, 0, hr * 1.35, '#1d2c4a', OUTLINE, 1.5);
        circle(ctx, -hr * 0.1, 0, hr * 0.7, '#2c4470');
        circle(ctx, -hr * 0.45, 0, 2.5, v.accent);
        break;
      case 'crown':
        ctx.fillStyle = '#ffd23f';
        for (let k = 0; k < 6; k++) {
          const a = (TAU * k) / 6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.3) * hr * 0.9, Math.sin(a - 0.3) * hr * 0.9);
          ctx.lineTo(Math.cos(a) * hr * 1.45, Math.sin(a) * hr * 1.45);
          ctx.lineTo(Math.cos(a + 0.3) * hr * 0.9, Math.sin(a + 0.3) * hr * 0.9);
          ctx.closePath();
          ctx.fill();
        }
        break;
    }
  }

  function drawHumanoid(ctx, r, t, v) {
    const sway = Math.sin(t * 8) * 0.06;
    ctx.rotate(sway);
    if (v.headgear === 'cape') {
      ctx.fillStyle = v.accent;
      ctx.beginPath();
      ctx.arc(-r * 0.2, 0, r * 1.25, Math.PI * 0.55, Math.PI * 1.45);
      ctx.closePath();
      ctx.fill();
    }
    drawWeapon(ctx, r, v, t);
    circle(ctx, 0, 0, r, v.body, OUTLINE, 2.5);
    circle(ctx, r * 0.25, -r * 0.82, r * 0.28, v.skin, OUTLINE, 1.5); // Hände
    circle(ctx, r * 0.25, r * 0.82, r * 0.28, v.skin, OUTLINE, 1.5);
    const covered = v.headgear === 'hood' || v.headgear === 'witch' || v.headgear === 'helmet';
    if (!covered) circle(ctx, 0, 0, r * 0.55, v.skin, OUTLINE, 1.5);
    drawHeadgear(ctx, r, v);
    eyes(ctx, r * 0.3, r * 0.18, Math.max(1.6, r * 0.09), v.eyes);
  }

  function drawQuadruped(ctx, r, t, v) {
    const step = Math.sin(t * 14) * r * 0.25;
    if (v.tail) {
      const wag = Math.sin(t * 9) * r * 0.4;
      line(ctx, -r * 1.1, 0, -r * 1.9, wag, v.body, Math.max(2, r * 0.18));
    }
    ctx.fillStyle = v.body;
    for (const [lx, ly, ph] of [[0.6, -0.55, 1], [0.6, 0.55, -1], [-0.6, -0.55, -1], [-0.6, 0.55, 1]]) {
      ctx.beginPath();
      ctx.ellipse(r * lx + step * ph, r * ly, r * 0.28, r * 0.16, 0, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.25, r * 0.7, 0, 0, TAU);
    ctx.fillStyle = v.body;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    line(ctx, -r * 0.7, 0, r * 0.5, 0, v.accent, r * 0.18);
    circle(ctx, r * 1.15, 0, r * 0.5, v.body, OUTLINE, 2);
    if (v.ears) {
      ctx.fillStyle = v.accent;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r * 1.0, s * r * 0.3);
        ctx.lineTo(r * 0.8, s * r * 0.75);
        ctx.lineTo(r * 1.25, s * r * 0.4);
        ctx.closePath();
        ctx.fill();
      }
    }
    circle(ctx, r * 1.6, 0, r * 0.18, '#1a1010'); // Schnauze
    eyes(ctx, r * 1.35, r * 0.22, Math.max(1.6, r * 0.1), v.eyes);
    if (v.flames) {
      for (let k = 0; k < 4; k++) {
        const fx = -r * 0.8 + k * r * 0.45;
        const fl = r * (0.25 + 0.15 * Math.sin(t * 12 + k * 1.7));
        circle(ctx, fx, 0, fl, k % 2 ? 'rgba(255, 210, 63, 0.8)' : 'rgba(255, 122, 26, 0.8)');
      }
    }
  }

  function drawSpider(ctx, r, t, v) {
    ctx.lineCap = 'round';
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < 4; k++) {
        const base = -0.9 + k * 0.6;
        const wiggle = Math.sin(t * 14 + k * 1.3 + (side > 0 ? 1.5 : 0)) * 0.18;
        const a = side * (Math.PI / 2) + side * (base + wiggle) * -0.8;
        const kx = Math.cos(a) * r * 1.1;
        const ky = Math.sin(a) * r * 1.1;
        ctx.strokeStyle = v.body;
        ctx.lineWidth = Math.max(2, r * 0.13);
        ctx.beginPath();
        ctx.moveTo(r * 0.1, 0);
        ctx.lineTo(kx, ky);
        ctx.lineTo(kx * 1.35 + (base) * r * 0.4, ky * 1.5);
        ctx.stroke();
      }
    }
    circle(ctx, -r * 0.55, 0, r * 0.8, v.body, OUTLINE, 2); // Hinterleib
    circle(ctx, -r * 0.55, 0, r * 0.35, v.accent);
    circle(ctx, r * 0.45, 0, r * 0.5, v.body, OUTLINE, 2);
    for (let k = 0; k < 4; k++) circle(ctx, r * 0.75, (k - 1.5) * r * 0.14, Math.max(1.2, r * 0.07), v.eyes);
    if (v.crown) {
      ctx.fillStyle = '#ffd23f';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(r * 0.3, k * r * 0.25 - 4);
        ctx.lineTo(r * 0.05, k * r * 0.25);
        ctx.lineTo(r * 0.3, k * r * 0.25 + 4);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawWinged(ctx, r, t, v) {
    const flap = 0.55 + 0.45 * Math.sin(t * 16);
    ctx.fillStyle = v.accent;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(r * 0.2, 0);
      ctx.lineTo(-r * 0.3, s * r * (1 + 1.4 * flap));
      ctx.lineTo(-r * 0.9, s * r * (0.6 + 0.9 * flap));
      ctx.lineTo(-r * 0.5, s * r * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    circle(ctx, 0, 0, r * 0.75, v.body, OUTLINE, 2);
    if (v.skin) circle(ctx, r * 0.3, 0, r * 0.42, v.skin, OUTLINE, 1.5); // Harpyie: Gesicht
    eyes(ctx, r * 0.5, r * 0.2, Math.max(1.5, r * 0.1), v.eyes);
  }

  function drawGolem(ctx, r, t, v) {
    const s = r * 0.85;
    ctx.save();
    ctx.rotate(Math.sin(t * 3) * 0.05);
    ctx.fillStyle = v.body;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    for (const sy of [-1, 1]) {
      ctx.fillRect(-s * 0.4, sy * s * 1.05 - s * 0.35, s * 0.8, s * 0.7);
      ctx.strokeRect(-s * 0.4, sy * s * 1.05 - s * 0.35, s * 0.8, s * 0.7);
    }
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    line(ctx, -s * 0.6, -s * 0.2, s * 0.2, s * 0.5, v.accent, 2);
    line(ctx, s * 0.1, -s * 0.7, s * 0.5, -s * 0.1, v.accent, 2);
    circle(ctx, 0, 0, s * 0.3, hexAlpha(v.eyes, 0.5));
    eyes(ctx, s * 0.65, s * 0.3, Math.max(2, r * 0.09), v.eyes);
    ctx.restore();
  }

  function drawDemon(ctx, r, t, v) {
    const flick = 0.85 + 0.15 * Math.sin(t * 13);
    circle(ctx, 0, 0, r * 1.3 * flick, hexAlpha(v.accent, 0.25));
    if (!v.small) {
      const flap = 0.6 + 0.4 * Math.sin(t * 7);
      ctx.fillStyle = hexAlpha(v.body, 0.9);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, s * r * 0.4);
        ctx.lineTo(-r * 1.1, s * r * (1.2 + 0.5 * flap));
        ctx.lineTo(-r * 0.7, s * r * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }
    circle(ctx, 0, 0, r, v.body, OUTLINE, 2);
    ctx.fillStyle = '#2a0a05';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(r * 0.2, s * r * 0.45);
      ctx.lineTo(r * 0.95, s * r * 0.95);
      ctx.lineTo(r * 0.5, s * r * 0.25);
      ctx.closePath();
      ctx.fill();
    }
    eyes(ctx, r * 0.5, r * 0.25, Math.max(1.8, r * 0.12), v.eyes);
  }

  function drawDragon(ctx, r, t, v) {
    const flap = 0.5 + 0.5 * Math.sin(t * 4);
    // Schwanz
    ctx.strokeStyle = v.body;
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, 0);
    ctx.quadraticCurveTo(-r * 1.6, Math.sin(t * 3) * r * 0.6, -r * 2.2, Math.sin(t * 3 + 1) * r * 0.4);
    ctx.stroke();
    // Flügel
    for (const s of [-1, 1]) {
      ctx.fillStyle = hexAlpha(v.body, 0.92);
      ctx.beginPath();
      ctx.moveTo(r * 0.2, s * r * 0.3);
      ctx.lineTo(-r * 0.2, s * r * (1.6 + 0.6 * flap));
      ctx.lineTo(-r * 0.9, s * r * (1.3 + 0.5 * flap));
      ctx.lineTo(-r * 1.1, s * r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = v.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.95, r * 0.6, 0, 0, TAU);
    ctx.fillStyle = v.body;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
    line(ctx, -r * 0.6, 0, r * 0.6, 0, v.accent, r * 0.12);
    // Hals + Kopf
    line(ctx, r * 0.6, 0, r * 1.1, 0, v.body, r * 0.35);
    circle(ctx, r * 1.25, 0, r * 0.32, v.body, OUTLINE, 2);
    ctx.fillStyle = '#e8dcc0';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(r * 1.1, s * r * 0.2);
      ctx.lineTo(r * 0.85, s * r * 0.55);
      ctx.lineTo(r * 1.2, s * r * 0.28);
      ctx.closePath();
      ctx.fill();
    }
    eyes(ctx, r * 1.38, r * 0.13, r * 0.06, v.eyes);
  }

  function drawCrystal(ctx, r, t, v) {
    // Umkreisende Splitter
    for (let k = 0; k < 6; k++) {
      const a = t * 1.2 + (TAU * k) / 6;
      ctx.save();
      ctx.translate(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25);
      ctx.rotate(a);
      diamond(ctx, r * 0.18, r * 0.28, v.accent);
      ctx.restore();
    }
    ctx.save();
    ctx.rotate(t * 0.4);
    diamond(ctx, r * 0.9, r * 1.05, v.body);
    ctx.rotate(Math.PI / 4);
    diamond(ctx, r * 0.55, r * 0.7, v.accent);
    ctx.restore();
    circle(ctx, 0, 0, r * 0.22 + Math.sin(t * 5) * 2, v.eyes);
  }

  function diamond(ctx, w, h, fill) {
    ctx.beginPath();
    ctx.moveTo(h, 0);
    ctx.lineTo(0, w);
    ctx.lineTo(-h, 0);
    ctx.lineTo(0, -w);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.stroke();
  }

  const SHAPES = {
    blob: drawBlob,
    humanoid: drawHumanoid,
    quadruped: drawQuadruped,
    spider: drawSpider,
    winged: drawWinged,
    golem: drawGolem,
    demon: drawDemon,
    dragon: drawDragon,
    crystal: drawCrystal,
  };

  // "#rrggbb" → "rgba(r, g, b, a)" (Ergebnis wird zwischengespeichert, keine Allokation pro Frame)
  const alphaCache = new Map();
  function hexAlpha(hex, alpha) {
    const a = Math.round(alpha * 20) / 20; // auf 0,05 runden → Cache bleibt klein
    const key = hex + a;
    let v = alphaCache.get(key);
    if (!v) {
      const n = parseInt(hex.slice(1), 16);
      v = `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
      alphaCache.set(key, v);
    }
    return v;
  }

  // ---------- Öffentliche Zeichenfunktionen ----------

  function draw(ctx, e, x, y) {
    const def = e.def;
    const v = def.visual;
    const r = e.radius;

    // Schatten
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.6, r * 1.05, r * 0.45, 0, 0, TAU);
    ctx.fill();

    if (v.aura) {
      const pulse = 0.5 + 0.5 * Math.sin(e.animTime * 4);
      circle(ctx, x, y, r * (1.35 + 0.1 * pulse), hexAlpha(v.aura, 0.18 + 0.1 * pulse));
    }
    if (def.category === 'elite' || def.category === 'miniboss') {
      // Elite-Aura: pulsierender Schein + rotierender Ring
      const color = def.category === 'elite' ? '#ffd23f' : '#ff7a3a';
      circle(ctx, x, y, r + 10, hexAlpha(color, 0.08 + 0.06 * Math.sin(e.animTime * 5)));
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -e.animTime * 20;
      circle(ctx, x, y, r + 7, null, color, 2);
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }

    ctx.save();
    ctx.translate(x, y);
    // Erscheinen: kurz aus einem Wirbel herauswachsen
    if (e.spawnAge !== undefined && e.spawnAge < 0.35) {
      const k = e.spawnAge / 0.35;
      const s = 0.3 + 0.7 * (1 - (1 - k) * (1 - k));
      ctx.scale(s, s);
      ctx.globalAlpha = 0.4 + 0.6 * k;
    }
    // Windup: kurzes "Aufbäumen" als zusätzliche Warnung
    if (e.state === 'windup') {
      const s = 1 + 0.12 * (1 - e.stateTime / e.stateDuration);
      ctx.scale(s, s);
    }
    ctx.rotate(e.facing);
    SHAPES[v.shape](ctx, r, e.animTime, v);
    ctx.restore();
    ctx.globalAlpha = 1;

    if (v.orbiters) {
      for (let k = 0; k < v.orbiters; k++) {
        const a = e.animTime * 1.6 + (TAU * k) / v.orbiters;
        const ox = x + Math.cos(a) * (r + 18);
        const oy = y + Math.sin(a) * (r + 18);
        circle(ctx, ox, oy, 6, '#efe8d2', OUTLINE, 1.5);
        circle(ctx, ox + 1.5, oy - 1, 1.5, v.eyes);
        circle(ctx, ox + 1.5, oy + 2, 1.5, v.eyes);
      }
    }

    if (e.flash > 0) circle(ctx, x, y, r, 'rgba(255, 255, 255, 0.55)');
    drawStatuses(ctx, e, x, y, r);
  }

  // Zustandsanzeige: Flammen (Brennen), Blasen (Gift), Tropfen (Blutung), Eisring, Sterne (Betäubung)
  function drawStatuses(ctx, e, x, y, r) {
    const t = e.animTime;
    if (e.slowTime > 0) circle(ctx, x, y, r + 3, 'rgba(111, 195, 255, 0.22)', 'rgba(159, 224, 255, 0.8)', 2);
    // Eingefroren (Talente): Eisschicht über dem Gegner
    if (e.frozenTime > 0 && e.stunTime > 0) circle(ctx, x, y, r + 1, 'rgba(190, 235, 255, 0.55)', '#e6f7ff', 2);
    // Markierungen/Flüche: Raute in der Farbe der Markierung über dem Kopf
    if (e.markCount > 0 && e.marks) {
      let k = 0;
      for (const id in e.marks) {
        const m = e.marks[id];
        if (m.time <= 0) continue;
        const mx = x - 6 + k * 12;
        const my = y - r - 14;
        ctx.beginPath();
        ctx.moveTo(mx, my - 5);
        ctx.lineTo(mx + 4, my);
        ctx.lineTo(mx, my + 5);
        ctx.lineTo(mx - 4, my);
        ctx.closePath();
        ctx.fillStyle = m.color;
        ctx.fill();
        k++;
      }
    }
    // Gestapelte Zustände: Anzahl neben dem Gegner
    const stacks = Math.max(e.burnTime > 0 ? e.burnStacks : 0, e.bleedTime > 0 ? e.bleedStacks : 0, e.poisonTime > 0 ? e.poisonStacks : 0);
    if (stacks > 1) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('×' + stacks, x + r + 3, y - r * 0.4);
    }
    if (e.burnTime > 0) {
      for (let k = 0; k < 3; k++) {
        const a = t * 3 + k * 2.1;
        const fy = y - r * 0.3 - ((t * 40 + k * 13) % (r * 1.2));
        circle(ctx, x + Math.cos(a) * r * 0.6, fy, 3 + Math.sin(t * 9 + k) * 1.2, k % 2 ? 'rgba(255, 210, 63, 0.9)' : 'rgba(255, 110, 30, 0.9)');
      }
    }
    if (e.poisonTime > 0) {
      for (let k = 0; k < 3; k++) {
        const by = y - ((t * 25 + k * 11) % (r * 1.4));
        circle(ctx, x - r * 0.5 + k * r * 0.5, by, 2.5, 'rgba(125, 220, 58, 0.85)');
      }
    }
    if (e.bleedTime > 0) {
      for (let k = 0; k < 2; k++) {
        const dy = y + ((t * 30 + k * 17) % (r * 1.2));
        circle(ctx, x - r * 0.3 + k * r * 0.6, dy, 2.2, 'rgba(200, 20, 30, 0.9)');
      }
    }
    if (e.stunTime > 0) {
      ctx.fillStyle = '#ffe14a';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let k = 0; k < 3; k++) {
        const a = t * 5 + (TAU * k) / 3;
        ctx.fillText('★', x + Math.cos(a) * r * 0.7, y - r - 6 + Math.sin(a) * 4);
      }
    }
  }

  // Warnung während der Vorbereitungszeit – zeigt, WO der Angriff gleich trifft
  function drawTelegraph(ctx, e, x, y) {
    if (e.state !== 'windup' && e.state !== 'charge') return;
    const a = e.action;
    const progress = e.state === 'windup' ? 1 - e.stateTime / e.stateDuration : 1;
    const alpha = 0.15 + 0.35 * progress;
    ctx.save();
    switch (a.type) {
      case 'melee': {
        const reach = (a.aoe || a.range) + e.radius + 16;
        if (a.aoe) {
          circle(ctx, x, y, reach, `rgba(255, 60, 40, ${alpha * 0.6})`, `rgba(255, 80, 60, ${alpha + 0.2})`, 2);
        } else {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.arc(x, y, reach, e.facing - 0.8, e.facing + 0.8);
          ctx.closePath();
          ctx.fillStyle = `rgba(255, 60, 40, ${alpha * 0.7})`;
          ctx.fill();
        }
        break;
      }
      case 'charge': {
        const len = a.speed * a.duration + e.radius;
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(e.chargeDirY, e.chargeDirX));
        ctx.fillStyle = `rgba(255, 50, 30, ${e.state === 'charge' ? 0.12 : alpha * 0.6})`;
        ctx.fillRect(0, -e.radius, len, e.radius * 2);
        ctx.strokeStyle = `rgba(255, 90, 60, ${alpha + 0.2})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -e.radius, len, e.radius * 2);
        break;
      }
      case 'explode':
        circle(ctx, x, y, a.radius, `rgba(255, 90, 20, ${alpha * 0.6})`, `rgba(255, 200, 60, ${0.4 + 0.6 * progress})`, 3);
        circle(ctx, x, y, a.radius * progress, null, 'rgba(255, 255, 255, 0.7)', 2);
        break;
      default: {
        // Fernkampf / Magie: leuchtender Ring, der sich zusammenzieht
        const color = e.def.visual.accent || e.def.visual.eyes;
        circle(ctx, x, y, e.radius + 6 + 18 * (1 - progress), null, hexAlpha(color, 0.4 + 0.5 * progress), 3);
      }
    }
    ctx.restore();
  }

  // Lebensbalken + Name (Elite) über dem Gegner
  function drawOverhead(ctx, e, x, y) {
    const cat = e.def.category;
    const showName = cat === 'elite' || cat === 'miniboss';
    if (e.hp >= e.maxHp && !showName) return;
    const w = Math.max(28, e.radius * 2.2);
    const bx = x - w / 2;
    const by = y - e.radius - 12;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(bx - 1, by - 1, w + 2, 6);
    ctx.fillStyle = cat === 'elite' ? '#ffd23f' : '#e5534b';
    ctx.fillRect(bx, by, (w * e.hp) / e.maxHp, 4);
    if (showName) {
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.strokeText(e.def.name, x, by - 3);
      ctx.fillStyle = cat === 'elite' ? '#ffd23f' : '#ffb07a';
      ctx.fillText(e.def.name, x, by - 3);
    }
  }

  function drawProjectile(ctx, h, x, y) {
    const c = Math.cos(h.angle);
    const s = Math.sin(h.angle);
    if (h.kind === 'orb') {
      circle(ctx, x, y, h.radius * 1.8, hexAlpha(h.color, 0.3));
      circle(ctx, x, y, h.radius, h.color);
      circle(ctx, x, y, h.radius * 0.4, '#ffffff');
      return;
    }
    const len = h.kind === 'shard' ? 12 : 16;
    ctx.lineCap = 'round';
    line(ctx, x - c * len, y - s * len, x, y, h.color, h.kind === 'bone' ? 4 : h.kind === 'shard' ? 5 : 2.5);
    if (h.kind === 'arrow' || h.kind === 'feather') {
      circle(ctx, x, y, 2.5, '#c4ccd4');
    } else if (h.kind === 'bone') {
      circle(ctx, x, y, 3.5, h.color);
      circle(ctx, x - c * len, y - s * len, 3.5, h.color);
    } else {
      circle(ctx, x, y, 3, '#ffffff');
    }
  }

  function drawGroundAoe(ctx, g) {
    const p = Math.min(1, g.time / g.delay);
    circle(ctx, g.x, g.y, g.radius, `rgba(255, 50, 30, ${0.12 + 0.18 * p})`, `rgba(255, 90, 60, ${0.5 + 0.5 * p})`, 2);
    circle(ctx, g.x, g.y, g.radius * p, 'rgba(255, 120, 60, 0.25)');
  }

  function drawEffect(ctx, fx) {
    const t = fx.time / fx.duration;
    ctx.globalAlpha = 1 - t;
    switch (fx.kind) {
      case 'explosion':
        circle(ctx, fx.x, fx.y, fx.radius * (0.5 + 0.5 * t), 'rgba(255, 140, 40, 0.45)', '#ffd23f', 3);
        break;
      case 'slam':
        circle(ctx, fx.x, fx.y, fx.radius * (0.6 + 0.4 * t), 'rgba(255, 90, 60, 0.25)', fx.color, 3);
        break;
      case 'slash':
        circle(ctx, fx.x, fx.y, fx.radius * (0.5 + 0.5 * t), null, fx.color, 2);
        break;
      case 'death':
        // Zerfall: Körper schrumpft und verblasst, Ring breitet sich aus
        circle(ctx, fx.x, fx.y, Math.max(0.5, (fx.radius - 6) * (1 - t)), fx.color);
        circle(ctx, fx.x, fx.y, fx.radius * (1 + t), null, fx.color, 3);
        break;
      default: // blink, summon, hit
        circle(ctx, fx.x, fx.y, fx.radius * (0.4 + 0.8 * t), null, fx.color, 2.5);
    }
    ctx.globalAlpha = 1;
  }

  G.enemyVisuals = Object.freeze({
    SHAPES, draw, drawTelegraph, drawOverhead, drawProjectile, drawGroundAoe, drawEffect, hexAlpha,
  });
})();
