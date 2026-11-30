// Globale Balance-Faktoren (reine Daten). 1 = unverändert.
// Zum schnellen Nachjustieren an EINER Stelle, z. B. enemyHp: 1.1 = alle Gegner +10 % Leben.
// Eingerechnet dort, wo die Werte ohnehin berechnet werden (kein zweites System):
//   playerDamage  → Player.getDamageMultiplier()   (wirkt auch auf Begleiter, Diener, Bestie)
//   playerHp      → maximale Lebenspunkte des Spielers
//   enemyHp       → Leben der Gegner je Welle (inkl. Bosse)  · enemyDamage → Schaden der Gegner
//   xpRate        → erhaltene Erfahrung · dropChance → Item-Drop-Chance · glueglue → Glüglü aus Münzen
// Die eigentlichen Balance-Werte stehen in progression.js, waves.js, items.js, upgrades.js, abilities.js.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.balance = Object.freeze({
    playerDamage: 1,
    playerHp: 1,
    enemyHp: 1,
    enemyDamage: 1,
    xpRate: 1,
    dropChance: 1,
    glueglue: 1,
  });
})();
