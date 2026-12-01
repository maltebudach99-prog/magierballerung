// Wellen-Einstellungen (reine Daten). Logik: js/systems/waves.js
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.waveConfig = Object.freeze({
    firstCountdown: 4,     // Sekunden vor Welle 1 (und nach dem Laden)
    breakDuration: 5,      // Pause zwischen zwei Wellen
    restartCountdown: 3,   // nach "Welle neu starten"
    waveClearHeal: 0.1,    // Anteil der max. Lebenspunkte, der nach jeder Welle geheilt wird (Patch 0.3.2: 25 % → 10 %)

    bossEvery: 10,                  // Welle 10, 20, 30, …
    bossRotation: Object.freeze(['boneKing', 'crystalWarden', 'demonDragon']),
    miniBossOffset: 5,              // Welle 5, 15, 25, …
    bossWaveBudgetFactor: 0.3,      // Begleiter in Bosswellen (Anteil des normalen Budgets)
    miniBossWaveBudgetFactor: 0.6,

    // Bedrohungs-Budget pro Welle: base + linear·w + quadratic·w²  (Gegner kosten "threat")
    budget: Object.freeze({ base: 5, linear: 2.6, quadratic: 0.06 }),

    // Werte-Steigerung pro Welle (Welle 1 = Grundwerte aus enemies.js)
    scaling: Object.freeze({
      hpPerWave: 0.14,       // +14 % Leben pro Welle (Patch 0.1: 10 % → 13 %, Patch 0.2: 13 % → 14 % als Ausgleich für Talente)
      damagePerWave: 0.075,  // +7,5 % Schaden pro Welle (Patch 0.1: 4,5 % → 5,5 %, Patch 0.3: 5,5 % → 7,5 %)
      normalDamageFactor: 1.25, // Grundschaden der Standardgegner (nicht Bosse/Mini-Bosse), Patch 0.3
      // Patch 0.3.2: Tempo der Gegner +0,5 % pro Welle (mit Welten-Versatz), höchstens speedCapFactor × Tempo der
      // langsamsten Klasse. Schnellere Gegner werden nie langsamer; Bosse/Mini-Bosse bleiben beim Grundtempo.
      speedPerWave: 0.005,
      speedCapFactor: 0.9,
      rewardPerWave: 0.04,   // +4 % XP/Glüglü pro Welle
      bossHpPerWave: 0.08,   // Bosse/Mini-Bosse steigen langsamer (sonst werden Kämpfe zu lang)
    }),

    spawn: Object.freeze({
      intervalStart: 0.8,    // Sekunden zwischen Spawn-Gruppen in Welle 1 (Patch 0.3.2: 1,1 → 0,8)
      intervalMin: 0.25,     // (Patch 0.3.2: 0,35 → 0,25)
      intervalPerWave: 0.03,
      groupPerWaves: 6,      // alle 6 Wellen ein Gegner mehr pro Gruppe
      groupMax: 4,
      maxAliveBase: 28,      // gleichzeitig lebende Gegner (Fairness + Performance; Patch 0.3.2: 18 → 28)
      maxAlivePerWave: 1.5,  // (Patch 0.3.2: 1 → 1,5)
      maxAliveCap: 80,       // (Patch 0.3.2: 55 → 80; Gegner-Pool erlaubt 120)
      edgeMargin: 80,        // so weit außerhalb des Bildschirms erscheinen Gegner
      minDistance: 420,      // Mindestabstand zum Spieler beim Erscheinen
    }),

    // Umzingelung (Patch 0.3.2): ab fromWave in normalen Wellen mit chance einmal ein Ring aus count Gegnern der
    // Warteschlange um den Spieler (Abstand radius), delay Sekunden nach Wellenstart, warning Sekunden vorher Hinweis.
    // Nie in Boss-/Mini-Boss-Wellen und nie in zwei Wellen direkt hintereinander.
    encircle: Object.freeze({ fromWave: 4, chance: 0.35, countMin: 8, countMax: 12, radius: 420, delay: 6, warning: 1.2 }),
  });
})();
