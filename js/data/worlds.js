// Arenen/Welten (reine Daten). Logik: js/systems/worlds.js, Darstellung: js/world/world.js, js/systems/weather.js
//
//   unlock        null = von Anfang an; { world, bestWave } = Boss der vorherigen Welt besiegt
//   difficulty    zusätzliche Faktoren auf Leben/Schaden der Gegner (seit 0.3 klein: Leben +6 % je Welt, Schaden 1)
//   waveOffset    Gegner rechnen so, als wäre die Welle um diesen Wert höher (Leben, Schaden, Bosse) – kein
//                 Absturz beim Weltwechsel: Welle 1 einer neuen Welt ≈ Welle 13 der vorherigen (Patch 0.3)
//   scoreFactor   Weltfaktor der Klassen-Meisterschaft (Wellenpunkte der Note)
//   tierOffset    Gegner werden so freigeschaltet, als wäre die Welle um diesen Wert höher
//   enemies       Monsterauswahl (vorhandene Gegner), boss = Endboss alle 10 Wellen, minibosses
//   rewards       multiplier (XP/Glüglü), itemLevelBonus, rarityBoost (bessere Drops), firstBoss (Erstsieg)
//   theme         Hintergrund, Boden, Dekoration, Wetter/Partikel, Farbschleier
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const worlds = [
    {
      id: 'forest', name: 'Verzauberter Wald', icon: '🌳',
      description: 'Ein uralter Wald voller Glühwürmchen. Hier beginnt jedes Abenteuer.',
      unlock: null,
      difficulty: { hp: 1, damage: 1 }, waveOffset: 0, scoreFactor: 1, tierOffset: 0,
      enemies: ['slime', 'goblin', 'goblinArcher', 'giantRat', 'bloodBat', 'poisonSpider', 'shadowWolf', 'zombie', 'harpy', 'orcBrute', 'minotaur', 'deathKnight'],
      boss: 'forestSpirit', minibosses: ['giantTroll', 'spiderQueen'],
      rewards: { multiplier: 1, itemLevelBonus: 0, rarityBoost: 0, firstBoss: { glueglue: 500, item: 'epic' } },
      theme: {
        background: '#07140a',
        ground: { base: '#2f5a2a', variant: '#376b31', border: '#16301a' },
        decorations: { kinds: ['tree', 'flower', 'bush'], density: 0.09 },
        weather: [{ kind: 'leaf', count: 22 }, { kind: 'firefly', count: 20 }],
        tint: 'rgba(30, 80, 30, 0.10)', vignette: 0.35,
      },
    },
    {
      id: 'volcano', name: 'Vulkanische Hölle', icon: '🌋',
      description: 'Lava, Asche und Dämonen. Die Hitze ist kaum auszuhalten.',
      unlock: { world: 'forest', bestWave: 10 },
      difficulty: { hp: 1.06, damage: 1 }, waveOffset: 12, scoreFactor: 1.35, tierOffset: 4,
      enemies: ['goblin', 'fireImp', 'skeletonWarrior', 'bloodBat', 'fireDemon', 'hellhound', 'orcBrute', 'minotaur', 'darkMage', 'deathKnight'],
      boss: 'demonDragon', minibosses: ['giantTroll', 'orcWarlord'],
      rewards: { multiplier: 1.3, itemLevelBonus: 3, rarityBoost: 0.15, firstBoss: { glueglue: 1500, item: 'legendary' } },
      theme: {
        background: '#160503',
        ground: { base: '#3a1d14', variant: '#46231a', border: '#ff5a1a' },
        decorations: { kinds: ['lava', 'rock', 'skull'], density: 0.08 },
        weather: [{ kind: 'ember', count: 42 }, { kind: 'ash', count: 26 }],
        tint: 'rgba(255, 70, 0, 0.09)', vignette: 0.5,
      },
    },
    {
      id: 'ice', name: 'Eisreich', icon: '❄️',
      description: 'Ewiger Schneesturm. Golems und Hexen lauern im Weiß.',
      unlock: { world: 'volcano', bestWave: 10 },
      difficulty: { hp: 1.12, damage: 1 }, waveOffset: 24, scoreFactor: 1.75, tierOffset: 8,
      enemies: ['goblinArcher', 'skeletonWarrior', 'skeletonArcher', 'zombie', 'shadowWolf', 'harpy', 'frostWitch', 'iceGolem', 'minotaur', 'deathKnight'],
      boss: 'frostGiant', minibosses: ['giantTroll'],
      rewards: { multiplier: 1.6, itemLevelBonus: 6, rarityBoost: 0.3, firstBoss: { glueglue: 3000, item: 'legendary' } },
      theme: {
        background: '#0a1420',
        ground: { base: '#bcd2e8', variant: '#aac4de', border: '#5f86b0' },
        decorations: { kinds: ['iceCrystal', 'snowPile', 'frozenRock'], density: 0.07 },
        weather: [{ kind: 'snow', count: 80 }],
        tint: 'rgba(140, 190, 255, 0.10)', vignette: 0.4,
      },
    },
    {
      id: 'shadow', name: 'Schattenreich', icon: '🌑',
      description: 'Ein Reich ohne Licht. Untote und Schatten herrschen hier.',
      unlock: { world: 'ice', bestWave: 10 },
      difficulty: { hp: 1.18, damage: 1 }, waveOffset: 36, scoreFactor: 2.3, tierOffset: 12,
      enemies: ['zombie', 'skeletonWarrior', 'skeletonArcher', 'bloodBat', 'shadowWolf', 'necromancer', 'vampire', 'darkMage', 'shadowAssassin', 'voidPriest'],
      boss: 'boneKing', minibosses: ['spiderQueen', 'orcWarlord'],
      rewards: { multiplier: 2, itemLevelBonus: 9, rarityBoost: 0.45, firstBoss: { glueglue: 5000, item: 'legendary' } },
      theme: {
        background: '#030207',
        ground: { base: '#1c1626', variant: '#231b31', border: '#6a32a8' },
        decorations: { kinds: ['skull', 'deadTree', 'wisp'], density: 0.07 },
        weather: [{ kind: 'fog', count: 9 }, { kind: 'mote', count: 30 }],
        tint: 'rgba(25, 0, 45, 0.30)', vignette: 0.75,
      },
    },
    {
      id: 'crystal', name: 'Kristallhöhlen', icon: '💎',
      description: 'Leuchtende Kristalle in endloser Tiefe – und ihr eifersüchtiger Wächter.',
      unlock: { world: 'shadow', bestWave: 10 },
      difficulty: { hp: 1.24, damage: 1 }, waveOffset: 48, scoreFactor: 3, tierOffset: 16,
      enemies: ['slime', 'giantRat', 'poisonSpider', 'harpy', 'frostWitch', 'darkMage', 'iceGolem', 'minotaur', 'voidPriest', 'deathKnight'],
      boss: 'crystalWarden', minibosses: ['spiderQueen', 'giantTroll'],
      rewards: { multiplier: 2.6, itemLevelBonus: 12, rarityBoost: 0.6, firstBoss: { glueglue: 8000, item: 'legendary' } },
      theme: {
        background: '#040b14',
        ground: { base: '#1d2a3d', variant: '#22344d', border: '#7fe3ff' },
        decorations: { kinds: ['crystal', 'crystalCluster', 'gem'], density: 0.09 },
        weather: [{ kind: 'sparkle', count: 50 }],
        tint: 'rgba(80, 200, 255, 0.07)', vignette: 0.55,
      },
    },
    {
      id: 'mimo', name: 'MIMO-Dimension', icon: '✦',
      description: 'Jenseits von Raum und Zeit. Alle Gegner, alle Gefahren – und die besten Schätze.',
      unlock: { world: 'crystal', bestWave: 10 },
      difficulty: { hp: 1.3, damage: 1 }, waveOffset: 60, scoreFactor: 4, tierOffset: 20,
      enemies: ['goblin', 'fireImp', 'hellhound', 'harpy', 'fireDemon', 'iceGolem', 'frostWitch', 'necromancer', 'vampire', 'minotaur', 'deathKnight', 'shadowAssassin', 'voidPriest'],
      boss: 'mimoGuardian', minibosses: ['giantTroll', 'spiderQueen', 'orcWarlord'],
      rewards: { multiplier: 3.5, itemLevelBonus: 16, rarityBoost: 1, firstBoss: { glueglue: 15000, item: 'mimo' } },
      theme: {
        background: '#05020d',
        ground: { base: '#140b2a', variant: '#1b1036', border: 'rainbow' },
        decorations: { kinds: ['star', 'rainbowCrystal', 'planet'], density: 0.07 },
        weather: [{ kind: 'cosmic', count: 65 }],
        tint: 'rgba(255, 100, 220, 0.06)', vignette: 0.55,
      },
    },
  ];

  const byId = {};
  for (const w of worlds) byId[w.id] = w;

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  G.worldData = deepFreeze({ worlds, byId, defaultWorld: 'forest' });
})();
