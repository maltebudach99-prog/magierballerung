// Zentrale Spielkonfiguration (reine Daten, keine Logik).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // Spielversion (siehe CHANGELOG.md). Wird bei jedem veröffentlichten Patch erhöht:
  // kleine Fixes 0.0 → 0.0.1, neue Inhalte → 0.1, große Updates → 1.0.
  G.VERSION = '0.3.1';

  G.config = Object.freeze({
    gameId: 'magierballerung',
    gameTitle: 'Magierballerung',

    loop: Object.freeze({
      tickRate: 60,        // Logik-Updates pro Sekunde (fester Zeitschritt)
      maxFrameTime: 0.25,  // Längster Frame in Sekunden, der verarbeitet wird (verhindert "Todesspirale")
    }),

    render: Object.freeze({
      maxPixelRatio: 2,
      backgroundColor: '#0d1117',
    }),

    world: Object.freeze({
      width: 4096,
      height: 4096,
      tileSize: 64,
      colors: Object.freeze({
        base: '#3d6b35',
        variant: '#457a3c',
        border: '#1b2a17',
      }),
    }),

    camera: Object.freeze({
      followSharpness: 8, // Höher = Kamera folgt schneller
    }),

    // Klassenunabhängige Spielerwerte. Tempo, Leben usw. stehen in js/data/classes.js.
    player: Object.freeze({
      radius: 16,
      color: '#c9ccd1',   // Aussehen, solange noch keine Klasse gewählt ist
      outline: '#3a3f46',
      noManaHintInterval: 0.8, // Sekunden zwischen "Kein Mana!"-Hinweisen
      // Schadensreduktion durch Rüstung: rüstung / (rüstung + armorConstant)
      // → Magier (2) ≈ 8 %, Waldläufer (5) ≈ 19 %, Krieger (12) ≈ 35 %
      armorConstant: 22,
    }),

    combat: Object.freeze({
      maxProjectiles: 256,
      maxEffects: 64,
      maxDamageNumbers: 96,
    }),

    save: Object.freeze({
      storageKey: 'magierballerung.save',
      backupKey: 'magierballerung.save.backup',
      autosaveIntervalMs: 30000,
      exportFilePrefix: 'magierballerung-spielstand',
    }),
  });
})();
