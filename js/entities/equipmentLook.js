// Sichtbare Ausrüstung: Die Spielfigur wird aus Ebenen gezeichnet (Körper, Schuhe, Rüstung, Helm,
// Waffe, Amulett, Ringe). Aussehen hängt ab von Grundgegenstand, Seltenheit, Herkunftswelt,
// Gegenstandsstufe und Verbesserung (+1 … +10). Daten: js/data/effects.js (worldLooks, rarityLooks).
//
// Leistung: Alles Unbewegliche (Umhang, Schulterplatten, Rüstung, Helm, Amulett) wird einmal in ein
// Offscreen-Canvas gezeichnet und zwischengespeichert – neu gezeichnet wird nur beim Wechsel der
// Ausrüstung. Live gezeichnet werden nur Waffe (Angriffsanimation), Füße (Laufen) und Leuchteffekte.
// Ohne angelegte Ausrüstung bleibt das bisherige Klassenaussehen (js/entities/classVisuals.js) unverändert.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const SLOTS = ['weapon', 'helmet', 'armor', 'boots', 'amulet', 'ring1', 'ring2'];
  const SET_SLOTS = ['weapon', 'helmet', 'armor', 'boots'];
  const RANK = { normal: 0, epic: 1, legendary: 2, mimo: 3 };

  const HUE = [];
  const HUE_SOFT = [];
  for (let i = 0; i < 36; i++) {
    HUE.push(`hsl(${i * 10}, 100%, 65%)`);
    HUE_SOFT.push(`hsla(${i * 10}, 100%, 65%, 0.35)`);
  }
  function rainbow(time, offset) {
    return HUE[(Math.floor(time * 12 + (offset || 0)) % 36 + 36) % 36];
  }
  function rainbowSoft(time, offset) {
    return HUE_SOFT[(Math.floor(time * 12 + (offset || 0)) % 36 + 36) % 36];
  }

  function ha(hex, a) {
    return G.enemyVisuals ? G.enemyVisuals.hexAlpha(hex, a) : hex;
  }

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

  function easeOut(t) {
    return 1 - (1 - t) * (1 - t);
  }

  function worldIndex(id) {
    const list = G.worldData ? G.worldData.worlds : [];
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return i;
    return 0;
  }

  // ---------- Aussehen eines einzelnen Items ----------

  function pieceStyle(item) {
    if (!item) return null;
    const E = G.effectData;
    const worldId = item.world && E.worldLooks[item.world] ? item.world : 'none';
    const w = E.worldLooks[worldId];
    const rl = E.rarityLooks[item.rarity] || E.rarityLooks.normal;
    const rank = RANK[item.rarity] || 0;
    // Stufe 0–6: höhere Welten, hohe Gegenstandsstufe und Seltenheit machen das Teil prächtiger
    let tier = worldId === 'none' ? 0 : worldIndex(worldId);
    if (item.ilvl >= 60) tier++;
    if (rank >= 2) tier++;
    tier = Math.min(6, tier);
    return {
      baseId: item.baseId,
      rarity: item.rarity,
      rank,
      world: worldId,
      tier,
      upgrade: item.upgrade || 0,
      metal: w.metal,
      cloth: w.cloth,
      leather: w.leather,
      glow: w.glow,
      element: item.rarity === 'mimo' ? 'rainbow' : worldId === 'none' ? null : w.element,
      fx: w.fx,
      trim: rl.trim,
      shimmer: rl.shimmer,
      particles: rl.particles,
    };
  }

  // getItem(slot) → Item oder null (z. B. Ausrüstung, Transmog oder Vorschau)
  function build(classId, getItem) {
    const def = G.classes[classId];
    if (!def || !G.effectData) return null;
    const look = { classId, key: '', pieces: {}, any: false, set: null, setCount: 0, mimo: 0, upgradeGlow: 0, element: null, fx: [] };
    const keyParts = [classId];
    let upSum = 0;
    let upN = 0;
    for (const slot of SLOTS) {
      const item = getItem(slot);
      const p = item && (!item.classId || item.classId === classId) ? pieceStyle(item) : null;
      look.pieces[slot] = p;
      keyParts.push(p ? `${p.baseId}:${p.rarity}:${p.world}:${p.tier}` : '-');
      if (!p) continue;
      look.any = true;
      if (p.rank === 3) look.mimo++;
      upSum += p.upgrade;
      upN++;
    }
    if (!look.any) return null;
    look.upgradeGlow = upN > 0 ? upSum / (upN * 10) : 0;
    // Set: Teile aus derselben Welt ergeben ein einheitliches Aussehen, alle 4 → Set-Aura
    const counts = {};
    for (const slot of SET_SLOTS) {
      const p = look.pieces[slot];
      if (p && p.world !== 'none') counts[p.world] = (counts[p.world] || 0) + 1;
    }
    for (const id of Object.keys(counts)) {
      if (counts[id] > look.setCount) {
        look.setCount = counts[id];
        look.set = id;
      }
    }
    const wp = look.pieces.weapon;
    look.element = wp ? wp.element : null;
    // Partikelquellen (werden im Update ausgesendet, nicht beim Zeichnen)
    for (const slot of SLOTS) {
      const p = look.pieces[slot];
      if (!p) continue;
      if (p.fx) look.fx.push({ kind: p.fx, rate: slot === 'weapon' ? 3 : 1.2, slot });
      if (p.particles) look.fx.push({ kind: p.particles, rate: p.rank === 3 ? 3 : 1.5, slot });
    }
    if (look.setCount >= 4) look.fx.push({ kind: 'aura', rate: 5, slot: 'set', color: G.effectData.worldLooks[look.set].glow });
    if (look.mimo > 0) look.fx.push({ kind: 'star', rate: 1 + look.mimo, slot: 'aura' });
    look.key = keyParts.join('|');
    return look;
  }

  // Für Vorschau/Anzeige: "Set: Vulkan 3/4"
  function setInfo(look) {
    if (!look || !look.set) return null;
    const w = G.worldData.byId[look.set];
    return { worldId: look.set, name: w ? w.name : look.set, count: look.setCount, full: look.setCount >= 4 };
  }

  // ---------- Statische Ebenen (für den Cache) ----------

  function materialFor(p, def) {
    if (!p) return def.colors.body;
    if (p.rank === 3) return '#1a0a33';
    if (p.baseId === 'plate') return p.world === 'none' ? '#8a96a3' : p.metal;
    if (p.baseId === 'leather') return p.leather;
    return p.cloth || def.colors.body; // Robe: ohne Welt in Klassenfarbe
  }

  function trimColor(p, fallback) {
    if (!p || !p.trim) return fallback;
    if (p.trim === 'rainbow') return '#ff7ad9';
    return p.trim;
  }

  // Deterministische "Sterne" im Kosmosmaterial
  function cosmicSpecks(ctx, radius, count) {
    let s = 12345;
    for (let i = 0; i < count; i++) {
      s = (s * 16807) % 2147483647;
      const a = (s / 2147483647) * TAU;
      s = (s * 16807) % 2147483647;
      const d = Math.sqrt(s / 2147483647) * radius;
      circle(ctx, Math.cos(a) * d, Math.sin(a) * d, i % 4 === 0 ? 1.1 : 0.6, i % 3 === 0 ? '#fff3a0' : '#ffffff');
    }
  }

  function rainbowStroke(ctx, r) {
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#ff5a5a');
    g.addColorStop(0.2, '#ffd23f');
    g.addColorStop(0.4, '#5ee08a');
    g.addColorStop(0.6, '#7fe3ff');
    g.addColorStop(0.8, '#9b59ff');
    g.addColorStop(1, '#ff7ad9');
    return g;
  }

  function drawCape(ctx, p, def, r) {
    const len = r * (1.25 + 0.1 * p.tier);
    const wide = r * (0.85 + 0.04 * p.tier);
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -wide);
    ctx.quadraticCurveTo(-len * 0.6, -wide * 1.15, -len, -wide * 0.7);
    ctx.lineTo(-len * 1.05, 0);
    ctx.lineTo(-len, wide * 0.7);
    ctx.quadraticCurveTo(-len * 0.6, wide * 1.15, r * 0.15, wide);
    ctx.closePath();
    ctx.fillStyle = p.rank === 3 ? '#140726' : p.cloth || def.colors.outline;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.rank === 3 ? rainbowStroke(ctx, len) : trimColor(p, def.colors.outline);
    ctx.stroke();
    if (p.rank === 3) {
      ctx.save();
      ctx.clip();
      ctx.translate(-len * 0.5, 0);
      cosmicSpecks(ctx, len * 0.6, 14);
      ctx.restore();
    }
  }

  function drawShoulders(ctx, p, def, r) {
    const size = r * (0.26 + 0.045 * p.tier);
    const fill = p.rank === 3 ? '#2a1050' : p.world === 'none' ? '#8a96a3' : p.metal;
    for (const side of [-1, 1]) {
      circle(ctx, -r * 0.05, side * r * 0.86, size, fill, def.colors.outline, 2);
      if (p.trim) circle(ctx, -r * 0.05, side * r * 0.86, size - 2.5, null, p.trim === 'rainbow' ? rainbowStroke(ctx, size) : p.trim, 1.5);
      // Stacheln ab hoher Stufe
      if (p.tier >= 4) {
        ctx.fillStyle = p.trim && p.trim !== 'rainbow' ? p.trim : '#e8edf2';
        ctx.beginPath();
        ctx.moveTo(-r * 0.05 - 3, side * (r * 0.86 + size - 1));
        ctx.lineTo(-r * 0.05, side * (r * 0.86 + size + 5 + p.tier));
        ctx.lineTo(-r * 0.05 + 3, side * (r * 0.86 + size - 1));
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawArmor(ctx, p, def, r) {
    const c = def.colors;
    const fill = materialFor(p, def);
    circle(ctx, 0, 0, r, fill, c.outline, 3);
    if (p.rank === 3) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.5, 0, TAU);
      ctx.clip();
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
      g.addColorStop(0, '#5a2a9a');
      g.addColorStop(1, '#140726');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      cosmicSpecks(ctx, r, 18);
      ctx.restore();
      circle(ctx, 0, 0, r - 1, null, rainbowStroke(ctx, r), 2);
      return;
    }
    const trim = trimColor(p, c.trim);
    ctx.lineWidth = 2;
    ctx.strokeStyle = trim;
    if (p.baseId === 'plate') {
      // Mittelgrat + Plattenkanten
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.8);
      ctx.lineTo(-r * 0.5, r * 0.8);
      ctx.moveTo(r * 0.55, -r * 0.7);
      ctx.lineTo(r * 0.55, r * 0.7);
      ctx.stroke();
    } else if (p.baseId === 'leather') {
      // Nähte und Gurt
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.6);
      ctx.lineTo(r * 0.7, r * 0.6);
      ctx.stroke();
    } else {
      // Robe: Saum vorne + Schärpe
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, Math.PI - 0.6, Math.PI + 0.6);
      ctx.stroke();
    }
    // Verzierungen: Episch = violette Ornamente, Legendär = goldener Rand + Runen
    if (p.rank === 1) {
      ctx.fillStyle = trim;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r * 0.2, side * r * 0.45);
        ctx.lineTo(r * 0.35, side * r * 0.6);
        ctx.lineTo(r * 0.2, side * r * 0.75);
        ctx.lineTo(r * 0.05, side * r * 0.6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.rank === 2) {
      circle(ctx, 0, 0, r - 1.5, null, '#ffd23f', 1.5);
      ctx.strokeStyle = '#fff3a0';
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        const a = -0.9 + k * 0.6;
        const x = Math.cos(a) * r * 0.72;
        const y = Math.sin(a) * r * 0.72;
        ctx.beginPath();
        ctx.moveTo(x - 1.5, y - 2);
        ctx.lineTo(x + 1.5, y);
        ctx.lineTo(x - 1.5, y + 2);
        ctx.stroke();
      }
    }
  }

  function drawDefaultBody(ctx, def, r) {
    const c = def.colors;
    circle(ctx, 0, 0, r, c.body, c.outline, 3);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.trim;
    ctx.beginPath();
    if (def.id === 'mage') ctx.arc(0, 0, r - 4, -0.9, 0.9);
    else if (def.id === 'necromancer') ctx.arc(0, 0, r - 4, -1.1, 1.1);
    else if (def.id === 'beastmaster') {
      ctx.moveTo(-r * 0.6, -r * 0.7);
      ctx.lineTo(r * 0.6, r * 0.7);
    }
    else if (def.id === 'warrior') {
      ctx.moveTo(-r * 0.5, -r * 0.8);
      ctx.lineTo(-r * 0.5, r * 0.8);
    }
    ctx.stroke();
  }

  function drawDefaultHead(ctx, def, r) {
    const c = def.colors;
    if (def.id === 'mage') {
      circle(ctx, 0, 0, r * 0.72, c.outline, null);
      circle(ctx, -1, 0, r * 0.48, c.body, c.trim, 1.5);
      circle(ctx, -r * 0.28, 0, 2.5, c.accent, null);
    } else if (def.id === 'warrior') {
      circle(ctx, 0, 0, r * 0.55, c.trim, c.outline, 2);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, 0);
      ctx.lineTo(r * 0.15, 0);
      ctx.stroke();
      ctx.fillStyle = c.outline;
      ctx.fillRect(r * 0.3, -4, 3, 8);
    } else if (def.id === 'necromancer') {
      G.classVisuals.parts.necroHood(ctx, def, r);
    } else if (def.id === 'beastmaster') {
      G.classVisuals.parts.beastHead(ctx, def, r);
    } else {
      circle(ctx, -r * 0.18, 0, r * 0.62, c.outline, c.trim, 1.5);
      circle(ctx, r * 0.12, 0, r * 0.3, '#e0b48a', null);
    }
  }

  function drawHorns(ctx, p, r, big) {
    const len = r * (big ? 0.75 : 0.5);
    ctx.fillStyle = p.rank === 3 ? '#e8d8ff' : p.rank === 2 ? '#ffe58a' : '#efe8d2';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.05, side * r * 0.42);
      ctx.quadraticCurveTo(-r * 0.2, side * (r * 0.55 + len), -r * 0.6, side * (r * 0.5 + len * 0.9));
      ctx.lineTo(-r * 0.25, side * r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#3a2f20';
      ctx.stroke();
    }
  }

  function drawCrown(ctx, p, r, radius) {
    const n = 6 + Math.min(4, p.tier);
    const spike = 3 + p.tier * 0.8;
    ctx.fillStyle = p.rank === 3 ? '#ffffff' : p.rank >= 2 ? '#ffd23f' : p.world === 'none' ? '#c9a227' : p.glow;
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const a = (TAU * k) / n;
      const a2 = a + TAU / n / 2;
      ctx.moveTo(Math.cos(a - 0.18) * radius, Math.sin(a - 0.18) * radius);
      ctx.lineTo(Math.cos(a2 - TAU / n / 2) * (radius + spike), Math.sin(a2 - TAU / n / 2) * (radius + spike));
      ctx.lineTo(Math.cos(a + 0.18) * radius, Math.sin(a + 0.18) * radius);
    }
    ctx.fill();
    // Edelsteine
    for (let k = 0; k < n; k += 2) {
      const a = (TAU * k) / n;
      circle(ctx, Math.cos(a) * radius, Math.sin(a) * radius, 1.3, p.rank === 3 ? HUE[(k * 5) % 36] : p.glow);
    }
  }

  function drawHelmet(ctx, p, def, r) {
    const c = def.colors;
    if (p.baseId === 'hood') {
      const fill = p.rank === 3 ? '#1a0a33' : p.cloth || p.leather || c.outline;
      circle(ctx, -r * 0.18, 0, r * 0.62, fill, p.rank === 3 ? rainbowStroke(ctx, r) : trimColor(p, c.trim), 1.5);
      if (def.id === 'necromancer') {
        // Dunkles Gesicht mit leuchtenden Augen bleibt unter jeder Kapuze sichtbar
        circle(ctx, r * 0.08, 0, r * 0.32, '#05030a', null);
        for (const side of [-1, 1]) circle(ctx, r * 0.24, side * r * 0.13, 1.6, c.glow || c.accent, null);
      } else {
        circle(ctx, r * 0.12, 0, r * 0.3, '#e0b48a', null);
      }
      if (p.rank >= 2) circle(ctx, -r * 0.18, 0, r * 0.5, null, ha(p.rank === 3 ? '#ff7ad9' : '#ffd23f', 0.6), 1);
      if (p.tier >= 4) drawHorns(ctx, p, r, false);
      return;
    }
    if (p.baseId === 'circlet') {
      circle(ctx, -1, 0, r * 0.5, '#5a3a1e', c.outline, 1.5); // Haar
      const ring = p.rank === 3 ? rainbowStroke(ctx, r) : p.rank === 2 ? '#ffd23f' : p.world === 'none' ? '#c9a227' : p.glow;
      circle(ctx, -1, 0, r * 0.46, null, ring, 2.5);
      if (p.tier >= 2 || p.rank >= 2) {
        ctx.save();
        ctx.translate(-1, 0);
        drawCrown(ctx, p, r, r * 0.46);
        ctx.restore();
      } else {
        circle(ctx, r * 0.42, 0, 2, p.glow);
      }
      return;
    }
    // Helm
    const metal = p.rank === 3 ? '#2a1050' : p.world === 'none' ? '#a8b2bc' : p.metal;
    const size = r * (0.56 + 0.025 * p.tier);
    circle(ctx, 0, 0, size, metal, c.outline, 2);
    if (p.rank === 3) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, size - 1, 0, TAU);
      ctx.clip();
      cosmicSpecks(ctx, size, 8);
      ctx.restore();
      circle(ctx, 0, 0, size - 1, null, rainbowStroke(ctx, size), 1.5);
    } else if (p.trim) {
      circle(ctx, 0, 0, size - 2, null, p.trim, 1.5);
    }
    // Kamm/Federbusch
    ctx.lineWidth = 3 + (p.tier >= 3 ? 1 : 0);
    ctx.lineCap = 'round';
    ctx.strokeStyle = p.rank === 3 ? '#ff7ad9' : p.rank >= 1 ? trimColor(p, c.accent) : def.id === 'warrior' ? c.accent : c.outline;
    ctx.beginPath();
    ctx.moveTo(-size * 1.3, 0);
    ctx.lineTo(size * 0.25, 0);
    ctx.stroke();
    ctx.fillStyle = c.outline; // Visier
    ctx.fillRect(size * 0.55, -4, 3, 8);
    if (p.tier >= 3 || p.rank >= 2) drawHorns(ctx, p, r, p.tier >= 5 || p.rank === 3);
    if (p.tier >= 6) {
      ctx.save();
      ctx.translate(-r * 0.05, 0);
      drawCrown(ctx, p, r, size * 0.7);
      ctx.restore();
    }
  }

  function drawAmulet(ctx, p, r) {
    // Kette + Anhänger vorne auf der Brust
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.rank >= 2 ? '#ffd23f' : '#c9d1d9';
    ctx.beginPath();
    ctx.arc(r * 0.1, 0, r * 0.62, -0.7, 0.7);
    ctx.stroke();
    const gem = p.rank === 3 ? '#ff7ad9' : p.rank === 2 ? '#ffb020' : p.rank === 1 ? '#b072ff' : p.world === 'none' ? '#7fe3ff' : p.glow;
    circle(ctx, r * 0.74, 0, p.baseId === 'talisman' ? 3.2 : 2.6, gem, '#ffffff', 0.8);
  }

  function drawQuiver(ctx, def, r, p) {
    ctx.save();
    ctx.translate(-r * 0.7, -r * 0.45);
    ctx.rotate(-0.5);
    ctx.fillStyle = p && p.world !== 'none' ? p.leather : def.colors.accent;
    ctx.fillRect(-4, -9, 8, 18);
    ctx.fillStyle = p && p.rank === 3 ? '#ff7ad9' : p && p.rank === 2 ? '#ffd23f' : '#e9e2cf';
    ctx.fillRect(-3, -12, 2, 4);
    ctx.fillRect(1, -12, 2, 4);
    ctx.restore();
  }

  // Alles Unbewegliche in lokalen Koordinaten (+x = Blickrichtung)
  function drawStatic(ctx, look, def, r) {
    const P = look.pieces;
    const armor = P.armor;
    if (armor && (armor.tier >= 2 || armor.rank >= 2)) drawCape(ctx, armor, def, r);
    if (def.id === 'ranger') drawQuiver(ctx, def, r, P.weapon);
    if (def.id === 'beastmaster' && !(armor && (armor.tier >= 2 || armor.rank >= 2))) G.classVisuals.parts.furCloak(ctx, def, r);
    if (armor && (armor.baseId === 'plate' || armor.tier >= 3 || armor.rank >= 2)) drawShoulders(ctx, armor, def, r);
    if (armor) drawArmor(ctx, armor, def, r);
    else drawDefaultBody(ctx, def, r);
    if (P.amulet) drawAmulet(ctx, P.amulet, r);
    if (P.helmet) drawHelmet(ctx, P.helmet, def, r);
    else drawDefaultHead(ctx, def, r);
  }

  // ---------- Cache ----------

  const CACHE_LIMIT = 10;
  const cache = new Map(); // key → { canvas, half }

  function cached(look, def, r, res) {
    const key = look.key + '@' + r + '@' + res;
    let entry = cache.get(key);
    if (entry) {
      cache.delete(key); // LRU: ans Ende
      cache.set(key, entry);
      return entry;
    }
    const half = Math.ceil(r * 2.6);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(half * 2 * res);
    const c = canvas.getContext('2d');
    c.setTransform(res, 0, 0, res, half * res, half * res);
    drawStatic(c, look, def, r);
    entry = { canvas, half };
    cache.set(key, entry);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
    stats.renders++;
    return entry;
  }

  const stats = { renders: 0 };

  // ---------- Waffen (live, wegen Angriffsanimation) ----------

  function weaponColors(p, def) {
    if (!p) return null;
    return {
      blade: p.rank === 3 ? '#e8d8ff' : p.world === 'none' ? '#e8edf2' : p.world === 'shadow' ? '#6a5a8a' : p.world === 'volcano' ? '#3a2a2a' : p.metal,
      edge: p.rank === 3 ? '#ffffff' : p.world === 'volcano' ? '#ff7a1a' : '#59636d',
      wood: p.world === 'none' ? '#5a3a1e' : p.leather,
      trim: p.trim === 'rainbow' ? null : p.trim || '#c9a227',
      glow: p.glow,
      gem: p.rank === 3 ? null : p.world === 'none' ? def.colors.accent : p.glow,
    };
  }

  // Schwung des Kriegers (gleiche Rechnung wie das bisherige Aussehen)
  function swordAngleFor(def, progress, swingOffset, ctx, elementColor) {
    if (progress < 0) return 0.9;
    const halfArc = (def.attack.arcDegrees * Math.PI) / 360;
    const t = easeOut(Math.min(1, progress * 1.4));
    const start = swingOffset - halfArc;
    const a = start + 2 * halfArc * t;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, def.attack.range, start, a);
    ctx.closePath();
    ctx.fillStyle = elementColor ? ha(elementColor, 0.32 * (1 - progress)) : `rgba(255, 245, 220, ${0.32 * (1 - progress)})`;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - progress)})`;
    ctx.beginPath();
    ctx.arc(0, 0, def.attack.range, start, a);
    ctx.stroke();
    return a;
  }

  function drawBlade(ctx, p, col, r, time) {
    const big = p && p.baseId === 'greatsword';
    const len = (big ? 44 : 30) + (p ? p.tier * 1.5 : 0);
    const w = big ? 4.5 : 3;
    const base = r * (big ? 0.35 : 0.6);
    ctx.fillStyle = p && p.rank === 3 ? rainbow(time, 0) : col.blade;
    ctx.strokeStyle = col.edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(base, -w);
    ctx.lineTo(r + len, -w + 1);
    ctx.lineTo(r + len + 6, 0);
    ctx.lineTo(r + len, w - 1);
    ctx.lineTo(base, w);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (p && p.rank >= 2) {
      // leuchtende Rune auf der Klinge
      ctx.strokeStyle = p.rank === 3 ? '#ffffff' : '#fff3a0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(base + 6, 0);
      ctx.lineTo(r + len - 4, 0);
      ctx.stroke();
    }
    ctx.fillStyle = col.trim || rainbow(time, 9);
    ctx.fillRect(base - 2, -(big ? 9 : 7), 4, big ? 18 : 14);
  }

  function drawAxe(ctx, p, col, r, time) {
    const len = 26 + p.tier * 1.5;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = col.wood;
    ctx.beginPath();
    ctx.moveTo(r * 0.5, 0);
    ctx.lineTo(r + len, 0);
    ctx.stroke();
    ctx.fillStyle = p.rank === 3 ? rainbow(time, 0) : col.blade;
    ctx.strokeStyle = col.edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r + len - 10, 0);
    ctx.quadraticCurveTo(r + len - 2, -14 - p.tier, r + len + 6, -12 - p.tier);
    ctx.lineTo(r + len + 2, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (p.rank >= 2) circle(ctx, r + len - 6, -2, 2, p.rank === 3 ? '#ffffff' : '#ffd23f');
  }

  function drawMace(ctx, p, col, r, time) {
    const len = 24 + p.tier * 1.5;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = col.wood;
    ctx.beginPath();
    ctx.moveTo(r * 0.5, 0);
    ctx.lineTo(r + len, 0);
    ctx.stroke();
    const hr = 6 + p.tier * 0.6;
    ctx.fillStyle = col.trim || rainbow(time, 0);
    for (let k = 0; k < 6; k++) {
      const a = (TAU * k) / 6;
      ctx.beginPath();
      ctx.moveTo(r + len + Math.cos(a - 0.3) * hr, Math.sin(a - 0.3) * hr);
      ctx.lineTo(r + len + Math.cos(a) * (hr + 4), Math.sin(a) * (hr + 4));
      ctx.lineTo(r + len + Math.cos(a + 0.3) * hr, Math.sin(a + 0.3) * hr);
      ctx.fill();
    }
    circle(ctx, r + len, 0, hr, p.rank === 3 ? '#2a1050' : col.blade, col.edge, 1.5);
    if (p.rank === 3) circle(ctx, r + len, 0, hr * 0.5, rainbow(time, 0));
  }

  function drawShield(ctx, p, def, col, r, time) {
    const c = def.colors;
    const tier = p ? p.tier : 0;
    ctx.save();
    ctx.translate(r * 0.45, -r * 0.85);
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 + tier * 0.4, 12 + tier * 0.8, 0, 0, TAU);
    ctx.fillStyle = !p ? c.accent : p.rank === 3 ? '#1a0a33' : p.world === 'none' ? c.accent : p.metal;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = !p ? c.trim : p.rank === 3 ? rainbow(time, 0) : p.trim || c.trim;
    ctx.stroke();
    if (p && p.rank >= 1) circle(ctx, 0, 0, 2.5, p.rank === 3 ? rainbow(time, 18) : p.trim);
    ctx.restore();
  }

  function drawMageWeapon(ctx, p, def, r, progress, time, front) {
    const c = def.colors;
    const casting = progress >= 0;
    const glow = casting ? 1 - progress : 0;
    const base = p ? p.baseId : 'staff';
    const col = p ? weaponColors(p, def) : null;
    const handY = r * 0.75;
    const thrust = casting ? 6 * (1 - easeOut(progress)) : 0;
    const orbColor = p ? (p.rank === 3 ? rainbow(time, 0) : col.gem) : c.accent;
    const up = p ? p.upgrade / 10 : 0;

    if (base === 'tome') {
      if (!front) return;
      // Zauberbuch vor der Brust; beim Zaubern öffnen sich die Seiten
      const open = casting ? 0.6 + 0.4 * (1 - progress) : 0.35;
      ctx.save();
      ctx.translate(r * 0.85 + thrust * 0.5, handY * 0.55);
      ctx.fillStyle = p.rank === 3 ? '#1a0a33' : p.world === 'none' ? '#6a2a1e' : p.cloth || p.leather;
      ctx.fillRect(-5, -8 - open * 4, 10, 16 + open * 8);
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(-3.5, -7 - open * 3, 7, 14 + open * 6);
      ctx.strokeStyle = p.rank === 3 ? rainbow(time, 0) : col.trim;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-5, -8 - open * 4, 10, 16 + open * 8);
      ctx.beginPath();
      ctx.moveTo(0, -7 - open * 3);
      ctx.lineTo(0, 7 + open * 3);
      ctx.stroke();
      circle(ctx, 0, 0, 5 + 8 * glow + 3 * up, ha(p.rank === 3 ? '#ff7ad9' : orbColor.charAt(0) === '#' ? orbColor : '#ff7ad9', 0.2 + 0.4 * glow), null);
      ctx.restore();
      return;
    }
    if (base === 'orb') {
      if (!front) return;
      const bob = Math.sin(time * 3) * 2;
      const ox = r + 8 + thrust;
      const oy = handY * 0.7 + bob;
      circle(ctx, ox, oy, 9 + 8 * glow + 4 * up, p.rank === 3 ? rainbowSoft(time, 0) : ha(orbColor, 0.22 + 0.35 * glow), null);
      circle(ctx, ox, oy, 5.5 + p.tier * 0.3, p.rank === 3 ? '#1a0a33' : orbColor, '#ffffff', 1);
      if (p.rank === 3) cosmicOrbiters(ctx, ox, oy, 9, time);
      return;
    }
    // Stab / Zauberstab / Standard
    const len = base === 'wand' ? 4 : 12 + (p ? p.tier * 1.5 : 0);
    const tipX = r + len + thrust;
    if (!front) {
      ctx.lineCap = 'round';
      ctx.lineWidth = base === 'wand' ? 3 : 4;
      ctx.strokeStyle = col ? col.wood : '#5a3a1e';
      ctx.beginPath();
      ctx.moveTo(-6 + thrust, handY);
      ctx.lineTo(tipX, handY);
      ctx.stroke();
      if (p && p.rank >= 2) {
        // Goldene bzw. bunte Ringe am Schaft
        ctx.strokeStyle = p.rank === 3 ? rainbow(time, 6) : '#ffd23f';
        ctx.lineWidth = 5;
        ctx.lineCap = 'butt';
        for (const u of [0.35, 0.7]) {
          const x = -6 + thrust + (tipX + 6 - thrust) * u;
          ctx.beginPath();
          ctx.moveTo(x, handY);
          ctx.lineTo(x + 1.5, handY);
          ctx.stroke();
        }
      }
      return;
    }
    const tipR = base === 'wand' ? 3 : 4 + (p ? p.tier * 0.35 : 0);
    circle(ctx, tipX, handY, 9 + 10 * glow + 5 * up, p && p.rank === 3 ? rainbowSoft(time, 0) : p ? ha(orbColor, 0.18 + 0.4 * glow) : `rgba(127, 227, 255, ${0.18 + 0.4 * glow})`, null);
    circle(ctx, tipX, handY, tipR + 2 * glow, orbColor, '#ffffff', 1);
    if (p && p.rank === 3) cosmicOrbiters(ctx, tipX, handY, 10, time);
    if (casting && progress < 0.5) circle(ctx, tipX, handY, 6 + 30 * progress, null, `rgba(255, 255, 255, ${1 - progress * 2})`, 2);
  }

  function cosmicOrbiters(ctx, x, y, radius, time) {
    for (let k = 0; k < 3; k++) {
      const a = time * 2.5 + (TAU * k) / 3;
      circle(ctx, x + Math.cos(a) * radius, y + Math.sin(a) * radius * 0.6, 1.4, rainbow(time, k * 12));
    }
  }

  function drawRangerBow(ctx, p, def, r, progress, time) {
    const c = def.colors;
    const base = p ? p.baseId : 'bow';
    const shooting = progress >= 0;
    const recoil = shooting ? 4 * (1 - easeOut(progress)) : 0;
    const drawK = shooting ? progress : 1;
    const limb = !p ? c.accent : p.rank === 3 ? rainbow(time, 0) : p.world === 'none' ? (p.rank === 2 ? '#c9a227' : c.accent) : p.leather;
    if (base === 'crossbow') {
      // Armbrust: Schaft nach vorne, Bogen quer
      const sx = r - 6 - recoil;
      ctx.lineCap = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = p.world === 'none' ? '#5a3a1e' : p.leather;
      ctx.beginPath();
      ctx.moveTo(sx - 4, 0);
      ctx.lineTo(sx + 18, 0);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = limb;
      ctx.beginPath();
      ctx.arc(sx + 24, 0, 11 + p.tier * 0.5, Math.PI - 1.1, Math.PI + 1.1);
      ctx.stroke();
      if (drawK > 0.45) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#d8c39a';
        ctx.beginPath();
        ctx.moveTo(sx + 2, 0);
        ctx.lineTo(sx + 20, 0);
        ctx.stroke();
      }
      if (p.trim) circle(ctx, sx + 8, 0, 1.8, p.trim === 'rainbow' ? rainbow(time, 9) : p.trim);
      return;
    }
    const bowCx = r - 4 - recoil;
    const bowR = (base === 'longbow' ? 19 : 15) + (p ? p.tier * 0.6 : 0);
    const tipAngle = 1.15;
    const tipX = bowCx + bowR * Math.cos(tipAngle);
    const tipY = bowR * Math.sin(tipAngle);
    const pullX = tipX - 9 * drawK;
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = p && p.rank === 3 ? rainbow(time, 18) : '#f2efe6';
    ctx.beginPath();
    ctx.moveTo(tipX, -tipY);
    ctx.lineTo(pullX, 0);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.lineWidth = 3.5 + (p ? p.tier * 0.15 : 0);
    ctx.strokeStyle = limb;
    ctx.beginPath();
    ctx.arc(bowCx, 0, bowR, -tipAngle, tipAngle);
    ctx.stroke();
    if (p && p.trim) {
      // Verzierte Bogenenden
      ctx.fillStyle = p.trim === 'rainbow' ? rainbow(time, 9) : p.trim;
      circle(ctx, tipX, -tipY, 2, ctx.fillStyle);
      circle(ctx, tipX, tipY, 2, ctx.fillStyle);
    }
    if (drawK > 0.45) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#d8c39a';
      ctx.beginPath();
      ctx.moveTo(pullX, 0);
      ctx.lineTo(bowCx + bowR + 6, 0);
      ctx.stroke();
      ctx.fillStyle = p && p.element ? elementColor(p.element, time) : '#b8c0c8';
      ctx.beginPath();
      ctx.moveTo(bowCx + bowR + 10, 0);
      ctx.lineTo(bowCx + bowR + 4, -3);
      ctx.lineTo(bowCx + bowR + 4, 3);
      ctx.closePath();
      ctx.fill();
    }
  }

  function elementColor(id, time) {
    if (id === 'rainbow') return rainbow(time, 0);
    const el = G.effectData.elements[id];
    return el ? el.color : '#b8c0c8';
  }

  // ---------- Nekromant: Schattenklinge, Knochenstab, Schädel (schwarz-violetter Stil) ----------
  function necroGlow(p, def, time) {
    if (!p) return def.colors.glow || def.colors.accent;
    if (p.rank === 3) return rainbow(time, 0);
    if (p.rank === 2) return '#ffd23f';
    return p.world === 'none' ? (def.colors.glow || def.colors.accent) : p.glow;
  }

  function drawSkullShape(ctx, x, y, s, bone, eye) {
    circle(ctx, x, y, s, bone, '#3a2f20', 1);
    ctx.fillStyle = bone;
    ctx.fillRect(x + s * 0.3, y - s * 0.55, s * 0.9, s * 1.1); // Kiefer (nach vorne)
    for (const side of [-1, 1]) circle(ctx, x + s * 0.25, y + side * s * 0.38, s * 0.28, eye, null);
  }

  function drawNecroWeapon(ctx, p, def, r, progress, time, front) {
    const base = p ? p.baseId : 'shadowBlade';
    const casting = progress >= 0;
    const glow = necroGlow(p, def, time);
    const tier = p ? p.tier : 0;
    const handY = r * 0.78;
    const thrust = casting ? 9 * (1 - easeOut(progress)) : 0;
    const up = p ? p.upgrade / 10 : 0;
    if (base === 'boneStaff') {
      const tipX = r + 12 + tier * 1.5 + thrust;
      if (!front) {
        ctx.lineCap = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = p && p.rank === 3 ? '#e8d8ff' : '#e8dcc0';
        ctx.beginPath();
        ctx.moveTo(-6 + thrust, handY);
        ctx.lineTo(tipX - 4, handY);
        ctx.stroke();
        ctx.fillStyle = '#cbbd9e'; // Knochengelenke
        for (const u of [0.3, 0.6]) circle(ctx, -6 + thrust + (tipX - 4 + 6 - thrust) * u, handY, 3, '#cbbd9e', null);
        return;
      }
      const glowA = (casting ? 1 - progress : 0) * 0.5 + 0.15 + up * 0.3;
      circle(ctx, tipX, handY, 8 + 6 * glowA, typeof glow === 'string' && glow.charAt(0) === '#' ? ha(glow, glowA) : rainbowSoft(time, 0), null);
      drawSkullShape(ctx, tipX, handY, 5 + tier * 0.4, '#efe6cf', glow);
      return;
    }
    if (base === 'skull') {
      if (!front) return;
      const bob = Math.sin(time * 3) * 2;
      const sx = r + 6 + thrust;
      const sy = handY * 0.7 + bob;
      circle(ctx, sx, sy, 10 + 4 * up, p && p.rank === 3 ? rainbowSoft(time, 0) : ha('#8f6bff', 0.22 + 0.2 * up), null);
      drawSkullShape(ctx, sx, sy, 6 + tier * 0.4, p && p.rank === 3 ? '#e8d8ff' : '#e9dfc6', glow);
      if (p && p.rank >= 2) cosmicOrbiters(ctx, sx, sy, 11, time);
      return;
    }
    // Schattenklinge (Standard)
    if (!front) return;
    const hx = r * 0.55 + thrust;
    const len = 26 + tier * 1.6;
    ctx.beginPath();
    ctx.moveTo(hx, handY - 2.5);
    ctx.quadraticCurveTo(hx + len * 0.6, handY - 9 - tier * 0.4, hx + len, handY - 2);
    ctx.quadraticCurveTo(hx + len * 0.55, handY + 1, hx, handY + 2.5);
    ctx.closePath();
    ctx.fillStyle = p && p.rank === 3 ? '#1a0a33' : '#2a1450';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = glow;
    ctx.stroke();
    ctx.fillStyle = p && p.trim && p.trim !== 'rainbow' ? p.trim : def.colors.trim;
    ctx.fillRect(hx - 3, handY - 4, 3, 8);
    if (up > 0) circle(ctx, hx + len * 0.7, handY - 3, 4 + 6 * up, typeof glow === 'string' && glow.charAt(0) === '#' ? ha(glow, 0.15 + 0.3 * up) : rainbowSoft(time, 3), null);
    if (casting && progress < 0.6) circle(ctx, hx + len - 4, handY - 3, 5 + 14 * progress, `rgba(143, 107, 255, ${0.6 * (1 - progress / 0.6)})`, null);
  }

  // ---------- Bestienzähmer: Peitsche, Speer, Horn ----------
  function drawBeastWeapon(ctx, p, def, r, progress, swing, time, front, elCol) {
    const base = p ? p.baseId : 'whip';
    const tier = p ? p.tier : 0;
    const lash = !p ? def.colors.trim : p.rank === 3 ? rainbow(time, 0) : p.rank === 2 ? '#ffd23f' : p.rank === 1 ? '#b072ff' : p.world === 'none' ? def.colors.trim : p.glow;
    if (front) {
      if (base !== 'horn') return;
      // Horn in der linken Hand
      ctx.save();
      ctx.translate(r * 0.5, -r * 0.85);
      ctx.rotate(-0.5);
      const len = 14 + tier * 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.quadraticCurveTo(len * 0.6, -6, len, -1.5);
      ctx.lineTo(len, 1.5);
      ctx.quadraticCurveTo(len * 0.6, 3, 0, 3.5);
      ctx.closePath();
      ctx.fillStyle = p.rank === 3 ? '#e8d8ff' : '#efe2c4';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = p.rank === 3 ? rainbow(time, 6) : p.trim && p.trim !== 'rainbow' ? p.trim : '#8b6a3a';
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillRect(len * 0.25, -4, 2, 8);
      ctx.fillRect(len * 0.6, -3.5, 2, 7);
      ctx.restore();
      return;
    }
    const tint = elCol && elCol.charAt(0) === '#' ? G.enemyVisuals.hexAlpha(elCol, 0.5).replace(/[\d.]+\)$/, 'ALPHA)') : null;
    const angle = G.classVisuals.parts.whipSwing(ctx, def, progress, swing, tint);
    if (base === 'spear') {
      ctx.save();
      ctx.rotate(angle);
      const len = def.attack.range * 0.55 + tier * 2;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = p.world === 'none' ? '#8b5a2b' : p.leather;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, 0);
      ctx.lineTo(r + len, 0);
      ctx.stroke();
      ctx.fillStyle = p.rank === 3 ? rainbow(time, 0) : p.world === 'none' ? '#d8dee6' : p.metal;
      ctx.beginPath();
      ctx.moveTo(r + len + 12 + tier, 0);
      ctx.lineTo(r + len - 2, -5);
      ctx.lineTo(r + len - 2, 5);
      ctx.closePath();
      ctx.fill();
      if (p.trim) {
        ctx.fillStyle = p.trim === 'rainbow' ? rainbow(time, 9) : p.trim;
        ctx.fillRect(r + len - 5, -3, 3, 6);
      }
      ctx.restore();
      return;
    }
    G.classVisuals.parts.whipLash(ctx, def, r, angle, progress, lash); // Peitsche (auch beim Horn in der rechten Hand)
  }

  // ---------- Live-Ebenen ----------

  function drawFeet(ctx, look, def, r, walk) {
    const p = look ? look.pieces.boots : null;
    const step = Math.sin(walk) * 4;
    const fill = !p ? def.colors.outline : p.rank === 3 ? '#1a0a33' : p.baseId === 'sandals' ? '#a07a4a' : p.tier >= 2 ? (p.world === 'none' ? '#8a96a3' : p.metal) : p.leather;
    const stroke = !p ? null : p.rank === 3 ? '#ff7ad9' : p.trim || null;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(r * 0.15 + step * side, side * r * 0.45, 5.5 + (p ? p.tier * 0.25 : 0), 3.6, 0, 0, TAU);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
    }
  }

  function drawWings(ctx, look, r, time) {
    const flap = Math.sin(time * 3) * 0.18;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * flap);
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, side * r * 0.4);
      ctx.quadraticCurveTo(-r * 1.2, side * r * 2.4, -r * 2.1, side * r * 1.9);
      ctx.quadraticCurveTo(-r * 1.4, side * r * 1.3, -r * 1.7, side * r * 0.9);
      ctx.quadraticCurveTo(-r * 1.1, side * r * 0.8, -r * 0.6, side * r * 0.3);
      ctx.closePath();
      ctx.fillStyle = rainbowSoft(time, side * 9);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rainbow(time, side * 9 + 4);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Unter der Figur, nicht gedreht: Set-Aura, MIMO-Aura, Verbesserungs-Leuchten
  function drawAuras(ctx, look, x, y, r, time) {
    if (look.upgradeGlow > 0) {
      const k = look.upgradeGlow;
      const wp = look.pieces.weapon || look.pieces.armor;
      const color = wp && wp.glow ? wp.glow : '#fff3c4';
      circle(ctx, x, y, r + 4 + 6 * k, ha(color.charAt(0) === '#' ? color : '#fff3c4', 0.08 + 0.22 * k * (0.75 + 0.25 * Math.sin(time * 4))));
    }
    if (look.setCount >= 4) {
      const color = G.effectData.worldLooks[look.set].glow;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3);
      circle(ctx, x, y + 2, r + 12 + pulse * 3, ha(color, 0.1), ha(color, 0.45 + 0.25 * pulse), 2);
    }
    if (look.mimo > 0) {
      const rr = r + 14 + look.mimo;
      ctx.lineWidth = 2;
      const seg = 12;
      for (let k = 0; k < seg; k++) {
        const a = time * 1.2 + (TAU * k) / seg;
        ctx.beginPath();
        ctx.arc(x, y, rr, a, a + TAU / seg - 0.12);
        ctx.strokeStyle = HUE_SOFT[(k * 3 + Math.floor(time * 12)) % 36];
        ctx.stroke();
      }
    }
  }

  // Schimmer/Leuchten über der Figur (gedreht)
  function drawShimmer(ctx, look, def, r, time) {
    const P = look.pieces;
    const armor = P.armor;
    if (armor) {
      if (armor.rank === 1) circle(ctx, 0, 0, r + 1, null, ha('#b072ff', 0.25 + 0.25 * Math.sin(time * 3)), 2);
      else if (armor.rank === 2) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);
        for (let k = 0; k < 4; k++) {
          const a = -0.9 + k * 0.6;
          circle(ctx, Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 2.5, ha('#ffd23f', 0.25 + 0.4 * pulse));
        }
      } else if (armor.rank === 3) circle(ctx, 0, 0, r + 1, null, rainbow(time, 0), 1.5);
      // Weltthemen: Eis glitzert, Kristall funkelt
      if (armor.world === 'ice' || armor.world === 'crystal') {
        const a = time * 2.3;
        const s = 0.5 + 0.5 * Math.sin(time * 7);
        circle(ctx, Math.cos(a) * r * 0.6, Math.sin(a * 1.3) * r * 0.6, 1.5 + s, ha('#ffffff', 0.4 + 0.5 * s));
      } else if (armor.world === 'volcano') {
        circle(ctx, 0, 0, r - 2, null, ha('#ff7a1a', 0.2 + 0.2 * Math.sin(time * 5)), 2);
      }
    }
    const h = P.helmet;
    if (h && h.rank >= 2) circle(ctx, 0, 0, r * 0.62, null, h.rank === 3 ? rainbowSoft(time, 6) : ha('#ffd23f', 0.3 + 0.2 * Math.sin(time * 4)), 1.5);
    // Amulett: kleines Leuchten
    const am = P.amulet;
    if (am) {
      const color = am.rank === 3 ? '#ff7ad9' : am.rank === 2 ? '#ffb020' : am.rank === 1 ? '#b072ff' : '#7fe3ff';
      circle(ctx, r * 0.74, 0, 4 + am.rank * 1.5 + Math.sin(time * 5), am.rank === 3 ? rainbowSoft(time, 0) : ha(color, 0.25 + 0.1 * am.rank));
    }
    // Ringe: farbige Aura an den Händen
    const hands = [r * 0.75, -r * 0.75];
    for (let k = 0; k < 2; k++) {
      const ring = P[k === 0 ? 'ring1' : 'ring2'];
      if (!ring) continue;
      const color = ring.rank === 3 ? null : ring.rank === 2 ? '#ffb020' : ring.rank === 1 ? '#b072ff' : ring.world === 'none' ? '#c9d1d9' : ring.glow;
      circle(ctx, r * 0.55, hands[k], 2.5 + ring.rank + 0.8 * Math.sin(time * 4 + k), color ? ha(color, 0.35 + 0.1 * ring.rank) : rainbowSoft(time, k * 18));
      circle(ctx, r * 0.55, hands[k], 1.4, color || rainbow(time, k * 18));
    }
  }

  // ---------- Öffentliche Zeichenfunktion ----------

  // opts: { walk (Laufphase), time, res (Auflösung für den Cache) }
  function draw(ctx, look, def, x, y, r, aimAngle, attackAngle, progress, opts) {
    const time = opts.time;
    const walk = opts.walk || 0;
    drawAuras(ctx, look, x, y, r, time);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(aimAngle);
    const swing = G.classVisuals.normalizeAngle(attackAngle - aimAngle);
    const P = look.pieces;
    if (P.armor && P.armor.rank === 3) drawWings(ctx, look, r, time);
    drawFeet(ctx, look, def, r, walk);

    // Waffe hinter dem Körper
    const wp = P.weapon;
    const elCol = look.element ? elementColor(look.element, time) : null;
    if (def.id === 'mage') drawMageWeapon(ctx, wp, def, r, progress, time, false);
    else if (def.id === 'necromancer') drawNecroWeapon(ctx, wp, def, r, progress, time, false);
    else if (def.id === 'beastmaster') drawBeastWeapon(ctx, wp, def, r, progress, swing, time, false, elCol);
    else if (def.id === 'warrior') {
      const col = wp ? weaponColors(wp, def) : { blade: '#e8edf2', edge: '#59636d', trim: '#c9a227' };
      const a = swordAngleFor(def, progress, swing, ctx, elCol && elCol.charAt(0) === '#' ? elCol : null);
      ctx.save();
      ctx.rotate(a);
      ctx.lineCap = 'butt';
      if (!wp || wp.baseId === 'sword' || wp.baseId === 'greatsword') drawBlade(ctx, wp, col, r, time);
      else if (wp.baseId === 'axe') drawAxe(ctx, wp, col, r, time);
      else drawMace(ctx, wp, col, r, time);
      ctx.restore();
    }

    // Körper aus dem Cache
    const entry = cached(look, def, r, opts.res || 1);
    ctx.drawImage(entry.canvas, -entry.half, -entry.half, entry.half * 2, entry.half * 2);

    // Waffe vor dem Körper
    if (def.id === 'mage') drawMageWeapon(ctx, wp, def, r, progress, time, true);
    else if (def.id === 'necromancer') drawNecroWeapon(ctx, wp, def, r, progress, time, true);
    else if (def.id === 'beastmaster') drawBeastWeapon(ctx, wp, def, r, progress, swing, time, true, elCol);
    else if (def.id === 'warrior') {
      if (!wp || wp.baseId !== 'greatsword') drawShield(ctx, wp, def, wp ? weaponColors(wp, def) : null, r, time);
    } else drawRangerBow(ctx, wp, def, r, progress, time);

    drawShimmer(ctx, look, def, r, time);
    ctx.restore();
  }

  // Füße für das bisherige Aussehen (ohne Ausrüstung), damit auch dort die Laufanimation sichtbar ist
  function drawPlainFeet(ctx, def, x, y, r, aimAngle, walk) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(aimAngle);
    drawFeet(ctx, null, def, r, walk);
    ctx.restore();
  }

  G.equipmentLook = Object.freeze({ build, draw, drawPlainFeet, pieceStyle, setInfo, stats, clearCache: () => cache.clear() });
})();
