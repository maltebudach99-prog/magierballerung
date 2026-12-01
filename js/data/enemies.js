// Gegnertypen (reine Daten). Logik: js/systems/enemyAI.js, js/systems/enemySystem.js
// Aussehen: js/entities/enemyVisuals.js
//
// Felder:
//   category   normal | fast | strong | ranged | magic | elite | miniboss | boss
//   hp, damage, speed (Pixel/s), radius        Grundwerte (Welle 1), steigen pro Welle (js/data/waves.js)
//   behavior   chase | zigzag | kite | boss    Bewegungsart
//   movement   { preferredRange, minRange, maxRange }  für kite/boss
//   attack     Hauptangriff, abilities: Sonderfähigkeiten (beide gleiche Aktionsformate, s. u.)
//   patterns   nur Bosse: Angriffsmuster, werden der Reihe nach ausgeführt
//   spawn      { minWave, threat, weight }; null = erscheint nur durch Beschwörung/Teilung
//   rewards    { xp, glueglue: [min, max], glueglueChance, healChance, manaChance }
//
// Aktionen (type): melee, shoot, explode, charge, blink, summon, nova, slam, spiral, barrage
//   Alle haben windup (Vorwarnzeit, in der der Angriff sichtbar angekündigt wird) und cooldown.
//   effect: { poison: { dps, duration } } oder { slow: { factor, duration } }
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // Geschoss-Vorlagen
  const P = {
    arrow: { kind: 'arrow', speed: 330, radius: 4, color: '#d8c39a' },
    bone: { kind: 'bone', speed: 340, radius: 5, color: '#efe8d2' },
    poison: { kind: 'orb', speed: 260, radius: 7, color: '#7ddc3a' },
    feather: { kind: 'feather', speed: 360, radius: 4, color: '#e0c08a' },
    fireball: { kind: 'orb', speed: 260, radius: 11, color: '#ff7a1a' },
    fireSmall: { kind: 'orb', speed: 220, radius: 7, color: '#ff9a3a' },
    shadow: { kind: 'orb', speed: 300, radius: 7, color: '#9b59ff' },
    necro: { kind: 'orb', speed: 280, radius: 7, color: '#6dff9a' },
    ice: { kind: 'shard', speed: 380, radius: 5, color: '#9fe0ff' },
    crystal: { kind: 'shard', speed: 300, radius: 6, color: '#c79bff' },
    voidOrb: { kind: 'orb', speed: 240, radius: 8, color: '#c06bff' },
  };

  const POISON_LIGHT = { poison: { dps: 2, duration: 3 } };
  const POISON = { poison: { dps: 3, duration: 3 } };
  const SLOW = { slow: { factor: 0.55, duration: 1.6 } };

  // Patch 0.3.2: Standardgegner +35 % Tempo (gedeckelt auf 90 % der langsamsten Klasse, schnelle Typen unverÃ¤ndert),
  // Nahkampf-Reichweite der Standardgegner +50 % (Ausholzeiten unverÃ¤ndert)
  const enemies = {
    // ================= NORMAL =================
    slime: {
      name: 'Schleim', category: 'normal',
      hp: 22, damage: 6, speed: 115, radius: 14, behavior: 'chase',
      attack: { type: 'melee', range: 9, windup: 0.35, cooldown: 1.1 },
      onDeath: { split: { minion: 'smallSlime', count: 2 } },
      spawn: { minWave: 1, threat: 1, weight: 10 },
      rewards: { xp: 4, glueglue: [1, 2], glueglueChance: 0.6, healChance: 0.03, manaChance: 0.03 },
      visual: { shape: 'blob', body: '#5fcf5f', accent: '#2f8f3a', eyes: '#123012' },
    },
    smallSlime: {
      name: 'Kleiner Schleim', category: 'normal',
      hp: 8, damage: 3, speed: 115, radius: 9, behavior: 'chase',
      attack: { type: 'melee', range: 4, windup: 0.3, cooldown: 1.0 },
      spawn: null,
      rewards: { xp: 1, glueglue: [1, 1], glueglueChance: 0.3, healChance: 0, manaChance: 0 },
      visual: { shape: 'blob', body: '#9be89b', accent: '#4fae4f', eyes: '#123012' },
    },
    goblin: {
      name: 'Goblin', category: 'normal',
      hp: 28, damage: 8, speed: 162, radius: 13, behavior: 'chase',
      attack: { type: 'melee', range: 15, windup: 0.3, cooldown: 1.0 },
      spawn: { minWave: 1, threat: 1.5, weight: 9 },
      rewards: { xp: 6, glueglue: [1, 3], glueglueChance: 0.7, healChance: 0.04, manaChance: 0.04 },
      visual: { shape: 'humanoid', body: '#6b4f2a', skin: '#7bb661', eyes: '#ffdd33', weapon: 'dagger', headgear: 'ears' },
    },
    skeletonWarrior: {
      name: 'Skelettkrieger', category: 'normal',
      hp: 40, damage: 10, speed: 135, radius: 14, behavior: 'chase',
      attack: { type: 'melee', range: 21, windup: 0.4, cooldown: 1.2 },
      spawn: { minWave: 2, threat: 2, weight: 8 },
      rewards: { xp: 8, glueglue: [1, 3], glueglueChance: 0.7, healChance: 0.04, manaChance: 0.04 },
      visual: { shape: 'humanoid', body: '#cfc8b0', skin: '#efe8d2', eyes: '#ff4040', weapon: 'sword', headgear: 'helmet' },
    },
    zombie: {
      name: 'Zombie', category: 'normal',
      hp: 60, damage: 12, speed: 95, radius: 15, behavior: 'chase',
      attack: { type: 'melee', range: 15, windup: 0.5, cooldown: 1.4, effect: POISON_LIGHT },
      spawn: { minWave: 3, threat: 2, weight: 6 },
      rewards: { xp: 9, glueglue: [1, 4], glueglueChance: 0.7, healChance: 0.05, manaChance: 0.04 },
      visual: { shape: 'humanoid', body: '#4f5d43', skin: '#7f9b6c', eyes: '#e8ff7a', weapon: 'claws', headgear: 'none' },
    },

    // ================= SCHNELL =================
    giantRat: {
      name: 'Pestratte', category: 'fast',
      hp: 14, damage: 5, speed: 215, radius: 10, behavior: 'chase',
      attack: { type: 'melee', range: 6, windup: 0.2, cooldown: 0.8, effect: POISON_LIGHT },
      spawn: { minWave: 2, threat: 1, weight: 7 },
      rewards: { xp: 4, glueglue: [1, 2], glueglueChance: 0.5, healChance: 0.02, manaChance: 0.02 },
      visual: { shape: 'quadruped', body: '#7a6a5a', accent: '#c9a3a3', eyes: '#ff3030', tail: true },
    },
    shadowWolf: {
      name: 'Schattenwolf', category: 'fast',
      hp: 34, damage: 9, speed: 190, radius: 14, behavior: 'chase',
      attack: { type: 'melee', range: 10, windup: 0.25, cooldown: 0.9 },
      abilities: [{ type: 'charge', windup: 0.6, cooldown: 4, speed: 520, duration: 0.45, minRange: 120, maxRange: 360 }],
      spawn: { minWave: 3, threat: 2.5, weight: 6 },
      rewards: { xp: 9, glueglue: [2, 4], glueglueChance: 0.7, healChance: 0.04, manaChance: 0.04 },
      visual: { shape: 'quadruped', body: '#3b3550', accent: '#6a5f8f', eyes: '#c58bff', tail: true, ears: true },
    },
    bloodBat: {
      name: 'Blutfledermaus', category: 'fast',
      hp: 16, damage: 6, speed: 235, radius: 11, behavior: 'zigzag',
      attack: { type: 'melee', range: 6, windup: 0.2, cooldown: 0.9, lifesteal: 1 },
      spawn: { minWave: 4, threat: 1.2, weight: 6 },
      rewards: { xp: 5, glueglue: [1, 2], glueglueChance: 0.5, healChance: 0.03, manaChance: 0.03 },
      visual: { shape: 'winged', body: '#5a1520', accent: '#a3283a', eyes: '#ffcc00' },
    },
    fireImp: {
      name: 'Feuerwichtel', category: 'fast',
      hp: 18, damage: 22, speed: 205, radius: 11, behavior: 'chase',
      attack: { type: 'explode', triggerRange: 45, windup: 0.75, radius: 70 },
      spawn: { minWave: 6, threat: 2, weight: 5 },
      rewards: { xp: 7, glueglue: [1, 3], glueglueChance: 0.6, healChance: 0.03, manaChance: 0.03 },
      visual: { shape: 'demon', body: '#ff6a2b', accent: '#ffd23f', eyes: '#fff3a0', small: true },
    },
    hellhound: {
      name: 'Höllenhund', category: 'fast',
      hp: 75, damage: 14, speed: 210, radius: 16, behavior: 'chase',
      attack: { type: 'melee', range: 10, windup: 0.25, cooldown: 0.9 },
      abilities: [{ type: 'charge', windup: 0.5, cooldown: 3.5, speed: 560, duration: 0.5, minRange: 120, maxRange: 380 }],
      spawn: { minWave: 14, threat: 4, weight: 4 },
      rewards: { xp: 16, glueglue: [3, 6], glueglueChance: 0.8, healChance: 0.06, manaChance: 0.05 },
      visual: { shape: 'quadruped', body: '#3a140e', accent: '#ff7a1a', eyes: '#ffe14a', tail: true, ears: true, flames: true },
    },

    // ================= STARK =================
    orcBrute: {
      name: 'Ork-Schläger', category: 'strong',
      hp: 130, damage: 20, speed: 128, radius: 19, behavior: 'chase',
      attack: { type: 'melee', range: 24, windup: 0.6, cooldown: 1.6, aoe: 45 },
      spawn: { minWave: 7, threat: 4, weight: 5 },
      rewards: { xp: 18, glueglue: [3, 6], glueglueChance: 0.8, healChance: 0.08, manaChance: 0.06 },
      visual: { shape: 'humanoid', body: '#5a3d22', skin: '#5d8a3a', eyes: '#ff4a2a', weapon: 'axe', headgear: 'tusks' },
    },
    iceGolem: {
      name: 'Eisgolem', category: 'strong',
      hp: 240, damage: 24, speed: 88, radius: 24, behavior: 'chase',
      attack: { type: 'melee', range: 27, windup: 0.8, cooldown: 2.0, aoe: 70, effect: SLOW },
      spawn: { minWave: 10, threat: 6, weight: 3 },
      rewards: { xp: 30, glueglue: [4, 8], glueglueChance: 0.9, healChance: 0.1, manaChance: 0.08 },
      visual: { shape: 'golem', body: '#9fd8ff', accent: '#e8f8ff', eyes: '#2a6fff' },
    },
    minotaur: {
      name: 'Minotaurus', category: 'strong',
      hp: 180, damage: 22, speed: 149, radius: 20, behavior: 'chase',
      attack: { type: 'melee', range: 21, windup: 0.5, cooldown: 1.4 },
      abilities: [{ type: 'charge', windup: 0.8, cooldown: 5, speed: 620, duration: 0.6, minRange: 140, maxRange: 420, damageMult: 1.3 }],
      spawn: { minWave: 16, threat: 6, weight: 3 },
      rewards: { xp: 28, glueglue: [4, 8], glueglueChance: 0.9, healChance: 0.1, manaChance: 0.08 },
      visual: { shape: 'humanoid', body: '#5c3a22', skin: '#7a4a2a', eyes: '#ff2a2a', weapon: 'axe', headgear: 'horns' },
    },

    // ================= FERNKAMPF =================
    goblinArcher: {
      name: 'Goblinbogenschütze', category: 'ranged',
      hp: 22, damage: 7, speed: 149, radius: 13, behavior: 'kite',
      movement: { preferredRange: 260, minRange: 180, maxRange: 340 },
      attack: { type: 'shoot', range: 420, windup: 0.35, cooldown: 1.6, projectile: P.arrow },
      spawn: { minWave: 2, threat: 2, weight: 6 },
      rewards: { xp: 7, glueglue: [1, 3], glueglueChance: 0.7, healChance: 0.04, manaChance: 0.04 },
      visual: { shape: 'humanoid', body: '#3f5a2a', skin: '#7bb661', eyes: '#ffdd33', weapon: 'bow', headgear: 'ears' },
    },
    skeletonArcher: {
      name: 'Skelettschütze', category: 'ranged',
      hp: 30, damage: 9, speed: 128, radius: 14, behavior: 'kite',
      movement: { preferredRange: 300, minRange: 200, maxRange: 380 },
      attack: { type: 'shoot', range: 450, windup: 0.45, cooldown: 1.8, projectile: P.bone },
      spawn: { minWave: 5, threat: 2.5, weight: 5 },
      rewards: { xp: 9, glueglue: [1, 3], glueglueChance: 0.7, healChance: 0.04, manaChance: 0.04 },
      visual: { shape: 'humanoid', body: '#b8b09a', skin: '#efe8d2', eyes: '#40c0ff', weapon: 'bow', headgear: 'helmet' },
    },
    poisonSpider: {
      name: 'Giftspinne', category: 'ranged',
      hp: 32, damage: 6, speed: 171, radius: 14, behavior: 'kite',
      movement: { preferredRange: 210, minRange: 140, maxRange: 280 },
      attack: { type: 'shoot', range: 360, windup: 0.4, cooldown: 2.0, projectile: P.poison, effect: POISON },
      spawn: { minWave: 4, threat: 2.5, weight: 5 },
      rewards: { xp: 9, glueglue: [1, 3], glueglueChance: 0.7, healChance: 0.04, manaChance: 0.04 },
      visual: { shape: 'spider', body: '#2e2a2a', accent: '#7ddc3a', eyes: '#ff3030' },
    },
    harpy: {
      name: 'Harpyie', category: 'ranged',
      hp: 36, damage: 7, speed: 175, radius: 14, behavior: 'kite',
      movement: { preferredRange: 280, minRange: 200, maxRange: 360 },
      attack: { type: 'shoot', range: 440, windup: 0.4, cooldown: 2.2, count: 3, spread: 24, projectile: P.feather },
      spawn: { minWave: 9, threat: 3, weight: 4 },
      rewards: { xp: 11, glueglue: [2, 4], glueglueChance: 0.7, healChance: 0.05, manaChance: 0.05 },
      visual: { shape: 'winged', body: '#8a6440', accent: '#e0c08a', eyes: '#ffe14a', skin: '#e6c29a' },
    },

    // ================= MAGISCH =================
    fireDemon: {
      name: 'Feuerdämon', category: 'magic',
      hp: 80, damage: 16, speed: 135, radius: 18, behavior: 'kite',
      movement: { preferredRange: 300, minRange: 220, maxRange: 380 },
      attack: { type: 'shoot', range: 480, windup: 0.6, cooldown: 2.4, projectile: P.fireball },
      abilities: [{ type: 'nova', windup: 0.9, cooldown: 7, count: 10, projectile: P.fireSmall, damageMult: 0.6, range: 420 }],
      spawn: { minWave: 8, threat: 5, weight: 3 },
      rewards: { xp: 20, glueglue: [3, 6], glueglueChance: 0.85, healChance: 0.06, manaChance: 0.08 },
      visual: { shape: 'demon', body: '#c22f1c', accent: '#ff9a3a', eyes: '#ffe14a' },
    },
    darkMage: {
      name: 'Dunkler Magier', category: 'magic',
      hp: 60, damage: 12, speed: 142, radius: 14, behavior: 'kite',
      movement: { preferredRange: 320, minRange: 230, maxRange: 400 },
      attack: { type: 'shoot', range: 500, windup: 0.5, cooldown: 2.0, count: 3, spread: 18, projectile: P.shadow },
      abilities: [{ type: 'blink', mode: 'away', windup: 0.35, cooldown: 6, maxDist: 160, distance: 240 }],
      spawn: { minWave: 7, threat: 4, weight: 4 },
      rewards: { xp: 15, glueglue: [2, 5], glueglueChance: 0.8, healChance: 0.05, manaChance: 0.08 },
      visual: { shape: 'humanoid', body: '#2b1f3d', skin: '#d8c8e8', eyes: '#c58bff', weapon: 'staff', headgear: 'hood', accent: '#9b59ff' },
    },
    necromancer: {
      name: 'Nekromant', category: 'magic',
      hp: 85, damage: 10, speed: 122, radius: 15, behavior: 'kite',
      movement: { preferredRange: 340, minRange: 250, maxRange: 420 },
      attack: { type: 'shoot', range: 480, windup: 0.5, cooldown: 2.6, projectile: P.necro },
      abilities: [{ type: 'summon', windup: 1.0, cooldown: 7, minion: 'skeletonWarrior', count: 2, maxMinions: 4 }],
      spawn: { minWave: 11, threat: 6, weight: 3 },
      rewards: { xp: 24, glueglue: [3, 7], glueglueChance: 0.85, healChance: 0.06, manaChance: 0.08 },
      visual: { shape: 'humanoid', body: '#1d2a24', skin: '#cfd8cf', eyes: '#6dff9a', weapon: 'staff', headgear: 'hood', accent: '#6dff9a' },
    },
    frostWitch: {
      name: 'Frosthexe', category: 'magic',
      hp: 55, damage: 10, speed: 149, radius: 14, behavior: 'kite',
      movement: { preferredRange: 300, minRange: 210, maxRange: 380 },
      attack: { type: 'shoot', range: 460, windup: 0.45, cooldown: 1.8, projectile: P.ice, effect: SLOW },
      spawn: { minWave: 9, threat: 4, weight: 4 },
      rewards: { xp: 14, glueglue: [2, 5], glueglueChance: 0.8, healChance: 0.05, manaChance: 0.08 },
      visual: { shape: 'humanoid', body: '#3a5a8a', skin: '#dfefff', eyes: '#6fc3ff', weapon: 'staff', headgear: 'witch', accent: '#9fe0ff' },
    },
    vampire: {
      name: 'Vampir', category: 'magic',
      hp: 95, damage: 14, speed: 171, radius: 15, behavior: 'chase',
      attack: { type: 'melee', range: 18, windup: 0.35, cooldown: 1.0, lifesteal: 1.5 },
      abilities: [{ type: 'blink', mode: 'toward', windup: 0.5, cooldown: 5, minDist: 220, distance: 70 }],
      spawn: { minWave: 12, threat: 5, weight: 3 },
      rewards: { xp: 20, glueglue: [3, 6], glueglueChance: 0.85, healChance: 0.06, manaChance: 0.06 },
      visual: { shape: 'humanoid', body: '#1a0a10', skin: '#e8dcdc', eyes: '#ff1a3a', weapon: 'claws', headgear: 'cape', accent: '#c0162b' },
    },

    // ================= ELITE =================
    deathKnight: {
      name: 'Todesritter', category: 'elite',
      hp: 420, damage: 26, speed: 162, radius: 20, behavior: 'chase',
      attack: { type: 'melee', range: 27, windup: 0.5, cooldown: 1.3, aoe: 50 },
      abilities: [
        { type: 'charge', windup: 0.7, cooldown: 4.5, speed: 600, duration: 0.5, minRange: 140, maxRange: 420 },
        { type: 'nova', windup: 1.0, cooldown: 8, count: 12, projectile: P.shadow, damageMult: 0.6, range: 400 },
      ],
      spawn: { minWave: 13, threat: 14, weight: 2 },
      rewards: { xp: 70, glueglue: [12, 20], glueglueChance: 1, healChance: 0.3, manaChance: 0.3 },
      visual: { shape: 'humanoid', body: '#2f3540', skin: '#4a5260', eyes: '#5fd0ff', weapon: 'sword', headgear: 'helmet', aura: '#5fd0ff' },
    },
    shadowAssassin: {
      name: 'Schattenassassine', category: 'elite',
      hp: 260, damage: 30, speed: 200, radius: 15, behavior: 'chase',
      attack: { type: 'melee', range: 15, windup: 0.35, cooldown: 0.9 },
      abilities: [{ type: 'blink', mode: 'behind', windup: 0.45, cooldown: 4, minDist: 180, distance: 60 }],
      spawn: { minWave: 15, threat: 12, weight: 2 },
      rewards: { xp: 60, glueglue: [10, 18], glueglueChance: 1, healChance: 0.3, manaChance: 0.3 },
      visual: { shape: 'humanoid', body: '#141018', skin: '#2a2030', eyes: '#ff3b6b', weapon: 'dagger', headgear: 'hood', aura: '#ff3b6b' },
    },
    voidPriest: {
      name: 'Leerenpriester', category: 'elite',
      hp: 320, damage: 16, speed: 135, radius: 17, behavior: 'kite',
      movement: { preferredRange: 320, minRange: 240, maxRange: 400 },
      attack: { type: 'shoot', range: 480, windup: 0.5, cooldown: 2.2, count: 5, spread: 40, projectile: P.voidOrb },
      abilities: [
        { type: 'nova', windup: 0.8, cooldown: 4.5, count: 14, projectile: P.voidOrb, damageMult: 0.6, range: 450 },
        { type: 'summon', windup: 0.9, cooldown: 8, minion: 'bloodBat', count: 3, maxMinions: 6 },
      ],
      spawn: { minWave: 18, threat: 13, weight: 2 },
      rewards: { xp: 65, glueglue: [12, 20], glueglueChance: 1, healChance: 0.3, manaChance: 0.4 },
      visual: { shape: 'humanoid', body: '#1a1030', skin: '#bfaee0', eyes: '#c06bff', weapon: 'staff', headgear: 'hood', accent: '#c06bff', aura: '#c06bff' },
    },

    // ================= MINI-BOSSE (Welle 5, 15, 25, …) =================
    giantTroll: {
      name: 'Riesentroll', category: 'miniboss',
      hp: 900, damage: 30, speed: 95, radius: 32, behavior: 'chase', regen: 6,
      attack: { type: 'melee', range: 22, windup: 0.7, cooldown: 1.6, aoe: 70 },
      abilities: [{ type: 'slam', windup: 0.4, cooldown: 5, count: 1, radius: 90, delay: 0.9, spread: 0, range: 420, damageMult: 1.2 }],
      spawn: { minWave: 5 },
      rewards: { xp: 150, glueglue: [40, 60], glueglueChance: 1, healChance: 1, manaChance: 1 },
      visual: { shape: 'humanoid', body: '#4f6b4f', skin: '#6b8f71', eyes: '#ffb020', weapon: 'club', headgear: 'tusks' },
    },
    spiderQueen: {
      name: 'Spinnenkönigin', category: 'miniboss',
      hp: 800, damage: 14, speed: 130, radius: 30, behavior: 'kite',
      movement: { preferredRange: 280, minRange: 200, maxRange: 360 },
      attack: { type: 'shoot', range: 460, windup: 0.5, cooldown: 2.5, count: 5, spread: 40, projectile: P.poison, effect: POISON },
      abilities: [
        { type: 'summon', windup: 0.8, cooldown: 8, minion: 'poisonSpider', count: 2, maxMinions: 4 },
        { type: 'nova', windup: 0.9, cooldown: 9, count: 12, projectile: P.poison, effect: POISON_LIGHT, damageMult: 0.6, range: 420 },
      ],
      spawn: { minWave: 15 },
      rewards: { xp: 180, glueglue: [45, 70], glueglueChance: 1, healChance: 1, manaChance: 1 },
      visual: { shape: 'spider', body: '#3a1f3a', accent: '#b6ff3a', eyes: '#ff3030', crown: true },
    },
    orcWarlord: {
      name: 'Ork-Kriegsherr', category: 'miniboss',
      hp: 1100, damage: 28, speed: 115, radius: 28, behavior: 'chase',
      attack: { type: 'melee', range: 20, windup: 0.6, cooldown: 1.5, aoe: 60 },
      abilities: [
        { type: 'charge', windup: 0.8, cooldown: 5, speed: 650, duration: 0.6, minRange: 150, maxRange: 450, damageMult: 1.2 },
        { type: 'summon', windup: 0.8, cooldown: 9, minion: 'goblin', count: 4, maxMinions: 6 },
      ],
      spawn: { minWave: 25 },
      rewards: { xp: 220, glueglue: [55, 80], glueglueChance: 1, healChance: 1, manaChance: 1 },
      visual: { shape: 'humanoid', body: '#3a2a1a', skin: '#4d7a2a', eyes: '#ff2a2a', weapon: 'axe', headgear: 'horns', aura: '#ff7a1a' },
    },

    // ================= ENDBOSSE (alle 10 Wellen, Reihenfolge in js/data/waves.js) =================
    boneKing: {
      name: 'Knochenkönig Morvath', category: 'boss',
      hp: 1500, damage: 20, speed: 85, radius: 36, behavior: 'boss',
      movement: { preferredRange: 260, minRange: 180, maxRange: 380 },
      patternPause: 1.2,
      patterns: [
        { type: 'summon', windup: 1.0, minion: 'skeletonWarrior', count: 3, maxMinions: 6 },
        { type: 'nova', windup: 0.9, count: 16, projectile: P.bone, damageMult: 0.7 },
        { type: 'shoot', windup: 0.6, count: 5, spread: 50, projectile: P.bone, range: 9999 },
        { type: 'slam', windup: 0.3, count: 3, radius: 80, delay: 1.0, spread: 140, damageMult: 1.2 },
      ],
      enrage: {
        threshold: 0.5, cooldownMultiplier: 0.7, speedMultiplier: 1.2,
        extraPatterns: [{ type: 'spiral', windup: 0.6, duration: 3, interval: 0.1, arms: 3, turnSpeed: 2.2, projectile: P.bone, damageMult: 0.5 }],
      },
      spawn: null,
      rewards: { xp: 400, glueglue: [220, 280], glueglueChance: 1, healChance: 1, manaChance: 1 },
      bossReward: { trophy: true, coinShower: 12 },
      visual: { shape: 'humanoid', body: '#3a3550', skin: '#efe8d2', eyes: '#40c0ff', weapon: 'staff', headgear: 'crown', accent: '#40c0ff', aura: '#40c0ff', orbiters: 3 },
    },
    crystalWarden: {
      name: 'Kristallwächter', category: 'boss',
      hp: 2000, damage: 24, speed: 100, radius: 38, behavior: 'boss',
      movement: { preferredRange: 200, minRange: 120, maxRange: 320 },
      patternPause: 1.1,
      patterns: [
        { type: 'spiral', windup: 0.7, duration: 3, interval: 0.09, arms: 4, turnSpeed: 1.8, projectile: P.crystal, damageMult: 0.5 },
        { type: 'charge', windup: 0.9, speed: 640, duration: 0.7, damageMult: 1.3 },
        { type: 'nova', windup: 0.8, count: 20, projectile: P.ice, effect: SLOW, damageMult: 0.6 },
        { type: 'slam', windup: 0.3, count: 4, radius: 85, delay: 1.0, spread: 180, damageMult: 1.2 },
      ],
      enrage: {
        threshold: 0.5, cooldownMultiplier: 0.7, speedMultiplier: 1.15,
        extraPatterns: [{ type: 'barrage', windup: 0.5, shots: 6, interval: 0.22, spread: 10, projectile: P.crystal }],
      },
      spawn: null,
      rewards: { xp: 650, glueglue: [350, 450], glueglueChance: 1, healChance: 1, manaChance: 1 },
      bossReward: { trophy: true, coinShower: 16 },
      visual: { shape: 'crystal', body: '#7c4dff', accent: '#c79bff', eyes: '#ffffff', aura: '#c79bff' },
    },
    demonDragon: {
      name: 'Dämonendrache', category: 'boss',
      hp: 2600, damage: 28, speed: 110, radius: 44, behavior: 'boss',
      movement: { preferredRange: 280, minRange: 200, maxRange: 400 },
      patternPause: 1.0,
      patterns: [
        { type: 'shoot', windup: 0.8, count: 9, spread: 70, projectile: P.fireball, damageMult: 0.7, range: 9999 },
        { type: 'barrage', windup: 0.5, shots: 5, interval: 0.3, spread: 6, projectile: P.fireball },
        { type: 'charge', windup: 0.9, speed: 680, duration: 0.7, damageMult: 1.4 },
        { type: 'summon', windup: 0.9, minion: 'fireImp', count: 3, maxMinions: 6 },
      ],
      enrage: {
        threshold: 0.5, cooldownMultiplier: 0.7, speedMultiplier: 1.2,
        extraPatterns: [
          { type: 'nova', windup: 0.8, count: 24, projectile: P.fireSmall, damageMult: 0.6 },
          { type: 'slam', windup: 0.3, count: 5, radius: 80, delay: 1.1, spread: 220, damageMult: 1.2 },
        ],
      },
      spawn: null,
      rewards: { xp: 900, glueglue: [500, 650], glueglueChance: 1, healChance: 1, manaChance: 1 },
      bossReward: { trophy: true, coinShower: 20 },
      visual: { shape: 'dragon', body: '#5a0f1a', accent: '#ff7a1a', eyes: '#ffe14a', aura: '#ff4a1a' },
    },
  };

  // ================= WELT-BOSSE (siehe js/data/worlds.js) =================
  enemies.forestSpirit = {
    name: 'Uralter Waldgeist', category: 'boss',
    hp: 1300, damage: 18, speed: 90, radius: 38, behavior: 'boss',
    movement: { preferredRange: 260, minRange: 180, maxRange: 380 },
    patternPause: 1.2,
    patterns: [
      { type: 'summon', windup: 1.0, minion: 'poisonSpider', count: 2, maxMinions: 4 },
      { type: 'nova', windup: 0.9, count: 14, projectile: P.poison, effect: POISON_LIGHT, damageMult: 0.6 },
      { type: 'shoot', windup: 0.6, count: 5, spread: 50, projectile: { kind: 'feather', speed: 360, radius: 5, color: '#7bd36a' }, range: 9999 },
      { type: 'slam', windup: 0.3, count: 3, radius: 80, delay: 1.0, spread: 150, damageMult: 1.1, effect: SLOW },
    ],
    enrage: {
      threshold: 0.5, cooldownMultiplier: 0.7, speedMultiplier: 1.15,
      extraPatterns: [{ type: 'spiral', windup: 0.6, duration: 3, interval: 0.1, arms: 3, turnSpeed: 2, projectile: { kind: 'orb', speed: 250, radius: 7, color: '#a6f36b' }, damageMult: 0.5 }],
    },
    spawn: null,
    rewards: { xp: 380, glueglue: [200, 260], glueglueChance: 1, healChance: 1, manaChance: 1 },
    bossReward: { trophy: true, coinShower: 12 },
    visual: { shape: 'humanoid', body: '#2f5a2a', skin: '#8fbf6a', eyes: '#d4ff6a', weapon: 'staff', headgear: 'horns', accent: '#a6f36b', aura: '#7bd36a', orbiters: 4 },
  };
  enemies.frostGiant = {
    name: 'Frostriese Ymrak', category: 'boss',
    hp: 2300, damage: 26, speed: 85, radius: 46, behavior: 'boss',
    movement: { preferredRange: 190, minRange: 110, maxRange: 300 },
    patternPause: 1.1,
    patterns: [
      { type: 'slam', windup: 0.3, count: 4, radius: 90, delay: 1.0, spread: 170, damageMult: 1.2, effect: SLOW },
      { type: 'charge', windup: 0.9, speed: 600, duration: 0.7, damageMult: 1.3 },
      { type: 'nova', windup: 0.8, count: 18, projectile: P.ice, effect: SLOW, damageMult: 0.6 },
      { type: 'barrage', windup: 0.5, shots: 6, interval: 0.22, spread: 12, projectile: P.ice },
    ],
    enrage: {
      threshold: 0.5, cooldownMultiplier: 0.7, speedMultiplier: 1.15,
      extraPatterns: [{ type: 'summon', windup: 1.0, minion: 'iceGolem', count: 1, maxMinions: 2 }],
    },
    spawn: null,
    rewards: { xp: 700, glueglue: [380, 480], glueglueChance: 1, healChance: 1, manaChance: 1 },
    bossReward: { trophy: true, coinShower: 16 },
    visual: { shape: 'golem', body: '#cfe6ff', accent: '#6fa8ff', eyes: '#2a6fff', aura: '#9fe0ff' },
  };
  enemies.mimoGuardian = {
    name: 'MIMO-Wächter', category: 'boss',
    hp: 3200, damage: 30, speed: 110, radius: 44, behavior: 'boss',
    movement: { preferredRange: 240, minRange: 160, maxRange: 360 },
    patternPause: 0.9,
    patterns: [
      { type: 'spiral', windup: 0.6, duration: 3.2, interval: 0.08, arms: 5, turnSpeed: 1.9, projectile: { kind: 'orb', speed: 260, radius: 7, color: '#ff7ad9' }, damageMult: 0.5 },
      { type: 'nova', windup: 0.8, count: 24, projectile: { kind: 'shard', speed: 300, radius: 6, color: '#7fe3ff' }, damageMult: 0.6 },
      { type: 'barrage', windup: 0.5, shots: 7, interval: 0.2, spread: 10, projectile: { kind: 'orb', speed: 340, radius: 8, color: '#ffd23f' } },
      { type: 'slam', windup: 0.3, count: 5, radius: 85, delay: 1.0, spread: 220, damageMult: 1.2 },
    ],
    enrage: {
      threshold: 0.5, cooldownMultiplier: 0.65, speedMultiplier: 1.2,
      extraPatterns: [
        { type: 'charge', windup: 0.8, speed: 680, duration: 0.7, damageMult: 1.4 },
        { type: 'summon', windup: 0.9, minion: 'fireImp', count: 3, maxMinions: 6 },
      ],
    },
    spawn: null,
    rewards: { xp: 1100, glueglue: [900, 1200], glueglueChance: 1, healChance: 1, manaChance: 1 },
    bossReward: { trophy: true, coinShower: 24 },
    visual: { shape: 'crystal', body: '#2a1050', accent: '#ff7ad9', eyes: '#ffe14a', aura: '#ff7ad9' },
  };

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  for (const id of Object.keys(enemies)) {
    const def = enemies[id];
    def.id = id;
    if (!def.abilities) def.abilities = [];
  }

  G.enemies = deepFreeze(enemies);

  G.enemyCategories = Object.freeze({
    normal: 'Normal',
    fast: 'Schnell',
    strong: 'Stark',
    ranged: 'Fernkampf',
    magic: 'Magisch',
    elite: 'Elite',
    miniboss: 'Mini-Boss',
    boss: 'Endboss',
  });
})();
