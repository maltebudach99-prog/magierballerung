// Crafting: Materialien, Material-Drops, Verbesserungskosten, Rezepte (reine Daten).
// Logik: js/systems/crafting.js
//
// Material-Seltenheit (tier) nutzt die Item-Seltenheiten: normal, epic, legendary, mimo.
// Rezepte:
//   type      'item' (neues Item herstellen) | 'material' (Materialien kombinieren)
//   discover  null = von Anfang an bekannt; { material } = beim ersten Fund des Materials;
//             { boss } = nach dem ersten Sieg über den Boss; { world } = beim Betreten der Welt
//   cost      { glueglue, materials: { id: anzahl } }
//   result    { material, count } | { rarity, itemType, uniqueId? }
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const materials = {
    iron: { name: 'Eisenerz', icon: '⛏️', tier: 'normal', text: 'Grundmaterial für fast alles. Fällt in jeder Welt.' },
    bone: { name: 'Monsterknochen', icon: '🦴', tier: 'normal', text: 'Robuste Knochen besiegter Monster.' },
    arcane: { name: 'Arkanstaub', icon: '🔮', tier: 'epic', text: 'Verdichtete Magie. Von Elite-Gegnern und Bossen.' },
    bossSoul: { name: 'Bossseele', icon: '👻', tier: 'legendary', text: 'Die Essenz eines besiegten Bosses.' },
    wood: { name: 'Waldholz', icon: '🪵', tier: 'normal', text: 'Aus dem Verzauberten Wald.' },
    firefly: { name: 'Glühwürmchenstaub', icon: '🌟', tier: 'epic', text: 'Leuchtender Staub aus dem Verzauberten Wald.' },
    obsidian: { name: 'Obsidian', icon: '🪨', tier: 'normal', text: 'Erstarrte Lava aus der Vulkanischen Hölle.' },
    demonHorn: { name: 'Dämonenhorn', icon: '🔥', tier: 'epic', text: 'Noch warm. Aus der Vulkanischen Hölle.' },
    frost: { name: 'Frostkristall', icon: '❄️', tier: 'normal', text: 'Schmilzt nie. Aus dem Eisreich.' },
    eternalIce: { name: 'Ewiges Eis', icon: '🧊', tier: 'epic', text: 'Kälter als alles andere. Aus dem Eisreich.' },
    shadowEssence: { name: 'Schattenessenz', icon: '🌑', tier: 'normal', text: 'Flüchtige Dunkelheit aus dem Schattenreich.' },
    soulShard: { name: 'Seelensplitter', icon: '💜', tier: 'epic', text: 'Ein Fragment einer verlorenen Seele.' },
    crystalShard: { name: 'Kristallsplitter', icon: '💎', tier: 'normal', text: 'Aus den Kristallhöhlen.' },
    prismHeart: { name: 'Prismenherz', icon: '🔷', tier: 'epic', text: 'Bricht Licht in alle Farben.' },
    stardust: { name: 'Sternenstaub', icon: '✨', tier: 'epic', text: 'Aus der MIMO-Dimension.' },
    cosmosFragment: { name: 'Kosmosfragment', icon: '🌌', tier: 'legendary', text: 'Ein Stück des Universums. Sehr selten.' },
    mimoCore: { name: 'MIMO-Kern', icon: '💠', tier: 'mimo', text: 'Extrem selten. Vom MIMO-Wächter – mit viel Glück auch von anderen Bossen.' },
    rainbowFeather: { name: 'Regenbogenfeder', icon: '🪶', tier: 'mimo', text: 'Extrem selten. Nur in der MIMO-Dimension.' },
  };

  const NON_BOSS = ['normal', 'fast', 'strong', 'ranged', 'magic'];

  // Standard-Tabelle einer Welt: häufiges und seltenes Material
  function worldTable(common, rare) {
    return [
      { material: common, chance: 0.12, categories: NON_BOSS },
      { material: common, chance: 1, categories: ['elite'], count: [2, 3] },
      { material: rare, chance: 0.03, categories: NON_BOSS },
      { material: rare, chance: 0.3, categories: ['elite'] },
      { material: rare, chance: 1, categories: ['miniboss'], count: [1, 2] },
      { material: rare, chance: 1, categories: ['boss'], count: [3, 4] },
    ];
  }

  const drops = {
    // In jeder Welt
    universal: [
      { material: 'iron', chance: 0.1, categories: NON_BOSS },
      { material: 'bone', chance: 0.08, categories: NON_BOSS },
      { material: 'arcane', chance: 0.35, categories: ['elite'], count: [1, 2] },
      { material: 'arcane', chance: 1, categories: ['miniboss'], count: [2, 4] },
      { material: 'arcane', chance: 1, categories: ['boss'], count: [3, 5] },
      { material: 'iron', chance: 1, categories: ['miniboss', 'boss'], count: [5, 10] },
      { material: 'bossSoul', chance: 1, categories: ['boss'], count: [1, 2] },
      { material: 'bossSoul', chance: 0.25, categories: ['miniboss'] },
      { material: 'mimoCore', chance: 0.03, categories: ['boss'] },
    ],
    byWorld: {
      forest: worldTable('wood', 'firefly'),
      volcano: worldTable('obsidian', 'demonHorn'),
      ice: worldTable('frost', 'eternalIce'),
      shadow: worldTable('shadowEssence', 'soulShard'),
      crystal: worldTable('crystalShard', 'prismHeart'),
      mimo: [
        { material: 'stardust', chance: 0.12, categories: NON_BOSS },
        { material: 'stardust', chance: 1, categories: ['elite'], count: [2, 3] },
        { material: 'cosmosFragment', chance: 0.02, categories: NON_BOSS },
        { material: 'cosmosFragment', chance: 0.3, categories: ['elite'] },
        { material: 'cosmosFragment', chance: 1, categories: ['miniboss', 'boss'], count: [1, 3] },
        { material: 'rainbowFeather', chance: 0.003, categories: NON_BOSS },
        { material: 'rainbowFeather', chance: 0.15, categories: ['miniboss'] },
        { material: 'rainbowFeather', chance: 0.5, categories: ['boss'] },
      ],
    },
    // Zusätzlich je Boss
    byBoss: {
      mimoGuardian: [{ material: 'mimoCore', chance: 1, count: [1, 1] }],
    },
  };

  // Verbessern: Stufe +1 … +10, jede Stufe +10 % auf alle Werte des Items
  const upgrade = {
    maxLevel: 10,
    statBonusPerLevel: 0.1,
    glueglueBase: { normal: 20, epic: 60, legendary: 150, mimo: 400 },
    glueglueGrowth: 1.7, // Kosten × 1,7 pro Stufe (Patch 0.1: vorher 1,55)
    // Materialkosten je Zielstufe (Formeln: n = Zielstufe)
    materialTiers: [
      { upTo: 3, materials: (n) => ({ iron: 2 * n }) },
      { upTo: 6, materials: (n) => ({ iron: 3 * n, bone: n }) },
      { upTo: 9, materials: (n) => ({ iron: 4 * n, bone: 2 * n, arcane: n - 6 }) },
      { upTo: 10, materials: () => ({ iron: 50, arcane: 5, bossSoul: 1 }) },
    ],
  };

  const recipes = [
    // ---------- Materialien kombinieren ----------
    { id: 'm_arcane', type: 'material', name: 'Arkanstaub verdichten', icon: '🔮', discover: null,
      cost: { glueglue: 50, materials: { iron: 10, bone: 5 } }, result: { material: 'arcane', count: 1 } },
    { id: 'm_firefly', type: 'material', name: 'Glühwürmchenstaub sammeln', icon: '🌟', discover: { material: 'wood' },
      cost: { glueglue: 40, materials: { wood: 6 } }, result: { material: 'firefly', count: 1 } },
    { id: 'm_demonHorn', type: 'material', name: 'Dämonenhorn schmieden', icon: '🔥', discover: { material: 'obsidian' },
      cost: { glueglue: 80, materials: { obsidian: 6 } }, result: { material: 'demonHorn', count: 1 } },
    { id: 'm_eternalIce', type: 'material', name: 'Ewiges Eis verdichten', icon: '🧊', discover: { material: 'frost' },
      cost: { glueglue: 120, materials: { frost: 6 } }, result: { material: 'eternalIce', count: 1 } },
    { id: 'm_soulShard', type: 'material', name: 'Seelensplitter binden', icon: '💜', discover: { material: 'shadowEssence' },
      cost: { glueglue: 160, materials: { shadowEssence: 6 } }, result: { material: 'soulShard', count: 1 } },
    { id: 'm_prismHeart', type: 'material', name: 'Prismenherz schleifen', icon: '🔷', discover: { material: 'crystalShard' },
      cost: { glueglue: 200, materials: { crystalShard: 6 } }, result: { material: 'prismHeart', count: 1 } },
    { id: 'm_bossSoul', type: 'material', name: 'Bossseele erschaffen', icon: '👻', discover: { material: 'prismHeart' },
      cost: { glueglue: 1500, materials: { prismHeart: 2, soulShard: 2, arcane: 10 } }, result: { material: 'bossSoul', count: 1 } },
    { id: 'm_cosmos', type: 'material', name: 'Kosmosfragment formen', icon: '🌌', discover: { material: 'stardust' },
      cost: { glueglue: 2000, materials: { stardust: 5, bossSoul: 1 } }, result: { material: 'cosmosFragment', count: 1 } },

    // ---------- Neue Items herstellen ----------
    { id: 'i_helm', type: 'item', name: 'Schmiedehelm', icon: '🪖', discover: null,
      cost: { glueglue: 50, materials: { iron: 8, bone: 4 } }, result: { rarity: 'normal', itemType: 'helmet' } },
    { id: 'i_ring', type: 'item', name: 'Eisenring', icon: '💍', discover: null,
      cost: { glueglue: 80, materials: { iron: 12 } }, result: { rarity: 'normal', itemType: 'ring' } },
    { id: 'i_forestBoots', type: 'item', name: 'Waldläuferstiefel', icon: '👢', discover: { material: 'firefly' },
      cost: { glueglue: 300, materials: { firefly: 4, wood: 10 } }, result: { rarity: 'epic', itemType: 'boots' } },
    { id: 'i_emberRing', type: 'item', name: 'Glutring', icon: '💍', discover: { material: 'demonHorn' },
      cost: { glueglue: 500, materials: { demonHorn: 3, obsidian: 8 } }, result: { rarity: 'epic', itemType: 'ring' } },
    { id: 'i_frostArmor', type: 'item', name: 'Frostpanzer', icon: '🛡️', discover: { material: 'eternalIce' },
      cost: { glueglue: 800, materials: { eternalIce: 3, frost: 10 } }, result: { rarity: 'epic', itemType: 'armor' } },
    { id: 'i_shadowAmulet', type: 'item', name: 'Schattenamulett', icon: '📿', discover: { material: 'soulShard' },
      cost: { glueglue: 2000, materials: { soulShard: 3, arcane: 3, shadowEssence: 10 } }, result: { rarity: 'legendary', itemType: 'amulet' } },
    { id: 'i_crystalWeapon', type: 'item', name: 'Kristallwaffe', icon: '⚔️', discover: { material: 'prismHeart' },
      cost: { glueglue: 3000, materials: { prismHeart: 3, arcane: 5, crystalShard: 10 } }, result: { rarity: 'legendary', itemType: 'weapon' } },
    { id: 'i_victorWeapon', type: 'item', name: 'Siegerwaffe', icon: '🗡️', discover: { material: 'bossSoul' },
      cost: { glueglue: 4000, materials: { bossSoul: 2, arcane: 10 } }, result: { rarity: 'legendary', itemType: 'weapon' } },
    // MIMO-Herstellung: braucht besondere, extrem seltene Materialien
    { id: 'i_mimoForge', type: 'item', name: 'Kosmische Schmiede', icon: '✦', discover: { material: 'mimoCore' },
      cost: { glueglue: 10000, materials: { mimoCore: 1, cosmosFragment: 3, rainbowFeather: 1, bossSoul: 3 } },
      result: { rarity: 'mimo' }, text: 'Schmiedet ein zufälliges MIMO-Unikat für deine Klasse.' },
    { id: 'i_mimoInfinity', type: 'item', name: 'Ring der Unendlichkeit schmieden', icon: '♾️', discover: { material: 'rainbowFeather' },
      cost: { glueglue: 15000, materials: { mimoCore: 1, rainbowFeather: 2, cosmosFragment: 5 } },
      result: { rarity: 'mimo', uniqueId: 'infinityRing' }, text: 'Schmiedet gezielt den „Ring der Unendlichkeit“.' },
  ];

  // Nach den Material-Daten einfrieren (Funktionen in materialTiers bleiben aufrufbar)
  for (const id of Object.keys(materials)) materials[id].id = id;
  const byRecipe = {};
  for (const r of recipes) byRecipe[r.id] = r;

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  G.craftingData = deepFreeze({ materials, drops, upgrade, recipes, byRecipe, materialOrder: Object.keys(materials) });
})();
