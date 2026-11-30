// Begleiter (reine Daten). Logik: js/systems/companions.js
//
//   attack     { kind: 'projectile' | 'melee', damage, cooldown, range, … } – Schaden wird mit dem
//              Schadensbonus des Spielers skaliert
//   collector  Sammelt selbst Aufsammelbares ein: { types, radius, magnet }
//   itemFind   { chance, rarity } – mehr und bessere Item-Drops
//   passive    Dauerhafte Boni, solange der Begleiter aktiv ist
//   unlock     { type: 'shop', price } | { type: 'boss', bossId } | { type: 'challenge', id } | { type: 'secret', id }
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const companions = [
    {
      id: 'fox', name: 'Magischer Fuchs', icon: '🦊', role: 'Glüglü-Sammler',
      description: 'Flink und neugierig. Schnappt sich Münzen in deiner Nähe und schießt kleine Feuerfunken.',
      speed: 330,
      attack: { kind: 'projectile', damage: 9, cooldown: 1.3, range: 320, projectile: { kind: 'fireball', speed: 480, radius: 6, range: 360, splashRadius: 0 } },
      collector: { types: ['coin'], radius: 34, magnet: 170 },
      passive: { glueglueMult: 0.15, moveSpeedMult: 0.05 },
      unlock: { type: 'shop', price: 1500 },
      visual: { shape: 'quadruped', body: '#ff8a3a', accent: '#fff3e0', eyes: '#2a1a00', tail: true, ears: true, glow: '#ffb36b' },
    },
    {
      id: 'dragon', name: 'Kleiner Drache', icon: '🐉', role: 'Angreifer',
      description: 'Klein, aber feurig. Speit explodierende Feuerbälle auf deine Feinde.',
      speed: 300,
      attack: { kind: 'projectile', damage: 22, cooldown: 1.2, range: 380, projectile: { kind: 'fireball', speed: 420, radius: 8, range: 420, splashRadius: 45 }, effects: { burn: { dps: 5, duration: 2 } } },
      passive: { damageMult: 0.08 },
      unlock: { type: 'boss', bossId: 'demonDragon' },
      visual: { shape: 'dragon', body: '#c0392b', accent: '#ffb020', eyes: '#fff3a0', glow: '#ff7a1a' },
    },
    {
      id: 'wolf', name: 'Geisterwolf', icon: '🐺', role: 'Jäger',
      description: 'Ein durchscheinender Wolf aus Mondlicht. Beißt schnell zu und verlangsamt Gegner.',
      speed: 360,
      attack: { kind: 'melee', damage: 16, cooldown: 0.8, range: 55, arc: 120, effects: { slow: { factor: 0.6, duration: 1.2 } } },
      passive: { critChanceAdd: 0.05, moveSpeedMult: 0.05 },
      unlock: { type: 'challenge', id: 'c_kill1000' },
      visual: { shape: 'quadruped', body: '#8fd3ff', accent: '#e8f8ff', eyes: '#ffffff', tail: true, ears: true, ghost: true, glow: '#8fd3ff' },
    },
    {
      id: 'crystal', name: 'Kristallwesen', icon: '💎', role: 'Schatzfinder',
      description: 'Ein schwebender Kristall, der Schätze spürt: mehr und bessere Items. Feuert Kristallsplitter.',
      speed: 280,
      attack: { kind: 'projectile', damage: 12, cooldown: 1.5, range: 340, projectile: { kind: 'frostArrow', speed: 600, radius: 5, range: 380, splashRadius: 0 } },
      itemFind: { chance: 0.25, rarity: 0.2 },
      passive: { armorAdd: 6 },
      unlock: { type: 'boss', bossId: 'crystalWarden' },
      visual: { shape: 'crystal', body: '#5ec8ff', accent: '#d8f6ff', eyes: '#ffffff', glow: '#7fe3ff' },
    },
    {
      id: 'cat', name: 'Schattenkatze', icon: '🐈‍⬛', role: 'Glücksbringer',
      description: 'Lautlos und gerissen. Holt Items für dich, bringt Glück bei kritischen Treffern und heilt dich langsam.',
      speed: 380,
      attack: { kind: 'melee', damage: 13, cooldown: 0.7, range: 50, arc: 140, effects: { bleed: { dps: 4, duration: 2 } } },
      collector: { types: ['item', 'heal', 'mana'], radius: 34, magnet: 150 },
      passive: { critChanceAdd: 0.06, hpRegen: 0.004 },
      unlock: { type: 'shop', price: 6000 },
      visual: { shape: 'quadruped', body: '#1a1424', accent: '#3a2a50', eyes: '#c58bff', tail: true, ears: true, glow: '#9b59ff' },
    },
  ];

  const byId = {};
  for (const c of companions) byId[c.id] = c;

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  G.companionData = deepFreeze({ companions, byId, radius: 11 });
})();
