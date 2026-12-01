// HUD auf dem Canvas (kein DOM im Game Loop): Klasse, Leben, Mana, Angriffsbereitschaft.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function bar(ctx, x, y, w, h, ratio, color, label) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * ratio), h - 4);
    if (label) {
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    }
  }

  function renderProgress(ctx, progression, prestigeLevel) {
    const x = 16;
    const y = 16;
    const w = 220;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    const levelText = prestigeLevel > 0
      ? G.t('hud.levelPrestige', { prestige: prestigeLevel, level: progression.level })
      : G.t('hud.level', { level: progression.level });
    ctx.strokeText(levelText, x, y + 12);
    ctx.fillStyle = '#e6edf3';
    ctx.fillText(levelText, x, y + 12);

    // Glüglü mit Münzsymbol
    const coinX = x + w - 70;
    ctx.beginPath();
    ctx.arc(coinX, y + 7, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#a57a00';
    ctx.stroke();
    const gText = G.t('hud.glueglue', { amount: progression.glueglue });
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.strokeText(gText, coinX + 12, y + 12);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(gText, coinX + 12, y + 12);

    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const need = progression.xpToNext();
    bar(ctx, x, y + 20, w, 14, progression.xp / need, '#9b59ff', G.t('hud.xp', { xp: progression.xp, need }));
  }

  function renderHud(ctx, player, viewWidth, viewHeight, progression, prestigeLevel) {
    const def = player.classDef;
    if (!def) return;
    if (progression) renderProgress(ctx, progression, prestigeLevel || 0);

    const w = 220;
    const x = 16;
    let y = viewHeight - 16 - (player.maxMana > 0 ? 70 : 48);
    if (player.poisonTime > 0 || player.slowTime > 0) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = 'bold 12px system-ui, sans-serif';
      let sx = x + 90;
      if (player.poisonTime > 0) {
        ctx.fillStyle = '#7ddc3a';
        ctx.fillText(G.t('hud.poisoned', { seconds: Math.ceil(player.poisonTime) }), sx, y);
        sx += 110;
      }
      if (player.slowTime > 0) {
        ctx.fillStyle = '#6fc3ff';
        ctx.fillText(G.t('hud.slowed', { seconds: Math.ceil(player.slowTime) }), sx, y);
      }
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.strokeText(def.name, x, y);
    ctx.fillStyle = def.colors.trim;
    ctx.fillText(def.name, x, y);
    y += 6;

    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    bar(ctx, x, y, w, 18, player.hp / player.maxHp, '#d64545', G.t('hud.hp', { hp: Math.ceil(player.hp), max: player.maxHp }));
    y += 22;
    if (player.maxMana > 0) {
      bar(ctx, x, y, w, 18, player.mana / player.maxMana, '#3d7be0', G.t('hud.mana', { mana: Math.floor(player.mana), max: player.maxMana }));
      y += 22;
    }
    // Angriffsbereitschaft (füllt sich während der Abklingzeit)
    const ready = 1 - Math.max(0, player.attackCooldown) / def.attack.cooldown;
    bar(ctx, x, y, w, 6, ready, ready >= 1 ? '#e6edf3' : '#8b949e', null);
  }

  // ---------- Fähigkeitenleiste (unten Mitte) ----------

  const SLOT_KEYS = ['1 / Q', '2 / E', '3 / R', '4 / F'];
  const ICON_FONT = '24px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

  function renderAbilityBar(ctx, viewW, viewH, player, skillTree, abilities, pulseTime) {
    if (!player.classDef || !skillTree.classId) return;
    const size = 52;
    const gap = 8;
    const total = skillTree.slots.length * size + (skillTree.slots.length - 1) * gap;
    // Schmaler Bildschirm: nicht über den Lebensbalken (links bis x = 236) legen
    const x0 = Math.max((viewW - total) / 2, Math.min(252, viewW - total - 8));
    const y0 = viewH - size - 22;
    const data = G.abilityData.byId;

    for (let i = 0; i < skillTree.slots.length; i++) {
      const id = skillTree.slots[i];
      const x = x0 + i * (size + gap);
      ctx.fillStyle = 'rgba(13, 17, 23, 0.8)';
      ctx.fillRect(x, y0, size, size);
      ctx.lineWidth = 2;
      ctx.strokeStyle = id ? data[id].color : '#30363d';
      ctx.strokeRect(x + 1, y0 + 1, size - 2, size - 2);

      if (id) {
        const def = data[id];
        const stats = skillTree.getAbilityStats(id);
        ctx.font = ICON_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(def.icon, x + size / 2, y0 + size / 2);

        const manaCost = stats.manaCost * player.getManaCostMultiplier();
        const noMana = manaCost > player.mana;
        const cd = abilities.cooldownFor(id);
        if (cd > 0) {
          // Abklingzeit als dunkler Kreissektor + Sekunden
          const frac = Math.min(1, cd / abilities.maxCooldownFor(id));
          ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
          ctx.beginPath();
          ctx.moveTo(x + size / 2, y0 + size / 2);
          ctx.arc(x + size / 2, y0 + size / 2, size * 0.72, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
          ctx.closePath();
          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 2, y0 + 2, size - 4, size - 4);
          ctx.clip();
          ctx.beginPath();
          ctx.moveTo(x + size / 2, y0 + size / 2);
          ctx.arc(x + size / 2, y0 + size / 2, size * 0.72, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          ctx.font = 'bold 16px system-ui, sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
          const txt = cd >= 1 ? String(Math.ceil(cd)) : cd.toFixed(1).replace('.', ',');
          ctx.strokeText(txt, x + size / 2, y0 + size / 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(txt, x + size / 2, y0 + size / 2);
        } else if (noMana) {
          ctx.fillStyle = 'rgba(30, 60, 140, 0.55)';
          ctx.fillRect(x + 2, y0 + 2, size - 4, size - 4);
        }
        if (stats.manaCost > 0) {
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = noMana ? '#ff7b72' : '#8fc8ff';
          ctx.fillText(String(Math.round(manaCost)), x + size - 4, y0 + size - 2);
        }
        // Aufladungen (Talente): Anzahl links oben
        if (stats.charges > 1) {
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = '#ffd23f';
          ctx.fillText(String(abilities.chargesFor(id)), x + 4, y0 + 3);
        }
        // Umschalt-Fähigkeit eingeschaltet: leuchtender Rahmen
        if (abilities.isToggled && abilities.isToggled(id)) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#ffffff';
          ctx.strokeRect(x - 1, y0 - 1, size + 2, size + 2);
        }
      } else {
        ctx.font = '18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#484f58';
        ctx.fillText('–', x + size / 2, y0 + size / 2);
      }

      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.strokeText(SLOT_KEYS[i], x + size / 2, y0 + size + 3);
      ctx.fillStyle = '#c9d1d9';
      ctx.fillText(SLOT_KEYS[i], x + size / 2, y0 + size + 3);
    }

    // Hinweis auf freie Talentpunkte (nur wenn die Klasse Talentbäume hat)
    const points = player.talents && player.talents.trees().length ? player.talents.availablePoints() : 0;
    if (points > 0) {
      const pulse = 0.6 + 0.4 * Math.sin(pulseTime * 5);
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
      const txt = G.t('hud.talentPoints', { count: points });
      ctx.strokeText(txt, viewW / 2, y0 - 8);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(txt, viewW / 2, y0 - 8);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Ausrüstung (unten links, über den Lebensbalken) ----------

  const EQUIP_FONT = '15px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

  function renderEquipmentBar(ctx, viewW, viewH, player, inventory, time) {
    if (!player.classDef) return;
    const d = G.itemData;
    const size = 28;
    const gap = 4;
    const x0 = 16;
    const y0 = viewH - 16 - (player.maxMana > 0 ? 70 : 48) - 24 - size;
    for (let i = 0; i < d.slotOrder.length; i++) {
      const slot = d.slotOrder[i];
      const item = inventory.equippedItem(slot);
      const x = x0 + i * (size + gap);
      ctx.fillStyle = 'rgba(13, 17, 23, 0.75)';
      ctx.fillRect(x, y0, size, size);
      ctx.lineWidth = 2;
      if (item && item.rarity === 'mimo') ctx.strokeStyle = G.itemVisuals.HUES[G.itemVisuals.hue(time, i * 40)];
      else ctx.strokeStyle = item ? d.rarities[item.rarity].color : '#30363d';
      ctx.strokeRect(x + 1, y0 + 1, size - 2, size - 2);
      ctx.font = EQUIP_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = item ? 1 : 0.25;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(item ? item.icon : d.slots[slot].icon, x + size / 2, y0 + size / 2 + 1);
      ctx.globalAlpha = 1;
    }
    // Inventar-Füllstand
    const full = inventory.isFull();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    const txt = full
      ? G.t('hud.inventoryFull', { count: inventory.count, capacity: d.capacity })
      : G.t('hud.inventory', { count: inventory.count, capacity: d.capacity });
    const tx = x0 + d.slotOrder.length * (size + gap) + 4;
    ctx.strokeText(txt, tx, y0 + size / 2);
    ctx.fillStyle = full ? '#ff7b72' : '#c9d1d9';
    ctx.fillText(txt, tx, y0 + size / 2);
  }

  // ---------- Name und Titel über der Spielfigur (Weltkoordinaten) ----------

  function renderPlayerName(ctx, x, y, radius, name, title) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    const top = y - radius - (title ? 22 : 10);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.strokeText(name, x, top);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, x, top);
    if (title) {
      ctx.font = 'italic 11px system-ui, sans-serif';
      ctx.strokeText(title, x, top + 13);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(title, x, top + 13);
    }
  }

  // ---------- Quest-Übersicht (rechts oben) ----------

  function renderQuestTracker(ctx, viewW, quests) {
    const active = [];
    for (const q of quests.daily.quests) if (!q.done) active.push(q);
    for (const q of quests.weekly.quests) if (!q.done) active.push(q);
    if (active.length === 0) return;
    const w = 210;
    const x = viewW - w - 16;
    let y = 64;
    ctx.fillStyle = 'rgba(13, 17, 23, 0.6)';
    ctx.fillRect(x - 8, y - 4, w + 16, 18 + Math.min(4, active.length) * 30);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#8b949e';
    ctx.fillText(G.t('hud.quests'), x, y);
    y += 16;
    for (let i = 0; i < active.length && i < 4; i++) {
      const info = quests.periodProgress(active[i]);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(info.def.name, x, y);
      const label = info.def.metric === 'playTime'
        ? G.t('hud.questMinutes', { progress: Math.floor(info.progress / 60), target: Math.floor(info.target / 60) })
        : `${Math.floor(info.progress)}/${info.target}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8b949e';
      ctx.fillText(label, x + w, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#21262d';
      ctx.fillRect(x, y + 15, w, 5);
      ctx.fillStyle = quests.weekly.quests.includes(active[i]) ? '#b072ff' : '#3fb950';
      ctx.fillRect(x, y + 15, w * Math.min(1, info.progress / info.target), 5);
      y += 30;
    }
  }

  G.renderHud = renderHud;
  G.renderAbilityBar = renderAbilityBar;

  // Talent-Stapel und Ladeanzeigen über der Fähigkeitenleiste (nur aktive; reines Zeichnen, keine Allokation)
  function renderTalentHud(ctx, viewW, viewH, player) {
    const fx = player.talentFx;
    if (!fx || !player.classDef) return;
    const items = fx.hudItems();
    const size = 52;
    const total = 4 * size + 3 * 8;
    let x = Math.max((viewW - total) / 2, Math.min(252, viewW - total - 8));
    const y = viewH - size - 22 - 50;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (let i = 0; i < items.stacks.length; i++) {
      const s = items.stacks[i];
      if (s.count <= 0 || s.def.hidden) continue;
      const label = `${s.def.label || talentName(s.talentId)} ×${s.count}`;
      const w = ctx.measureText(label).width + 12;
      ctx.fillStyle = 'rgba(13, 17, 23, 0.8)';
      ctx.fillRect(x, y - 9, w, 18);
      ctx.strokeStyle = s.def.color || '#ffd23f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y - 8.5, w - 1, 17);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x + 6, y);
      x += w + 6;
    }
    for (let i = 0; i < items.meters.length; i++) {
      const m = items.meters[i];
      if (m.def.hidden) continue;
      const w = 90;
      const k = Math.min(1, m.value / m.def.max);
      ctx.fillStyle = 'rgba(13, 17, 23, 0.8)';
      ctx.fillRect(x, y - 9, w, 18);
      ctx.fillStyle = m.def.color || '#7fe3ff';
      ctx.fillRect(x + 1, y - 8, (w - 2) * k, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(m.def.label || talentName(m.talentId), x + 5, y);
      x += w + 6;
    }
  }

  function talentName(id) {
    const e = G.talentData && G.talentData.byId[id];
    return e ? e.talent.name : '';
  }

  G.renderTalentHud = renderTalentHud;
  G.renderEquipmentBar = renderEquipmentBar;
  G.renderPlayerName = renderPlayerName;
  G.renderQuestTracker = renderQuestTracker;
})();
