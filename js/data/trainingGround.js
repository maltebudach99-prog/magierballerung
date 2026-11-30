// Übungsplatz neben dem Startpunkt: Puppen zum Testen der Angriffe (reine Daten).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.trainingGround = Object.freeze({
    dummy: Object.freeze({
      maxHp: 400,
      radius: 18,
      regenDelay: 2.5, // Sekunden ohne Treffer, bis die Puppe wieder voll ist
    }),
    // Positionen relativ zur Weltmitte (Startpunkt). Gruppe, damit Flächenschaden testbar ist.
    positions: Object.freeze([
      Object.freeze({ dx: 230, dy: -70 }),
      Object.freeze({ dx: 270, dy: 0 }),
      Object.freeze({ dx: 230, dy: 70 }),
      Object.freeze({ dx: 320, dy: -40 }),
      Object.freeze({ dx: 320, dy: 40 }),
      Object.freeze({ dx: -450, dy: -250 }), // Einzelziel weiter weg (Reichweite testen)
    ]),
  });
})();
