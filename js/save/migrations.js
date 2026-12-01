// Versionsnummer des Speicherformats und Migrationsschritte.
//
// So wird das Speicherformat geändert:
//   1. CURRENT_VERSION um 1 erhöhen (z. B. auf 2).
//   2. In "steps" eine Funktion unter der ALTEN Versionsnummer eintragen,
//      die einen Spielstand von Version n auf n + 1 umbaut und ihn zurückgibt.
//
//   Beispiel (Version 1 → 2, Spieler bekommt Lebenspunkte):
//     1: function (save) {
//       save.data.player.hp = 100;
//       return save;
//     },
//
// Alte Spielstände durchlaufen beim Laden automatisch alle Schritte bis zur aktuellen Version.
// Einen Migrationsschritt nie nachträglich ändern oder löschen, wenn er schon veröffentlicht wurde.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.saveMigrations = Object.freeze({
    CURRENT_VERSION: 13,
    steps: Object.freeze({
      // 1 → 2: Klassenauswahl eingeführt. Alte Spielstände haben noch keine Klasse;
      // null bedeutet "Klasse muss gewählt werden" (Position und Spielzeit bleiben erhalten).
      1: function (save) {
        if (save.data.player && typeof save.data.player === 'object') {
          save.data.player.classId = null;
        }
        return save;
      },
      // 2 → 3: Wellen, XP/Stufe, Glüglü und Boss-Trophäen eingeführt. Alte Spielstände
      // starten bei Welle 1, Stufe 1 und 0 Glüglü (vorher gab es nichts davon).
      2: function (save) {
        if (!save.data.progression) {
          save.data.progression = { level: 1, xp: 0, glueglue: 0, trophies: 0, bossKills: {} };
        }
        if (!save.data.waves) {
          save.data.waves = { wave: 1, bestWave: 0 };
        }
        return save;
      },
      // 3 → 4: Verbesserungen beim Stufenaufstieg und Fähigkeitenbaum eingeführt.
      // Fähigkeitspunkte ergeben sich aus der Stufe (sind also sofort da). Für bereits
      // erreichte Stufen werden die verpassten Verbesserungs-Auswahlen nachgereicht.
      3: function (save) {
        const level = save.data.progression && Number.isInteger(save.data.progression.level) ? save.data.progression.level : 1;
        if (!save.data.upgrades) {
          save.data.upgrades = { stacks: {}, pending: Math.floor(level / 3) };
        }
        if (!save.data.skills) {
          const classId = save.data.player && save.data.player.classId ? save.data.player.classId : null;
          save.data.skills = { classId, ranks: {}, basicRank: 0, slots: [null, null, null, null] };
        }
        return save;
      },
      // 4 → 5: Item-System. Alte Spielstände starten mit leerem Inventar und ohne Ausrüstung.
      4: function (save) {
        if (!save.data.inventory) {
          save.data.inventory = {
            nextId: 1,
            items: [],
            equipped: { weapon: null, helmet: null, armor: null, boots: null, amulet: null, ring1: null, ring2: null },
          };
        }
        return save;
      },
      // 5 → 6: Glüglü-Shop mit Glücksbonus. Startet ohne Bonus und ohne geöffnete Kisten.
      5: function (save) {
        if (!save.data.shop) save.data.shop = { luck: 0, opened: {}, totalOpened: 0 };
        return save;
      },
      // 6 → 7: Statistik, Quests, Erfolge, Titel, Rangliste. Was sich aus dem alten Stand
      // ablesen lässt (Stufe, Welle, geöffnete Kisten), wird übernommen, der Rest beginnt bei 0.
      6: function (save) {
        const d = save.data;
        if (!d.stats) {
          d.stats = {
            highestLevel: d.progression && Number.isInteger(d.progression.level) ? d.progression.level : 1,
            highestWave: d.waves && Number.isInteger(d.waves.wave) ? d.waves.wave : 0,
            chestsOpened: d.shop && Number.isInteger(d.shop.totalOpened) ? d.shop.totalOpened : 0,
            playerName: 'Held',
            selectedTitle: 'adventurer',
          };
        }
        if (!d.quests) d.quests = { daily: null, weekly: null, challengesDone: {}, secretsDone: {}, titles: ['adventurer'] };
        if (!d.leaderboard) d.leaderboard = { runs: [], nextId: 1, currentRunId: null };
        return save;
      },
      // 7 → 8: Arenen und Begleiter. Bisheriger Wellenfortschritt gehört zum Verzauberten Wald;
      // wer dort schon Welle 10 geschafft hat, hat damit die Vulkanische Hölle freigeschaltet.
      // Begleiter, die durch bereits besiegte Bosse/Erfolge zustehen, schaltet das Spiel beim Laden frei.
      7: function (save) {
        const d = save.data;
        if (!d.worlds) {
          const w = d.waves || {};
          d.worlds = {
            current: 'forest',
            progress: { forest: { wave: Number.isInteger(w.wave) ? w.wave : 1, bestWave: Number.isInteger(w.bestWave) ? w.bestWave : 0 } },
            firstBossKills: {},
            knownUnlocked: ['forest'],
          };
        }
        if (!d.companions) d.companions = { owned: [], active: null };
        return save;
      },
      // 8 → 9: Crafting (Materialien, Rezepte, Item-Verbesserungen) und Prestige.
      // Vorhandene Items sind unverbessert (+0); bekannte Grundrezepte ergänzt das Spiel beim Laden.
      8: function (save) {
        const d = save.data;
        if (!d.crafting) d.crafting = { materials: {}, discovered: [] };
        if (!d.prestige) d.prestige = { level: 0, points: 0, ranks: {} };
        if (d.inventory && Array.isArray(d.inventory.items)) {
          for (const item of d.inventory.items) if (item && item.upgrade === undefined) item.upgrade = 0;
        }
        return save;
      },
      // 9 → 10: Politur – Einstellungen (Lautstärke, Effektqualität, Schadenszahlen, Bildschirmwackeln),
      // Transmog pro Platz und Herkunftswelt der Items. Alte Items haben keine Welt (schlichtes Aussehen).
      9: function (save) {
        const d = save.data;
        if (!d.settings) d.settings = { masterVolume: 0.7, sfxVolume: 0.8, uiVolume: 0.6, quality: 'high', damageNumbers: true, screenShake: true };
        if (d.inventory && typeof d.inventory === 'object') {
          if (!d.inventory.transmog || typeof d.inventory.transmog !== 'object') d.inventory.transmog = {};
          if (Array.isArray(d.inventory.items)) {
            for (const item of d.inventory.items) if (item && item.world === undefined) item.world = null;
          }
        }
        return save;
      },
      // 10 → 11 (Spielversion 0.1): Patchnotes. Wer schon gespielt hat, kennt Version 0.0 –
      // nach dem Update öffnen sich die Neuerungen deshalb einmal automatisch.
      10: function (save) {
        if (!save.data.patchnotes) save.data.patchnotes = { lastSeen: '0.0' };
        return save;
      },
      // 11 → 12 (Spielversion 0.2): Fähigkeiten-Ränge steigen automatisch mit der Stufe, Punkte fließen
      // in Talente. Bisher verteilte Ränge bleiben als Bestandsschutz erhalten (gelten, bis die Stufe sie
      // einholt; verfallen beim Prestige). Talente starten leer – alle Talentpunkte sind sofort frei.
      11: function (save) {
        const s = save.data.skills;
        if (s && typeof s === 'object') {
          const ranks = s.ranks && typeof s.ranks === 'object' ? s.ranks : {};
          s.legacyRanks = Object.assign({}, ranks);
          s.legacyBasicRank = Number.isInteger(s.basicRank) ? s.basicRank : 0;
          s.autoSlotted = Object.keys(ranks).filter((id) => ranks[id] > 0);
          delete s.ranks;
          delete s.basicRank;
        }
        if (!save.data.talents) save.data.talents = { byClass: {} };
        return save;
      },
      // 12 → 13 (Spielversion 0.3): Klassen-Meisterschaft. Leerer Stand (Saison, Marken und Stufen bei 0,
      // kein laufender Lauf); die aktuelle Saison wird beim Laden aus der Uhr bestimmt.
      12: function (save) {
        if (!save.data.mastery) save.data.mastery = { season: 0, maxTime: 0, thirdPage: false, classes: {}, run: null };
        return save;
      },
    }),
  });
})();
