// Glüglü-Shop: Kisten kaufen und öffnen, Glücksbonus, Statistik. Wird gespeichert.
// Das Item wird beim Kauf sofort ins Inventar gelegt – die Animation zeigt es nur an.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class ShopSystem {
    // levelSource(): Gegenstandsstufe-Grundlage (max(Stufe, Welle))
    constructor({ data, itemData, generator, inventory, progression, player, levelSource }) {
      this.data = data;
      this.itemData = itemData;
      this.generator = generator;
      this.inventory = inventory;
      this.progression = progression;
      this.player = player;
      this.levelSource = levelSource || (() => 1);
      this.onOpened = null; // (ergebnis) => void
      this.reset();
    }

    reset() {
      this.luck = 0;         // 0 … data.luck.max (Anteil, 0.15 = +15 %)
      this.opened = {};      // Kisten-id → Anzahl
      this.totalOpened = 0;
    }

    // Tatsächliche Chancen in Prozent (inkl. Glücksbonus), Summe 100
    effectiveChances(chestId) {
      const chest = this.data.byId[chestId];
      const f = this.data.luck.factors;
      const w = {};
      let total = 0;
      for (const r of this.itemData.rarityOrder) {
        w[r] = chest.chances[r] * (1 + this.luck * f[r]);
        total += w[r];
      }
      for (const r of this.itemData.rarityOrder) w[r] = total > 0 ? (w[r] / total) * 100 : 0;
      return w;
    }

    itemLevelFor(chestId) {
      return Math.max(1, Math.floor(this.levelSource())) + this.data.byId[chestId].ilvlBonus;
    }

    // null = kann gekauft werden, sonst Begründung
    buyError(chestId) {
      const chest = this.data.byId[chestId];
      if (!chest) return 'Unbekannte Kiste.';
      if (!this.player.classId) return 'Wähle zuerst eine Klasse.';
      if (this.progression.glueglue < chest.price) return 'Nicht genug Glüglü.';
      if (this.inventory.isFull()) return 'Inventar voll – verkaufe zuerst etwas.';
      return null;
    }

    // Kauft und öffnet eine Kiste. Gibt { item, chest, luckBefore, luckAfter } zurück oder null.
    open(chestId) {
      if (this.buyError(chestId)) return null;
      const chest = this.data.byId[chestId];
      const chances = this.effectiveChances(chestId);
      const rarity = this.generator.rollRarity(chances);
      const item = this.generator.generate({ rarity, ilvl: this.itemLevelFor(chestId), classId: this.player.classId });

      this.progression.glueglue -= chest.price;
      this.inventory.add(item, this.itemData.rarities[rarity].protected); // Legendär/MIMO nie verlieren

      const luckBefore = this.luck;
      if (this.itemData.rarities[rarity].rank >= 1) this.luck = 0; // Episch oder besser → zurücksetzen
      else this.luck = Math.min(this.data.luck.max, this.luck + this.data.luck.perMiss);

      this.opened[chestId] = (this.opened[chestId] || 0) + 1;
      this.totalOpened++;
      const result = { item, chest, luckBefore, luckAfter: this.luck };
      if (this.onOpened) this.onOpened(result);
      return result;
    }

    serialize() {
      return { luck: Math.round(this.luck * 1000) / 1000, opened: Object.assign({}, this.opened), totalOpened: this.totalOpened };
    }

    deserialize(d) {
      this.reset();
      if (Number.isFinite(d.luck)) this.luck = Math.max(0, Math.min(this.data.luck.max, d.luck));
      if (d.opened && typeof d.opened === 'object') {
        for (const id of Object.keys(d.opened)) {
          const n = d.opened[id];
          if (this.data.byId[id] && Number.isInteger(n) && n > 0) this.opened[id] = n;
        }
      }
      this.totalOpened = Number.isInteger(d.totalOpened) && d.totalOpened > 0 ? d.totalOpened : 0;
    }
  }

  G.ShopSystem = ShopSystem;
})();
