// Patchnotes (reine Daten), neueste Version oben. Muss inhaltlich mit CHANGELOG.md übereinstimmen.
// date: null = Version ist noch in Arbeit (wird beim Release gesetzt, zusammen mit G.VERSION).
// Kategorien in dieser Reihenfolge: Neu, Balance, Verbesserungen, Fehlerbehebungen.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const versions = [
    {
      version: '0.1',
      date: null,
      title: 'Patch 0.1',
      sections: {
        Neu: [
          'Patchnotes im Spiel: Neuerungen siehst du jetzt über den Button 📰 (Taste N). Nach einem Update öffnen sie sich einmal automatisch.',
          'Die Versionsnummer wird im Pausenmenü und in den Patchnotes angezeigt.',
          'Neue Klasse: Nekromant – ein düsterer Schattenbeschwörer. Besiegte Gegner hinterlassen kurz eine Seele, die er mit „Schattenruf“ als Schattendiener für sich kämpfen lässt.',
          'Der Nekromant hat 8 Fähigkeiten in drei Richtungen (Armee, Schattenkrieger, Herrscher) – bis hin zur ultimativen Fähigkeit „Schattenmonarch“ – sowie eigene Waffen: Schattenklinge, Knochenstab und Schädel.',
          'Neues MIMO-Unikat für den Nekromanten: „Schädel der stillen Legion“.',
          'Neue Klasse: Bestienzähmer – kämpft Seite an Seite mit seinem treuen Wolf, der ihm immer folgt. Mit „Fass!“ schickt er ihn auf ein Ziel, mit „Rudelruf“ holt er weitere Wölfe dazu.',
          'Der Bestienzähmer hat 8 Fähigkeiten bis hin zur ultimativen Fähigkeit „Bund der Wildnis“ sowie eigene Waffen: Peitsche, Speer und Horn. Normale Begleiter kann er zusätzlich mitnehmen.',
          'Neues MIMO-Unikat für den Bestienzähmer: „Horn der Urwildnis“.',
          'Die Klassenauswahl zeigt jetzt alle fünf Klassen.',
        ],
      },
    },
    {
      version: '0.0',
      date: '30.11.2026',
      title: 'Erste Veröffentlichung',
      sections: {
        Neu: [
          'Drei Klassen (Magier, Krieger, Waldläufer) mit je 8 Fähigkeiten, Fähigkeitenbaum und Verbesserungen beim Stufenaufstieg',
          'Über 30 Monster in 8 Kategorien, Wellen, Mini-Bosse und Endbosse alle 10 Wellen',
          '6 Welten mit eigenem Aussehen, eigenen Monstern und steigender Schwierigkeit',
          'Items in vier Seltenheiten (Normal, Episch, Legendär, MIMO) mit sichtbarer Ausrüstung am Charakter und Transmog',
          'Glüglü-Shop mit 8 Kisten, offenen Chancen und Glücksbonus',
          'Quests, Herausforderungen, geheime Erfolge, Titel, Statistik und Rangliste',
          '5 Begleiter, Crafting mit Verbesserungen bis +10, Prestige ab Stufe 100',
          'Effekte, Klänge, Einstellungen (Lautstärke, Effektqualität, Schadenszahlen, Bildschirmwackeln)',
          'Touch-Steuerung für Handy und Tablet',
          'Automatisches Speichern, Export/Import, Zurücksetzen',
        ],
      },
    },
  ];

  const sectionOrder = ['Neu', 'Balance', 'Verbesserungen', 'Fehlerbehebungen'];
  const sectionIcons = { Neu: '✨', Balance: '⚖️', Verbesserungen: '🔧', Fehlerbehebungen: '🐞' };

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  G.patchNotes = deepFreeze({ versions, sectionOrder, sectionIcons });
})();
