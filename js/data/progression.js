// Fortschritt und Beute (reine Daten). Logik: js/systems/progression.js, js/systems/pickups.js
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.progressionData = Object.freeze({
    // XP bis zur nächsten Stufe: round(xpBase · stufe ^ xpGrowth)
    xpBase: 30,
    xpGrowth: 1.5,      // Patch 0.1: 1,35 → 1,5 (langsamerer Fortschritt)
    // pro Stufe über 1: Leben/Schaden in Prozent, Rüstung und Mana (nur Klassen mit Mana) als feste Werte
    perLevel: Object.freeze({ hpBonus: 0.05, damageBonus: 0.03, armorBonus: 0.4, manaBonus: 4 }),
    bossTrophy: Object.freeze({ hpBonus: 0.04, damageBonus: 0.03 }),   // pro besiegtem Endboss
  });

  // Aufsammelbare Gegenstände am Boden.
  // Ausrüstungs-Drops (Normal, Episch, Legendär, MIMO) kommen mit dem Inventar dazu.
  G.pickupData = Object.freeze({
    lifetime: 30,          // Sekunden, bis ein Gegenstand verschwindet
    magnetRadius: 120,     // ab diesem Abstand fliegt er zum Spieler
    magnetSpeed: 420,
    collectRadius: 10,     // zusätzlich zum Spielerradius
    maxCount: 200,
    healFraction: 0.15,    // Heilkugel: 15 % der max. Lebenspunkte (Patch 0.3.1: vorher 20 %)
    manaAmount: 35,        // Manakugel
  });
})();
