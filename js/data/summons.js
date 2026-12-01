// Beschworene Verbündete (reine Daten): Schattendiener des Nekromanten, Klassenbestie und
// Rudelwölfe des Bestienzähmers, Schattenritter. Logik: js/systems/summons.js, Verhalten: js/systems/allyAI.js
//
// attack wie bei Begleitern: { kind: 'melee' | 'projectile', damage, cooldown, range, arc?, aggro?, projectile?, effects? }
// Schaden wird mit dem Schadensbonus des Spielers skaliert (wie Begleiter) und trifft immer mit noProc.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // Schattenseelen: bleiben kurz am Boden liegen, nur wenn die Klasse sie sammelt (Nekromant)
  const souls = { life: 5, max: 24, pickRadius: 26 };

  // Leben der Verbündeten (Patch 0.3): Gegner greifen sie an. Leben = Anteil am max. Leben des Spielers
  // (hpShare je Gestalt/Kategorie, wächst mit), Rüstung = Spieler-Rüstung × Faktor.
  const allies = {
    armorFactor: 0.5,        // Diener und gerufene Wesen
    beastArmorFactor: 0.75,  // Klassenbestie
    beastRespawn: 10,        // Sekunden, bis eine gefallene Bestie zurückkehrt (Talent „Wiederkehr“ verkürzt)
    minRespawn: 1,
    beastRegen: 0.01,        // Bestie heilt 1 % ihres Lebens pro Sekunde
    waveClearHeal: 0.5,      // Wellenende: alle Verbündeten heilen 50 %
    soulBondShare: 0.5,      // Talent „Seelenbund“: Schaden wird je zur Hälfte geteilt
    maxShare: 0.7,           // höchstens 70 % deines Schadens trägt die Bestie
    aggroRange: 460,         // Gegner wählen Verbündete nur in dieser Entfernung
    retarget: 0.5,           // Sekunden zwischen zwei Zielwahlen eines Gegners
    playerWeight: 1.5,       // Spieler wird bevorzugt
    attackerWeight: 1.3,     // Verbündeter, der diesen Gegner gerade angreift
  };

  // Schattendiener: Angriff je Kategorie des besiegten Gegners (abgeschwächt gegenüber dem Original)
  const servants = {
    maxHard: 12,         // absolute Obergrenze (Leistung), unabhängig von Fähigkeitenbaum
    speedFactor: 1.15,   // etwas schneller als das Original, damit sie mithalten
    radiusFactor: 0.85,
    // Leben als Anteil am max. Leben des Spielers, je Kategorie des besiegten Gegners
    hpShare: { normal: 0.15, fast: 0.15, ranged: 0.15, magic: 0.2, strong: 0.3, elite: 0.4, miniboss: 0.4, boss: 0.4 },
    byCategory: {
      normal: { kind: 'melee', damage: 8, cooldown: 0.9, range: 34, arc: 120 },
      fast: { kind: 'melee', damage: 6, cooldown: 0.6, range: 30, arc: 120 },
      strong: { kind: 'melee', damage: 14, cooldown: 1.1, range: 40, arc: 140 },
      ranged: { kind: 'projectile', damage: 9, cooldown: 1.2, range: 340, projectile: { kind: 'shadowBolt', speed: 520, radius: 5, range: 380, splashRadius: 0 } },
      magic: { kind: 'projectile', damage: 11, cooldown: 1.3, range: 340, projectile: { kind: 'shadowBolt', speed: 480, radius: 6, range: 380, splashRadius: 30 } },
      elite: { kind: 'melee', damage: 18, cooldown: 1.0, range: 42, arc: 150 },
      // nur über den späten Meilenstein (Schattenmonarch Rang 5), kurze Dauer
      miniboss: { kind: 'melee', damage: 30, cooldown: 1.0, range: 50, arc: 160 },
      boss: { kind: 'melee', damage: 45, cooldown: 1.1, range: 60, arc: 170 },
    },
    // Aussehen: Gestalt des Gegners, aber schwarz-violett mit blau/violett leuchtenden Augen
    palette: { body: '#1a1030', skin: '#2a1a48', accent: '#3a2066', eyes: '#6fd3ff', glow: '#8f6bff' },
    // Gezähmte Gegner (Bestienzähmer, „Ruf der Wildnis“): eigene Farben bleiben, warmes Leuchten wie die Bestie
    wildPalette: { eyes: '#ffd23f', glow: '#ffb36b' },
  };

  // Feste Gestalten (Bestie, Rudelwolf, Schattenritter)
  const defs = {
    beastWolf: {
      name: 'Gefährte', speed: 340, radius: 13, hpShare: 0.6,
      attack: { kind: 'melee', damage: 14, cooldown: 0.8, range: 50, arc: 130, aggro: 300 },
      visual: { shape: 'quadruped', body: '#8a6a4a', accent: '#e8d8c0', eyes: '#ffd23f', tail: true, ears: true, glow: '#ffb36b' },
    },
    packWolf: {
      name: 'Rudelwolf', speed: 360, radius: 10, hpShare: 0.25,
      attack: { kind: 'melee', damage: 9, cooldown: 0.75, range: 44, arc: 120, aggro: 300 },
      visual: { shape: 'quadruped', body: '#6a6e78', accent: '#c9ced8', eyes: '#ffd23f', tail: true, ears: true, glow: '#c9ced8' },
    },
    shadowKnight: {
      name: 'Schattenritter', speed: 260, radius: 14, hpShare: 0.35,
      attack: { kind: 'melee', damage: 16, cooldown: 0.9, range: 46, arc: 150, aggro: 320 },
      visual: { shape: 'humanoid', body: '#1a1030', skin: '#2a1a48', eyes: '#6fd3ff', weapon: 'sword', headgear: 'helmet', glow: '#8f6bff' },
    },
    // Talent „Seelenschmiede“: großer Diener mit Rundumschlag
    shadowColossus: {
      name: 'Schattenkoloss', speed: 220, radius: 22, hpShare: 0.5,
      attack: { kind: 'melee', damage: 34, cooldown: 1.3, range: 60, arc: 360, aggro: 340 },
      visual: { shape: 'humanoid', body: '#140c26', skin: '#2a1a48', eyes: '#6fd3ff', weapon: 'club', headgear: 'horns', glow: '#8f6bff' },
    },
    // Talent „Schattentanz“: kurzlebiger Schattenklon des Nekromanten
    shadowClone: {
      name: 'Schattenklon', speed: 330, radius: 12, hpShare: 0.2,
      attack: { kind: 'melee', damage: 18, cooldown: 0.5, range: 44, arc: 140, aggro: 300 },
      visual: { shape: 'humanoid', body: '#14101f', skin: '#2a1a48', eyes: '#6fd3ff', weapon: 'sword', headgear: 'hood', glow: '#8f6bff' },
    },
  };

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  G.summonData = deepFreeze({ souls, allies, servants, defs });
})();
