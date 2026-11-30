// Spielbare Klassen (reine Daten). Logik: js/entities/player.js, js/systems/combat.js
// Aussehen: js/entities/classVisuals.js
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.classes = Object.freeze({
    mage: Object.freeze({
      id: 'mage',
      name: 'Magier',
      description: 'Mächtige Zauber aus der Ferne. Explodierende Geschosse treffen Gruppen – aber wenig Verteidigung und das Mana ist begrenzt.',
      traits: Object.freeze(['Magieschaden', 'Explosion trifft Gruppen', 'Jeder Zauber kostet Mana']),
      stats: Object.freeze({
        maxHp: 80,
        armor: 2,
        speed: 220,
        maxMana: 100,
        manaRegen: 14,       // pro Sekunde
        critChance: 0.05,
        critMultiplier: 1.5,
      }),
      attack: Object.freeze({
        type: 'projectile',
        damageType: 'magic',
        damage: 30,
        cooldown: 0.5,       // Sekunden zwischen Angriffen
        manaCost: 15,
        animTime: 0.25,
        projectile: Object.freeze({ kind: 'magicBolt', speed: 560, radius: 9, range: 700, splashRadius: 55 }),
      }),
      colors: Object.freeze({ body: '#6a3fc4', trim: '#d9b8ff', accent: '#7fe3ff', outline: '#2b1659' }),
    }),

    warrior: Object.freeze({
      id: 'warrior',
      name: 'Krieger',
      description: 'Hält viel aus. Weite Schwerthiebe in Zielrichtung treffen alle Gegner im Bogen vor ihm.',
      traits: Object.freeze(['Nahkampf', 'Trifft mehrere Gegner gleichzeitig', 'Hohe Rüstung']),
      stats: Object.freeze({
        maxHp: 200,
        armor: 12,
        speed: 190,
        maxMana: 0,
        manaRegen: 0,
        critChance: 0.1,
        critMultiplier: 1.5,
      }),
      attack: Object.freeze({
        type: 'melee',
        damageType: 'physical',
        damage: 34,
        cooldown: 0.65,
        manaCost: 0,
        animTime: 0.22,
        range: 100,          // Reichweite ab Körpermitte
        arcDegrees: 130,     // Breite des Schlagbogens
      }),
      colors: Object.freeze({ body: '#7d8894', trim: '#dfe5ea', accent: '#b8322a', outline: '#2c3238' }),
    }),

    ranger: Object.freeze({
      id: 'ranger',
      name: 'Waldläufer',
      description: 'Schnell und präzise. Schießt Pfeile in rascher Folge mit hoher Chance auf kritische Treffer.',
      traits: Object.freeze(['Fernkampf', 'Sehr hohe Angriffsgeschwindigkeit', 'Kritische Treffer: ×2,2 Schaden']),
      stats: Object.freeze({
        maxHp: 110,
        armor: 5,
        speed: 280,
        maxMana: 0,
        manaRegen: 0,
        critChance: 0.35,
        critMultiplier: 2.2,
      }),
      attack: Object.freeze({
        type: 'projectile',
        damageType: 'physical',
        damage: 10,
        cooldown: 0.2,
        manaCost: 0,
        animTime: 0.15,
        projectile: Object.freeze({ kind: 'arrow', speed: 950, radius: 4, range: 850, splashRadius: 0 }),
      }),
      colors: Object.freeze({ body: '#3c8a47', trim: '#a7d98c', accent: '#8b5a2b', outline: '#173a1d' }),
    }),

    necromancer: Object.freeze({
      id: 'necromancer',
      name: 'Nekromant',
      description: 'Ein düsterer Schattenbeschwörer. Besiegte Gegner hinterlassen Seelen, die er als Schattendiener für sich kämpfen lässt.',
      traits: Object.freeze(['Erweckt Seelen als Schattendiener', 'Magieschaden, schnelle Schattenklingen', 'Wenig Rüstung, nutzt Mana']),
      stats: Object.freeze({
        maxHp: 100,
        armor: 4,
        speed: 230,
        maxMana: 110,
        manaRegen: 12,
        critChance: 0.08,
        critMultiplier: 1.6,
      }),
      attack: Object.freeze({
        type: 'projectile',
        damageType: 'magic',
        damage: 18,
        cooldown: 0.4,
        manaCost: 6,
        animTime: 0.2,
        projectile: Object.freeze({ kind: 'shadowBlade', speed: 700, radius: 6, range: 450, splashRadius: 0 }),
      }),
      // Schattenernte: besiegte Gegner hinterlassen Seelen (js/systems/summons.js)
      summons: Object.freeze({ souls: true }),
      colors: Object.freeze({ body: '#14101f', trim: '#5b2a9e', accent: '#8f6bff', outline: '#05030a', glow: '#6fd3ff' }),
    }),

    beastmaster: Object.freeze({
      id: 'beastmaster',
      name: 'Bestienzähmer',
      description: 'Kämpft Seite an Seite mit seinem treuen Gefährten, einem Wolf, den er befehligt und stärkt. Seine Peitsche trifft auf Abstand.',
      traits: Object.freeze(['Treuer Wolf kämpft immer mit', 'Peitsche mit langer Reichweite', 'Robust, ohne Mana']),
      stats: Object.freeze({
        maxHp: 150,
        armor: 8,
        speed: 240,
        maxMana: 0,
        manaRegen: 0,
        critChance: 0.12,
        critMultiplier: 1.6,
      }),
      attack: Object.freeze({
        type: 'melee',
        damageType: 'physical',
        damage: 26,
        cooldown: 0.6,
        manaCost: 0,
        animTime: 0.24,
        range: 125,          // lange Peitsche
        arcDegrees: 60,      // schmaler Hieb
      }),
      // Klassenbestie: immer an seiner Seite (js/systems/summons.js, Werte in js/data/summons.js)
      summons: Object.freeze({ beast: 'beastWolf' }),
      colors: Object.freeze({ body: '#6b4a2e', trim: '#d9b38c', accent: '#4f7a3a', outline: '#2a1a0e', glow: '#ffb36b' }),
    }),
  });

  // Reihenfolge in der Klassenauswahl
  G.classOrder = Object.freeze(['mage', 'warrior', 'ranger', 'necromancer', 'beastmaster']);
})();
