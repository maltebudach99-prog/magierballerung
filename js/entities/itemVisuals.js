// Aussehen der Items am Boden und beim Drop. MIMO: Regenbogen-Ringe, Lichtsäule und
// kreisende Sterne. Farben werden zwischengespeichert (keine neuen Strings pro Frame).
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;
  const ICON_FONT = '18px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

  // Regenbogenfarben in 36 Stufen
  const HUES = [];
  const HUES_SOFT = [];
  for (let i = 0; i < 36; i++) {
    HUES.push(`hsl(${i * 10}, 100%, 65%)`);
    HUES_SOFT.push(`hsla(${i * 10}, 100%, 65%, 0.35)`);
  }
  function hue(t, offset) {
    const i = Math.floor(((t * 120 + offset) % 360 + 360) % 360 / 10);
    return i;
  }

  function rarityColor(rarity) {
    return G.itemData.rarities[rarity].color;
  }

  function drawGroundItem(ctx, item, x, y, age) {
    const ha = G.enemyVisuals.hexAlpha;
    const r = item.rarity;

    if (r === 'legendary' || r === 'mimo') {
      // Lichtsäule
      const pulse = 0.6 + 0.4 * Math.sin(age * 4);
      ctx.fillStyle = r === 'mimo' ? HUES_SOFT[hue(age, 0)] : ha('#ffb020', 0.25 * pulse);
      ctx.fillRect(x - 7, y - 150, 14, 150);
      ctx.fillStyle = ha('#ffffff', 0.35 * pulse);
      ctx.fillRect(x - 2, y - 150, 4, 150);
    } else if (r === 'epic') {
      // Schmalere, violette Lichtsäule
      const pulse = 0.6 + 0.4 * Math.sin(age * 4);
      ctx.fillStyle = ha('#b072ff', 0.2 * pulse);
      ctx.fillRect(x - 4, y - 90, 8, 90);
      ctx.fillStyle = ha('#ffffff', 0.22 * pulse);
      ctx.fillRect(x - 1, y - 90, 2, 90);
    }

    if (r === 'mimo') {
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(x, y, 14 + k * 6 + Math.sin(age * 5 + k) * 2, 0, TAU);
        ctx.lineWidth = 3;
        ctx.strokeStyle = HUES[hue(age, k * 90)];
        ctx.stroke();
      }
      // Kreisende Sterne
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let k = 0; k < 5; k++) {
        const a = age * 2 + (TAU * k) / 5;
        ctx.fillStyle = HUES[hue(age, k * 72)];
        ctx.fillText('✦', x + Math.cos(a) * 30, y + Math.sin(a) * 18);
      }
    } else {
      const color = rarityColor(r);
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, TAU);
      ctx.fillStyle = ha(color, r === 'normal' ? 0.18 : 0.3);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();
    }

    ctx.font = ICON_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(item.icon, x, y + 1);

    // Name über Legendär/MIMO
    if (r === 'legendary' || r === 'mimo') {
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.strokeText(item.name, x, y - 22);
      ctx.fillStyle = r === 'mimo' ? HUES[hue(age, 0)] : '#ffb020';
      ctx.fillText(item.name, x, y - 22);
    }
  }

  // Drop-Effekt (Bildschirm-unabhängig, in Weltkoordinaten), t = 0…1
  function drawDropBurst(ctx, rarity, x, y, t, age) {
    const ha = G.enemyVisuals.hexAlpha;
    if (rarity === 'mimo') {
      for (let k = 0; k < 4; k++) {
        const rk = t - k * 0.12;
        if (rk <= 0 || rk >= 1) continue;
        ctx.beginPath();
        ctx.arc(x, y, 20 + rk * 220, 0, TAU);
        ctx.lineWidth = 8 * (1 - rk);
        ctx.strokeStyle = HUES[hue(age, k * 80)];
        ctx.stroke();
      }
      // Sternenexplosion
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = Math.max(0, 1 - t);
      for (let k = 0; k < 14; k++) {
        const a = (TAU * k) / 14;
        const d = 20 + t * 160;
        ctx.fillStyle = HUES[(k * 3 + hue(age, 0)) % 36];
        ctx.fillText('✦', x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.globalAlpha = 1;
    } else {
      const color = rarityColor(rarity);
      ctx.beginPath();
      ctx.arc(x, y, 15 + t * 60, 0, TAU);
      ctx.lineWidth = 4 * (1 - t);
      ctx.strokeStyle = ha(color, 1 - t);
      ctx.stroke();
    }
  }

  G.itemVisuals = Object.freeze({ drawGroundItem, drawDropBurst, HUES, hue, rarityColor, ICON_FONT });
})();
