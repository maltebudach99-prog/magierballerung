// Crafting: Materialbeutel, Material-Drops (je Welt/Boss), Items verbessern (+1 … +10),
// Materialien kombinieren, Items herstellen (auch MIMO), entdeckbare Rezepte. Wird gespeichert.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function randInt(a, b) {
    return a + Math.floor(Math.random() * (b - a + 1));
  }

  class CraftingSystem {
    // levelSource(): Gegenstandsstufe für hergestellte Items
    constructor({ data, itemData, generator, inventory, progression, player, levelSource }) {
      this.data = data;
      this.itemData = itemData;
      this.generator = generator;
      this.inventory = inventory;
      this.progression = progression;
      this.player = player;
      this.levelSource = levelSource || (() => 1);
      this.onDiscover = null;   // (rezept) => void
      this.onCrafted = null;    // (rezept, ergebnis) => void
      this.onUpgraded = null;   // (item) => void
      this.onMaterial = null;   // (materialId, anzahl) => void
      this.materialMultProvider = null; // () => Faktor auf Material-Dropchancen
      this.extraMaterialsProvider = null; // () => [{ id, count }] – seltene Materialien am Boden (werden mitgespeichert)
      this.reset();
    }

    reset() {
      this.materials = {};
      this.discovered = {};
      for (const r of this.data.recipes) if (!r.discover) this.discovered[r.id] = true;
    }

    count(id) {
      return this.materials[id] || 0;
    }

    // ---------- Materialien ----------

    addMaterial(id, n) {
      if (!this.data.materials[id] || n <= 0) return;
      this.materials[id] = this.count(id) + n;
      if (this.onMaterial) this.onMaterial(id, n);
      for (const r of this.data.recipes) {
        if (r.discover && r.discover.material === id) this.discover(r.id);
      }
    }

    // Drops eines besiegten Gegners → [{ id, count }]
    rollMaterialDrops(enemyDef, worldId) {
      const d = this.data.drops;
      const mult = this.materialMultProvider ? this.materialMultProvider() : 1;
      const tables = [d.universal, d.byWorld[worldId] || [], d.byBoss[enemyDef.id] || []];
      const out = [];
      for (const table of tables) {
        for (const e of table) {
          if (e.categories && !e.categories.includes(enemyDef.category)) continue;
          if (Math.random() >= Math.min(1, e.chance * mult)) continue;
          const n = e.count ? randInt(e.count[0], e.count[1]) : 1;
          const existing = out.find((x) => x.id === e.material);
          if (existing) existing.count += n;
          else out.push({ id: e.material, count: n });
        }
      }
      return out;
    }

    // costs: { glueglue, materials: { id: n } }
    missing(costs) {
      const lacks = [];
      if ((costs.glueglue || 0) > this.progression.glueglue) lacks.push(G.t('common.currency'));
      for (const id of Object.keys(costs.materials || {})) {
        if (this.count(id) < costs.materials[id]) lacks.push(this.data.materials[id].name);
      }
      return lacks;
    }

    _pay(costs) {
      this.progression.glueglue -= costs.glueglue || 0;
      for (const id of Object.keys(costs.materials || {})) this.materials[id] -= costs.materials[id];
    }

    // ---------- Verbessern ----------

    upgradeCost(item) {
      const u = this.data.upgrade;
      const next = (item.upgrade || 0) + 1;
      if (next > u.maxLevel) return null;
      const tier = u.materialTiers.find((t) => next <= t.upTo);
      const materials = {};
      const raw = tier.materials(next);
      for (const id of Object.keys(raw)) if (raw[id] > 0) materials[id] = raw[id];
      const glueglue = Math.round(u.glueglueBase[item.rarity] * Math.pow(u.glueglueGrowth, next - 1));
      return { level: next, glueglue, materials };
    }

    upgradeError(item) {
      const cost = this.upgradeCost(item);
      if (!cost) return G.t('error.upgradeMaxed');
      const lacks = this.missing(cost);
      return lacks.length ? `Es fehlt: ${lacks.join(', ')}` : null;
    }

    upgrade(item) {
      if (this.upgradeError(item)) return false;
      const cost = this.upgradeCost(item);
      this._pay(cost);
      this.inventory.setUpgrade(item, cost.level);
      if (this.onUpgraded) this.onUpgraded(item);
      return true;
    }

    // ---------- Rezepte ----------

    isDiscovered(id) {
      return !!this.discovered[id];
    }

    discover(id) {
      if (this.discovered[id] || !this.data.byRecipe[id]) return false;
      this.discovered[id] = true;
      if (this.onDiscover) this.onDiscover(this.data.byRecipe[id]);
      return true;
    }

    // Entdeckungen durch Bosse/Welten (Materialien werden in addMaterial geprüft)
    checkDiscoveries(ctx) {
      for (const r of this.data.recipes) {
        if (this.discovered[r.id] || !r.discover) continue;
        if (r.discover.boss && ctx.bossKills && ctx.bossKills[r.discover.boss]) this.discover(r.id);
        if (r.discover.world && ctx.worldId === r.discover.world) this.discover(r.id);
        if (r.discover.material && this.count(r.discover.material) > 0) this.discover(r.id);
      }
    }

    craftError(recipe) {
      if (!this.isDiscovered(recipe.id)) return G.t('error.recipeUnknown');
      if (recipe.type === 'item' && !this.player.classId) return G.t('error.chooseClass');
      const lacks = this.missing(recipe.cost);
      return lacks.length ? `Es fehlt: ${lacks.join(', ')}` : null;
    }

    // Gibt { item } oder { material, count } zurück, sonst null
    craft(recipeId) {
      const recipe = this.data.byRecipe[recipeId];
      if (!recipe || this.craftError(recipe)) return null;
      this._pay(recipe.cost);
      let result;
      if (recipe.type === 'material') {
        this.materials[recipe.result.material] = this.count(recipe.result.material) + recipe.result.count;
        result = { material: recipe.result.material, count: recipe.result.count };
      } else {
        const r = recipe.result;
        const item = this.generator.generate({
          rarity: r.rarity,
          ilvl: Math.max(1, Math.floor(this.levelSource())),
          classId: this.player.classId,
          type: r.itemType,
          uniqueId: r.uniqueId,
        });
        // Hergestellte Items gehen nie verloren (auch bei vollem Inventar)
        this.inventory.add(item, true);
        result = { item };
      }
      if (this.onCrafted) this.onCrafted(recipe, result);
      return result;
    }

    // ---------- Prestige ----------

    // Normale und epische Materialien entfernen, legendäre und MIMO-Materialien behalten
    resetForPrestige() {
      for (const id of Object.keys(this.materials)) {
        const tier = this.data.materials[id].tier;
        if (tier === 'normal' || tier === 'epic') delete this.materials[id];
      }
    }

    // ---------- Speichern ----------

    serialize() {
      const materials = Object.assign({}, this.materials);
      // Legendäre/MIMO-Materialien, die noch am Boden liegen, gehen nie verloren
      if (this.extraMaterialsProvider) {
        for (const m of this.extraMaterialsProvider()) materials[m.id] = (materials[m.id] || 0) + m.count;
      }
      return { materials, discovered: Object.keys(this.discovered) };
    }

    deserialize(d) {
      this.reset();
      if (d.materials && typeof d.materials === 'object') {
        for (const id of Object.keys(d.materials)) {
          const n = d.materials[id];
          if (this.data.materials[id] && Number.isInteger(n) && n > 0) this.materials[id] = n;
        }
      }
      if (Array.isArray(d.discovered)) for (const id of d.discovered) if (this.data.byRecipe[id]) this.discovered[id] = true;
    }
  }

  G.CraftingSystem = CraftingSystem;
})();
