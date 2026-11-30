// Verbesserungen, die beim Stufenaufstieg zur Auswahl angeboten werden (reine Daten).
// Logik: js/systems/upgrades.js
//   stat       welcher Wert verändert wird (siehe UpgradeSystem)
//   value      pro Auswahl (Prozentwerte als Anteil: 0.1 = 10 %)
//   maxStacks  wie oft man sie höchstens nehmen kann (Balance)
//   requires   'mana' = nur für Klassen mit Mana
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.upgradeData = Object.freeze({
    offerEveryLevels: 3, // Auswahl bei Stufe 3, 6, 9, …
    choices: 3,
    list: Object.freeze([
      Object.freeze({ id: 'damage', name: 'Kraft', icon: '⚔️', text: '+10 % Schaden', stat: 'damageMult', value: 0.1, maxStacks: 10 }),
      Object.freeze({ id: 'attackSpeed', name: 'Schnelligkeit', icon: '⏩', text: '+15 % Angriffsgeschwindigkeit', stat: 'attackSpeedMult', value: 0.15, maxStacks: 6 }),
      Object.freeze({ id: 'maxHp', name: 'Zähigkeit', icon: '❤️', text: '+20 Lebenspunkte', stat: 'hpFlat', value: 20, maxStacks: 10 }),
      Object.freeze({ id: 'crit', name: 'Präzision', icon: '🎯', text: '+5 % Krit-Chance', stat: 'critChanceAdd', value: 0.05, maxStacks: 6 }),
      Object.freeze({ id: 'moveSpeed', name: 'Leichtfüßig', icon: '👟', text: '+10 % Bewegungsgeschwindigkeit', stat: 'moveSpeedMult', value: 0.1, maxStacks: 4 }),
      Object.freeze({ id: 'critDamage', name: 'Wucht', icon: '💢', text: '+25 % Krit-Schaden', stat: 'critMultAdd', value: 0.25, maxStacks: 6 }),
      Object.freeze({ id: 'armor', name: 'Panzerung', icon: '🛡️', text: '+3 Rüstung', stat: 'armorAdd', value: 3, maxStacks: 8 }),
      Object.freeze({ id: 'cooldown', name: 'Fokus', icon: '⏳', text: '−8 % Abklingzeit der Fähigkeiten', stat: 'cooldownMult', value: 0.08, maxStacks: 5 }),
      Object.freeze({ id: 'manaRegen', name: 'Arkaner Fluss', icon: '💧', text: '+25 % Mana-Regeneration', stat: 'manaRegenMult', value: 0.25, maxStacks: 5, requires: 'mana' }),
      Object.freeze({ id: 'lifesteal', name: 'Blutdurst', icon: '🩸', text: '+2 % Lebensraub', stat: 'lifesteal', value: 0.02, maxStacks: 5 }),
    ]),
  });
})();
