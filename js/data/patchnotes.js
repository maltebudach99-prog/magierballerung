// Patchnotes (reine Daten), neueste Version oben. Muss inhaltlich mit CHANGELOG.md übereinstimmen.
// date: null = Version ist noch in Arbeit (wird beim Release gesetzt, zusammen mit G.VERSION).
// Kategorien in dieser Reihenfolge: Neu, Balance, Verbesserungen, Fehlerbehebungen.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const versions = [
    {
      version: '0.3.2',
      date: '01.12.2026',
      title: 'Mehr Druck',
      sections: {
        Balance: [
          'Gegner sind schneller, zahlreicher und umzingeln dich: Standardgegner laufen 35 % schneller und werden mit jeder Welle noch etwas schneller – bleiben aber immer langsamer als du. Es sind mehr Gegner gleichzeitig unterwegs, sie erscheinen schneller, und ab Welle 4 kann dich ein Ring aus Gegnern umzingeln (mit kurzer Warnung vorher).',
          'Standardgegner treffen im Nahkampf aus etwas größerer Entfernung; die Vorwarnung vor dem Schlag bleibt gleich.',
          'Weniger Heilung nach jeder Welle: 10 % statt 25 % deines Lebens.',
          'Unverändert: der Schaden der Gegner, schnelle Gegner wie Wölfe und Fledermäuse sowie alle Bosse.',
        ],
      },
    },
    {
      version: '0.3.1',
      date: '01.12.2026',
      title: 'Balance-Hotfix',
      sections: {
        Balance: [
          'Legendäre Gegenstände sind seltener und wertvoller: Gegner, Mini-Bosse und Bosse lassen nur noch etwa ein Drittel so oft Legendäres fallen (im Schnitt rund ein legendäres Item pro 10 Wellen), dafür häufiger Episches. Der Welt-Bonus erhöht Legendär nicht mehr zusätzlich. MIMO-Chancen bleiben gleich, und deine vorhandenen legendären Items bleiben natürlich erhalten.',
          'Gegner sind zäher: alle Gegner haben 20 % mehr Leben und richten 15 % mehr Schaden an.',
          'Heilkugeln heilen 15 % statt 20 % deines Lebens.',
          'Holztruhe und Legendäre Truhe kosten etwas mehr (140 bzw. 2.500 Glüglü), die Chancen bleiben gleich.',
        ],
      },
    },
    {
      version: '0.3',
      date: '01.12.2026',
      title: 'Meisterschaft',
      sections: {
        Neu: [
          'Klassen-Meisterschaft: Jeder Lauf wird am Ende mit einer Note von D bis S bewertet – nach geschafften Wellen (schwere Welten zählen mehr), besiegten Bossen, wenig erlittenem Schaden und Kills pro Minute (auch die deiner Verbündeten). Gewertet wird ab 3 Wellen. Mit „Lauf beenden“ im Pausenmenü lässt du deinen Lauf jederzeit werten.',
          'Jede Klasse sammelt Meisterschafts-XP und steigt unbegrenzt auf. Die Abzeichen Bronze, Silber, Gold, Kristall und ab Stufe 10 MIMO-Kosmos erscheinen vor deinem Namen.',
          'Saisons (4 Wochen): Für Saison-Meilensteine gibt es Marken, für den vierten Meilenstein einen Klassentitel bis zum Saisonende (z. B. „Erzmagier / Erzmagierin“). Ab Meisterschaftsstufe 5 braucht jede Stufe zusätzlich gesammelte Marken – sie werden dabei nicht verbraucht.',
          'Marken-Laden: dauerhafte Boni für Schaden und Leben (zusammen bis +5 % je Klasse), eine 3. Talentseite für alle Klassen, Glüglü oder ein episches Item. Ungenutzte Marken verfallen zum Saisonende, Stufe und Abzeichen bleiben.',
          'Neuer Reiter „Meisterschaft“ im Menü K (wechseln mit T) mit allen Klassen, deinem laufenden Lauf und dem Marken-Laden.',
          'Die Meisterschaft übersteht Prestige und „Spielstand zurücksetzen“. Wer sie mitlöschen möchte, setzt im Zurücksetzen-Dialog das Häkchen „Auch Meisterschaft löschen“.',
          'Verbündete mit Leben: Gegner greifen jetzt auch deine Bestie, deine Diener und gerufenen Wesen an – je nach Nähe und Bedrohung. Bosse und Mini-Bosse nehmen weiterhin immer dich ins Visier. Verbündete fangen feindliche Geschosse ab, und beschädigte Verbündete zeigen einen kleinen Lebensbalken.',
          'Fällt deine Bestie, kehrt sie nach 10 Sekunden zurück. Diener und gerufene Wesen verschwinden, wenn sie fallen. Zum Wellenende erholen sich alle Verbündeten um 50 %, die Bestie heilt sich außerdem langsam selbst.',
          'Neun Talente erhalten ihre ursprünglich geplante Wirkung: Zähe Knochen (+4 % Dienerleben pro Punkt), Schattenhauptmann (doppelte Größe, dreifaches Leben), Dickes Fell (+4 % Bestienleben pro Punkt), Treuer Gefährte (die Bestie fängt 20 % deines Schadens ab), Kriegsbestie (+30 % Rüstung mit sichtbaren Rüstungsteilen), Wiederkehr (Rückkehr nach 3 statt 10 s), Urkraft (+3 % Bestienleben pro Punkt), Seelenbund (Schaden und Heilung geteilt, die Bestie fällt nicht, solange du lebst) und Dornenfell (20 % Rückschaden). Bereits verteilte Punkte bleiben erhalten.',
        ],
        Balance: [
          'Neue Welten sind ab der ersten Welle eine echte Herausforderung: Jede Welt setzt die Gegnerstärke dort fort, wo die vorherige aufgehört hat – Welle 1 einer neuen Welt ist etwa so schwer wie Welle 13 der vorherigen. Bisher war der Anfang jeder neuen Welt viel zu leicht.',
          'Gegner sind gefährlicher: Standardgegner richten 25 % mehr Grundschaden an, und der Schaden aller Gegner steigt pro Welle um 7,5 % statt 5,5 %. Bosse und Mini-Bosse behalten ihren Grundschaden.',
          'Wichtig für laufende Spielstände: Deine Welle bleibt erhalten, aber die Gegner dort können nach dem Patch deutlich schwerer sein – besonders, wenn du gerade erst in eine neue Welt gewechselt bist. Wird es zu hart, hilft ein Abstecher in eine frühere Welt, um stärker zu werden.',
        ],
        Verbesserungen: [
          'Spielstand-Export im neuen .mbsave-Format: als Datei zum Herunterladen oder als Text zum Kopieren (praktisch fürs Handy). Eine Prüfsumme erkennt beschädigte oder veränderte Dateien.',
          'Vor dem Import siehst du eine Vorschau (Name, Klasse, Stufe, Welle, Datum). Dein bisheriger Stand wird automatisch als Sicherung abgelegt und lässt sich über „Sicherung wiederherstellen“ zurückholen. Ältere Exporte bleiben importierbar.',
          'Vorbereitung auf weitere Sprachen: Die Texte von Spielanzeige, Menüs, Einblendungen und Meldungen stehen jetzt gesammelt an einer Stelle. Im Spiel ändert sich dadurch nichts.',
          'Krieger: Die Talente „Klingensturm“ und „Schildstoß“ heißen jetzt „Klingenwirbel“ und „Schildschlag“ (Wirkung unverändert) – die alten Namen sind für kommende Klassen reserviert.',
        ],
        Fehlerbehebungen: [
          'Bestienzähmer: Durch „Ruf der Wildnis“ gezähmte Gegner sehen nicht mehr wie Schattendiener des Nekromanten aus, sondern behalten ihre eigenen Farben mit warmem Leuchten.',
        ],
      },
    },
    {
      version: '0.2',
      date: '01.12.2026',
      title: 'Talente',
      sections: {
        Neu: [
          'Fähigkeiten werden jetzt automatisch stärker: Jede Fähigkeit startet bei ihrer Freischaltung auf Rang 1 und steigt alle 7 Stufen einen Rang auf – bis Rang 5. Auch dein Normalangriff verbessert sich so.',
          'Talente: Mit Talentpunkten (1 alle 3 Stufen und 1 für den ersten Sieg über jeden Welt-Endboss, bis zu 30) wählst du in Talentbäumen Werte, Wahl-Talente und einen Schlüsselstein, der eine Spielregel verändert.',
          'Je drei Talentbäume für alle fünf Klassen – 225 Talente: Magier (Feuer, Frost, Arkan), Krieger (Waffen, Schutz, Berserker), Waldläufer (Treffsicherheit, Fallensteller, Wildnis), Nekromant (Armee, Schattenkrieger, Herrscher) und Bestienzähmer (Rudel, Jagd, Urinstinkt).',
          'Neue Fähigkeiten durch Talente: Phasensprung und Wintersturm (Magier), Opfergabe (Nekromant) und Bestienform (Bestienzähmer).',
          'Nekromant: Fluchfeld verflucht Gegner jetzt sichtbar – mehrere Herrscher-Talente bauen darauf auf. Neue Diener-Gestalten: Schattenkoloss und Schattenklon.',
          'Bestienzähmer: Mit dem Talent „Zwillingsbestie“ kämpfen zwei Wölfe an deiner Seite.',
          'Zwei Talentseiten pro Klasse. Seite wechseln und Punkte umverteilen geht zwischen den Wellen jederzeit kostenlos.',
          'Das Menü „Fähigkeiten und Talente“ (Taste K) hat zwei Reiter (wechseln mit T). Auf dem Handy hat jeder Talentbaum einen eigenen Reiter.',
          'Talente mit Stapeln oder Ladeanzeigen zeigen ihren Stand direkt über deiner Fähigkeitenleiste.',
          'Neue Zustände an Gegnern: eingefroren (Eisschicht), Markierungen und Flüche (Raute über dem Kopf) und gestapelte Effekte (×-Zahl).',
        ],
        Balance: [
          'Gegner gewinnen pro Welle etwas mehr Leben (+14 % statt +13 %) – als Ausgleich für die neuen Talente. Die erste Welle bleibt gleich.',
          'Brennen, Gift und Blutung werden jetzt mit deinem Schaden stärker – sie lohnen sich auch im späteren Spiel.',
          'Bosse und Mini-Bosse lassen sich durch Betäubungen nicht mehr aus ihren angekündigten Angriffen reißen. Betäubungen wirken bei ihnen weiterhin kürzer.',
          'Lebensraub heilt nur noch durch deine eigenen Treffer, nicht mehr durch den Schaden von Begleitern, Dienern oder der Bestie.',
        ],
        Verbesserungen: [
          'Deine bisher verteilten Fähigkeitspunkte gehen nicht verloren: Ränge aus deinem alten Spielstand bleiben erhalten, bis die Stufe sie einholt (bis zum nächsten Prestige). Alle Talentpunkte sind sofort frei.',
          'Prestige: Die Talentpunkte aus Endboss-Siegen bleiben erhalten – nur die Verteilung wird zurückgesetzt.',
        ],
        Fehlerbehebungen: [
          'Bestienzähmer: Nach dem Befehl „Fass!“ lösten deine Fähigkeiten keine MIMO-Effekte und keinen Lebensraub mehr aus. Behoben.',
        ],
      },
    },
    {
      version: '0.1',
      date: '30.11.2026',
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
        Balance: [
          'Gegner werden mit jeder Welle stärker (+13 % statt +10 % Leben, +5,5 % statt +4,5 % Schaden, Bosse +8 % statt +6 % Leben). Die ersten Wellen bleiben gleich.',
          'Stufenaufstiege geben etwas weniger Bonus (+3 % Schaden und +5 % Leben pro Stufe statt +4 % und +6 %), und für höhere Stufen brauchst du mehr Erfahrung.',
          'Boss-Trophäen geben +3 % Schaden und +4 % Leben (vorher je +5 %).',
          'Verbesserungen beim Stufenaufstieg: Kraft +8 % (vorher +10 %), Schnelligkeit +10 % (vorher +15 %), Wucht +20 % (vorher +25 %), Blutdurst +1,5 % (vorher +2 %).',
          'Normalangriff-Ränge geben pro Rang +7 % Schaden und −2 % Abklingzeit (vorher +10 % und −3 %).',
          'Neu gefundene Items sind etwas schwächer und legendäre Funde bei normalen und Elite-Gegnern etwas seltener. Deine vorhandenen Items bleiben unverändert.',
          'Item-Verbesserungen auf hohe Stufen kosten mehr Glüglü.',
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
