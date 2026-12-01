// Aufsammelbare Gegenstände am Boden: Glüglü-Münzen, Heil- und Manakugeln, Items (gepoolt).
// Legendäre und MIMO-Items verschwinden nie: kein Zeitlimit, und beim Aufräumen der Welt
// (Niederlage) wandern sie ins Inventar.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  class PickupSystem {
    // showText(x, y, text, style); inventory/itemData optional (für Items);
    // onItemSpawn(item, x, y): z. B. Einblendung bei MIMO-Fund
    constructor({ data, player, progression, showText, inventory, itemData, onItemSpawn }) {
      this.data = data;
      this.player = player;
      this.progression = progression;
      this.showText = showText;
      this.inventory = inventory || null;
      this.itemData = itemData || null;
      this.onItemSpawn = onItemSpawn || null;
      this.fullHintTimer = 0;
      // Zusätzliche Sammler (z. B. Begleiter): [{ x, y, radius, magnet, types: ['coin', …] }]
      this.collectors = [];
      this.goldMultProvider = null; // () => Faktor auf eingesammelte Glüglü-Münzen
      this.onMaterial = null;       // (materialId, anzahl) => void – Material eingesammelt
      this.pool = new G.Pool(
        () => ({ type: '', x: 0, y: 0, vx: 0, vy: 0, value: 0, life: 0, age: 0, item: null }),
        32,
        data.maxCount
      );
      // Drop-Effekte (Ring bei Episch/Legendär, kosmische Explosion bei MIMO)
      this.bursts = new G.Pool(() => ({ rarity: '', x: 0, y: 0, time: 0, duration: 0 }), 4, 32);
      this.time = 0;
      this.particles = null; // optional: Sternenregen, Funken (nur Anzeige)
      this.audio = null;     // optional: Klänge für Drops und Einsammeln
    }

    _isProtected(item) {
      return !!this.itemData.rarities[item.rarity].protected;
    }

    spawnItem(item, x, y, scatter) {
      const p = this.pool.acquire();
      if (!p) {
        // Kein Platz am Boden: Legendär/MIMO direkt ins Inventar, damit sie nie verloren gehen
        if (this._isProtected(item) && this.inventory) this.inventory.add(item, true);
        return;
      }
      const ang = Math.random() * TAU;
      const pop = scatter ? scatter * (1.5 + Math.random()) : 60 + Math.random() * 40;
      p.type = 'item';
      p.item = item;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * pop;
      p.vy = Math.sin(ang) * pop;
      p.value = 0;
      p.life = this._isProtected(item) ? Infinity : this.itemData.drops.groundLifetime;
      p.age = 0;
      if (this.audio && item.rarity !== 'normal') this.audio.play('drop_' + item.rarity);
      if (this.particles) {
        if (item.rarity === 'mimo') this.particles.burst('rainbow', x, y, 40);
        else if (item.rarity === 'legendary') this.particles.burst('rune', x, y, 20);
        else if (item.rarity === 'epic') this.particles.burst('spark', x, y, 8, '#b072ff');
      }
      if (item.rarity !== 'normal') {
        const b = this.bursts.acquire();
        if (b) {
          b.rarity = item.rarity;
          b.x = x;
          b.y = y;
          b.time = 0;
          b.duration = item.rarity === 'mimo' ? 1.6 : 0.6;
        }
      }
      if (this.onItemSpawn) this.onItemSpawn(item, x, y);
    }

    // Crafting-Material am Boden (fliegt wie Münzen zum Spieler)
    spawnMaterial(materialId, count, x, y, scatter) {
      const p = this.pool.acquire();
      if (!p) {
        if (this.onMaterial) this.onMaterial(materialId, count); // kein Platz am Boden: direkt gutschreiben
        return;
      }
      const ang = Math.random() * TAU;
      const pop = scatter ? scatter * (1.5 + Math.random()) : 50 + Math.random() * 40;
      p.type = 'material';
      p.material = materialId;
      p.item = null;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * pop;
      p.vy = Math.sin(ang) * pop;
      p.value = count;
      p.life = this._isRareMaterial(materialId) ? Infinity : this.data.lifetime * 2;
      p.age = 0;
    }

    // Legendäre und MIMO-Materialien gehen nie verloren (wie geschützte Items)
    _isRareMaterial(id) {
      const m = G.craftingData ? G.craftingData.materials[id] : null;
      return !!m && (m.tier === 'legendary' || m.tier === 'mimo');
    }

    protectedGroundMaterials() {
      const out = [];
      for (const p of this.pool.active) if (p.type === 'material' && this._isRareMaterial(p.material)) out.push({ id: p.material, count: p.value });
      return out;
    }

    // Legendär/MIMO, die noch am Boden liegen (werden mitgespeichert)
    protectedGroundItems() {
      const out = [];
      for (const p of this.pool.active) if (p.type === 'item' && this._isProtected(p.item)) out.push(p.item);
      return out;
    }

    // scatter > 0: Gegenstand springt in zufällige Richtung (z. B. Boss-Münzregen)
    spawn(type, x, y, value, scatter) {
      const p = this.pool.acquire();
      if (!p) return;
      const ang = Math.random() * TAU;
      const pop = scatter ? scatter * (2 + Math.random() * 2) : 40 + Math.random() * 40;
      p.type = type;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * pop;
      p.vy = Math.sin(ang) * pop;
      p.value = value;
      p.life = this.data.lifetime;
      p.age = 0;
      p.item = null;
    }

    // keepProtected (Standard): Legendär/MIMO vom Boden ins Inventar retten.
    // false nur beim Laden eines Spielstands – dann ist der geladene Stand maßgeblich
    // (am Boden liegende Legendär/MIMO wurden mitgespeichert).
    clear(keepProtected = true) {
      if (keepProtected) {
        for (const p of this.pool.active) {
          if (p.type === 'item' && this.inventory && this._isProtected(p.item)) this.inventory.add(p.item, true);
          if (p.type === 'material' && this.onMaterial && this._isRareMaterial(p.material)) this.onMaterial(p.material, p.value);
        }
      }
      for (const p of this.pool.active) p.item = null;
      this.pool.releaseAll();
      this.bursts.releaseAll();
      this.collectors.length = 0;
    }

    update(dt) {
      const list = this.pool.active;
      const pl = this.player;
      const d = this.data;
      const friction = Math.exp(-5 * dt);
      this.time += dt;
      const bursts = this.bursts.active;
      for (let i = bursts.length - 1; i >= 0; i--) {
        bursts[i].time += dt;
        if (bursts[i].time >= bursts[i].duration) this.bursts.releaseAt(i);
      }
      if (this.fullHintTimer > 0) this.fullHintTimer -= dt;
      const inventoryFull = this.inventory ? this.inventory.isFull() : false;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        p.life -= dt; // Legendär/MIMO: Infinity → verschwinden nie
        if (p.life <= 0) {
          p.item = null;
          this.pool.releaseAt(i);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= friction;
        p.vy *= friction;
        // Liegende MIMO-Items: ständiger Sternenregen; Legendär: aufsteigende Runen
        if (this.particles && p.type === 'item') {
          if (p.item.rarity === 'mimo') this.particles.maybe(dt * 14, 'rainbow', p.x + (Math.random() - 0.5) * 40, p.y - 60 - Math.random() * 80);
          else if (p.item.rarity === 'legendary') this.particles.maybe(dt * 5, 'rune', p.x + (Math.random() - 0.5) * 14, p.y);
        }
        if (pl.dead || p.age < (p.type === 'item' ? 0.6 : 0.35)) continue; // kurz liegen lassen, damit man das Auftauchen sieht

        // Begleiter sammeln, was zu ihren Typen passt
        if (this.collectors.length > 0 && !(p.type === 'item' && inventoryFull)) {
          let taken = false;
          for (let c = 0; c < this.collectors.length && !taken; c++) {
            const col = this.collectors[c];
            if (!col.types.includes(p.type)) continue;
            const cx = col.x - p.x;
            const cy = col.y - p.y;
            const cd = Math.sqrt(cx * cx + cy * cy);
            if (cd <= col.radius) {
              this._collect(p);
              p.item = null;
              this.pool.releaseAt(i);
              taken = true;
            } else if (cd < col.magnet) {
              const step = Math.min(cd, d.magnetSpeed * dt);
              p.x += (cx / cd) * step;
              p.y += (cy / cd) * step;
            }
          }
          if (taken) continue;
        }

        const dx = pl.x - p.x;
        const dy = pl.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        // Volles Inventar: Items bleiben liegen (nur Hinweis)
        if (p.type === 'item' && inventoryFull) {
          if (dist <= pl.radius + d.collectRadius + 10 && this.fullHintTimer <= 0) {
            this.showText(pl.x, pl.y - pl.radius - 14, G.t('msg.inventoryFull'), 'info');
            this.fullHintTimer = 2;
          }
          continue;
        }
        if (dist <= pl.radius + d.collectRadius) {
          this._collect(p);
          p.item = null;
          this.pool.releaseAt(i);
        } else if (dist < d.magnetRadius * (1 + (pl._talent ? pl._talent('pickupRadius') : 0))) { // Talent: größerer Sammelradius
          const step = Math.min(dist, d.magnetSpeed * dt);
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
        }
      }
    }

    _collect(p) {
      const pl = this.player;
      if (p.type === 'coin') {
        const value = Math.round(p.value * (this.goldMultProvider ? this.goldMultProvider() : 1) * (G.balance ? G.balance.glueglue : 1));
        this.progression.addGlueglue(value);
        this.showText(pl.x, pl.y - pl.radius - 10, G.t('pickup.glueglue', { amount: value }), 'gold');
        if (this.audio) this.audio.play('coin');
      } else if (p.type === 'heal') {
        const healed = pl.heal(pl.maxHp * this.data.healFraction * (1 + (pl._talent ? pl._talent('pickupHeal') : 0))); // Talent: Heilkugeln stärker
        if (healed > 0) this.showText(pl.x, pl.y - pl.radius - 10, `+${Math.round(healed)}`, 'heal');
        if (this.audio) this.audio.play('pickup');
        if (this.particles) this.particles.burst('aura', pl.x, pl.y + pl.radius * 0.5, 8, '#5ee08a');
      } else if (p.type === 'mana') {
        pl.restoreMana(this.data.manaAmount);
        this.showText(pl.x, pl.y - pl.radius - 10, G.t('pickup.mana', { amount: this.data.manaAmount }), 'info');
      } else if (p.type === 'item') {
        if (this.inventory.add(p.item)) {
          this.showText(pl.x, pl.y - pl.radius - 14, p.item.name, `item-${p.item.rarity}`);
          if (this.audio) this.audio.play('pickup');
        }
      } else if (p.type === 'material') {
        if (this.onMaterial) this.onMaterial(p.material, p.value);
        const m = G.craftingData ? G.craftingData.materials[p.material] : null;
        if (m) this.showText(pl.x, pl.y - pl.radius - 12, G.t('pickup.material', { count: p.value, name: m.name }), `item-${m.tier}`);
      }
    }

    _renderMaterial(ctx, p, bob) {
      const m = G.craftingData.materials[p.material];
      const color = m.tier === 'mimo' ? G.itemVisuals.HUES[G.itemVisuals.hue(p.age, 0)] : G.itemData.rarities[m.tier].color;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, m.tier === 'normal' ? 9 : 12, 0, TAU);
      ctx.fillStyle = G.enemyVisuals.hexAlpha(m.tier === 'mimo' ? '#ff7ad9' : color, m.tier === 'normal' ? 0.18 : 0.32);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.font = '13px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(m.icon, p.x, p.y + bob + 1);
    }

    render(ctx) {
      const list = this.pool.active;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        // Blinken in den letzten 5 Sekunden
        if (p.life < 5 && Math.floor(p.life * 6) % 2 === 0) continue;
        const bob = Math.sin(p.age * 5) * 2;
        if (p.type === 'item') {
          G.itemVisuals.drawGroundItem(ctx, p.item, p.x, p.y + bob, p.age);
        } else if (p.type === 'material') {
          this._renderMaterial(ctx, p, bob);
        } else if (p.type === 'coin') {
          const r = p.value >= 20 ? 9 : 6;
          ctx.beginPath();
          ctx.arc(p.x, p.y + bob, r, 0, TAU);
          ctx.fillStyle = '#ffd23f';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#a57a00';
          ctx.stroke();
          ctx.fillStyle = '#fff6c0';
          ctx.fillRect(p.x - r * 0.35, p.y + bob - r * 0.45, r * 0.3, r * 0.9);
        } else {
          const heal = p.type === 'heal';
          ctx.beginPath();
          ctx.arc(p.x, p.y + bob, 10, 0, TAU);
          ctx.fillStyle = heal ? 'rgba(229, 83, 75, 0.35)' : 'rgba(61, 123, 224, 0.35)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x, p.y + bob, 6, 0, TAU);
          ctx.fillStyle = heal ? '#e5534b' : '#3d7be0';
          ctx.fill();
          if (heal) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(p.x - 1, p.y + bob - 4, 2, 8);
            ctx.fillRect(p.x - 4, p.y + bob - 1, 8, 2);
          }
        }
      }
      const bursts = this.bursts.active;
      for (let i = 0; i < bursts.length; i++) {
        const b = bursts[i];
        G.itemVisuals.drawDropBurst(ctx, b.rarity, b.x, b.y, b.time / b.duration, this.time);
      }
    }
  }

  G.PickupSystem = PickupSystem;
})();
