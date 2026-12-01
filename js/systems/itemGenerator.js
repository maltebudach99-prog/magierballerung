// Erzeugt Items (Seltenheit, Werte, Namen, MIMO-Unikate) und würfelt Monster-Drops aus.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function randRange(a, b) {
    return a + Math.random() * (b - a);
  }

  function roundStat(def, v) {
    const r = def.percent && v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
    return Math.max(def.percent ? 0.1 : 1, Math.min(def.max, r));
  }

  // Stärke eines Items (für Vergleich, Sortierung, Aufräumen)
  function computeScore(item, data) {
    let s = 0;
    for (const key of Object.keys(item.stats)) {
      const def = data.stats[key];
      if (def) s += def.weight * item.stats[key];
    }
    if (item.passive) s += 60 * (1 + data.levelScaling * (item.ilvl - 1));
    return Math.round(s);
  }

  function sellValue(item, data) {
    const r = data.rarities[item.rarity];
    return Math.round(r.sellBase * (1 + data.sellLevelScaling * (item.ilvl - 1)) * (1 + 0.15 * (item.upgrade || 0)));
  }

  // Werte eines verbesserten Items (+1 … +10): jede Stufe +X % (siehe js/data/crafting.js)
  function upgradedStats(baseStats, level, data) {
    const per = G.craftingData ? G.craftingData.upgrade.statBonusPerLevel : 0.1;
    const out = {};
    for (const key of Object.keys(baseStats)) {
      const def = data.stats[key];
      const v = Math.round(baseStats[key] * (1 + per * level) * 10) / 10;
      // Verbesserung darf die normale Obergrenze überschreiten (bis zum Doppelten)
      out[key] = def ? Math.min(def.max * 2, v) : v;
    }
    return out;
  }

  class ItemGenerator {
    constructor(data) {
      this.data = data;
      this.worldProvider = null; // () => Welt-ID (optional)
    }

    rollRarity(weights) {
      let total = 0;
      for (const id of this.data.rarityOrder) total += weights[id] || 0;
      let roll = Math.random() * total;
      for (const id of this.data.rarityOrder) {
        roll -= weights[id] || 0;
        if (roll < 0) return id;
      }
      return 'normal';
    }

    _eligibleStats(classId) {
      return this.data.statOrder.filter((k) => {
        const c = this.data.stats[k].classes;
        return !c || (classId && c.includes(classId));
      });
    }

    _pickBase(classId, type) {
      const list = Object.values(this.data.bases).filter(
        (b) => (!type || b.type === type) && (b.type !== 'weapon' || !classId || b.classId === classId)
      );
      return list[Math.floor(Math.random() * list.length)];
    }

    _scale(key, factor, ilvl, rarity) {
      const def = this.data.stats[key];
      const level = 1 + this.data.levelScaling * (ilvl - 1);
      return roundStat(def, def.base * level * this.data.rarities[rarity].statMult * factor);
    }

    // options: { rarity, ilvl, classId, type?, uniqueId? }
    generate(options) {
      const d = this.data;
      const ilvl = Math.max(1, Math.floor(options.ilvl || 1));
      const rarity = options.rarity || 'normal';
      if (rarity === 'mimo') return this._generateUnique(ilvl, options.classId, options.uniqueId, options.type);

      const base = this._pickBase(options.classId, options.type);
      const eligible = this._eligibleStats(options.classId);
      const main = eligible.includes(base.main) ? base.main : 'damage';
      const stats = {};
      stats[main] = this._scale(main, randRange(1.1, 1.3), ilvl, rarity);

      const [minExtra, maxExtra] = d.rarities[rarity].extraStats;
      const extraCount = minExtra + Math.floor(Math.random() * (maxExtra - minExtra + 1));
      const pool = eligible.filter((k) => k !== main);
      const extras = [];
      for (let i = 0; i < extraCount && pool.length > 0; i++) {
        const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        stats[k] = this._scale(k, randRange(0.7, 1.05), ilvl, rarity);
        extras.push(k);
      }

      let name = `${d.nameParts.adjective[main]}${d.nameParts.endings[base.gender]} ${base.name}`;
      if (d.rarities[rarity].rank >= 1 && extras.length > 0) name += ` ${d.nameParts.suffix[extras[0]]}`;

      return this._finish({ baseId: base.id, rarity, ilvl, name, stats, passive: null, uniqueId: null });
    }

    _generateUnique(ilvl, classId, uniqueId, type) {
      const d = this.data;
      let u = uniqueId ? d.uniques[uniqueId] : null;
      if (!u) {
        const list = Object.values(d.uniques).filter((x) => {
          const b = d.bases[x.base];
          return (!type || b.type === type) && (b.type !== 'weapon' || !classId || b.classId === classId);
        });
        u = list[Math.floor(Math.random() * list.length)];
      }
      const stats = {};
      for (const key of Object.keys(u.stats)) stats[key] = this._scale(key, u.stats[key] * randRange(0.95, 1.1), ilvl, 'mimo');
      return this._finish({ baseId: u.base, rarity: 'mimo', ilvl, name: u.name, stats, passive: u.passive, uniqueId: u.id });
    }

    _finish(item) {
      const base = this.data.bases[item.baseId];
      item.id = null;
      item.type = base.type;
      item.icon = base.icon;
      item.classId = base.classId || null;
      item.locked = false;
      item.isNew = true;
      // Herkunftswelt bestimmt das Aussehen am Charakter (Vulkan glüht, Eis glitzert …)
      if (this.worldProvider) item.world = this.worldProvider();
      item.score = computeScore(item, this.data);
      return item;
    }

    // Seltenheitsgewichte mit Bonus (Welt, Begleiter): Gewicht × (1 + b × Faktor), Faktoren in items.js drops.rarityBoost
    boostedWeights(weights, boost) {
      if (!boost) return weights;
      const f = this.data.drops.rarityBoost;
      return {
        normal: weights.normal,
        epic: weights.epic * (1 + boost * f.epic),
        legendary: weights.legendary * (1 + boost * f.legendary),
        mimo: weights.mimo * (1 + boost * f.mimo),
      };
    }

    // Drops eines besiegten Gegners. def.rewards.itemChance überschreibt die Kategorie-Chance.
    // bonus (optional): { chanceMult, rarityBoost }
    rollDrops(enemyDef, ilvl, classId, bonus) {
      const cat = this.data.drops.byCategory[enemyDef.category];
      if (!cat) return [];
      const base = enemyDef.rewards && enemyDef.rewards.itemChance !== undefined ? enemyDef.rewards.itemChance : cat.chance;
      const chance = Math.min(1, base * (bonus && bonus.chanceMult ? bonus.chanceMult : 1) * (G.balance ? G.balance.dropChance : 1));
      const weights = this.boostedWeights(cat.rarityWeights, bonus ? bonus.rarityBoost : 0);
      const items = [];
      for (let i = 0; i < cat.count; i++) {
        if (Math.random() >= chance) continue;
        items.push(this.generate({ rarity: this.rollRarity(weights), ilvl, classId }));
      }
      return items;
    }
  }

  G.ItemGenerator = ItemGenerator;
  G.itemMath = Object.freeze({ computeScore, sellValue, upgradedStats });
})();
