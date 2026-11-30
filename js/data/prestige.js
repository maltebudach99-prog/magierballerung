// Prestige (reine Daten). Logik: js/systems/prestige.js
//
//   requiredLevel   ab dieser Stufe möglich
//   points          Prestige-Punkte: base + 1 pro levelStep Stufen über requiredLevel + 1 pro waveStep höchster Welle
//   perks           permanente Boni, mit Punkten gekauft (Kosten pro Rang)
//   titles          Prestige-Titel ab bestimmter Prestige-Stufe
//   keeps / resets  Anzeige in der Sicherheitsabfrage (muss zur Logik in main.js passen)
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  G.prestigeData = Object.freeze({
    requiredLevel: 100,
    points: Object.freeze({ base: 5, levelStep: 5, waveStep: 10 }),
    perks: Object.freeze([
      Object.freeze({ id: 'damage', name: 'Ewige Kraft', icon: '⚔️', text: '+5 % Schaden', stat: 'damageMult', value: 0.05, maxRank: 10, cost: 1 }),
      Object.freeze({ id: 'hp', name: 'Ewige Zähigkeit', icon: '❤️', text: '+5 % Lebenspunkte', stat: 'hpMult', value: 0.05, maxRank: 10, cost: 1 }),
      Object.freeze({ id: 'speed', name: 'Rastlosigkeit', icon: '👟', text: '+3 % Bewegungsgeschwindigkeit', stat: 'moveSpeedMult', value: 0.03, maxRank: 5, cost: 1 }),
      Object.freeze({ id: 'crit', name: 'Schärfe', icon: '🎯', text: '+2 % Krit-Chance', stat: 'critChanceAdd', value: 0.02, maxRank: 5, cost: 2 }),
      Object.freeze({ id: 'cooldown', name: 'Ewiger Fokus', icon: '⏳', text: '−3 % Abklingzeiten', stat: 'cooldownMult', value: 0.03, maxRank: 5, cost: 2 }),
      Object.freeze({ id: 'xp', name: 'Weisheit', icon: '📖', text: '+10 % Erfahrung', stat: 'xpMult', value: 0.1, maxRank: 5, cost: 2 }),
      Object.freeze({ id: 'gold', name: 'Reichtum', icon: '🪙', text: '+10 % Glüglü aus Münzen', stat: 'glueglueMult', value: 0.1, maxRank: 5, cost: 2 }),
      Object.freeze({ id: 'materials', name: 'Sammlerglück', icon: '⛏️', text: '+10 % Material-Drops', stat: 'materialMult', value: 0.1, maxRank: 5, cost: 2 }),
      Object.freeze({ id: 'startGold', name: 'Startkapital', icon: '💰', text: '+1.000 Glüglü nach jedem Prestige', stat: 'startGold', value: 1000, maxRank: 3, cost: 1 }),
    ]),
    titles: Object.freeze([
      Object.freeze({ level: 1, title: 'reborn' }),
      Object.freeze({ level: 3, title: 'ascended' }),
      Object.freeze({ level: 5, title: 'eternal' }),
      Object.freeze({ level: 10, title: 'grandmaster' }),
    ]),
    keeps: Object.freeze([
      'Legendäre und MIMO-Items (inkl. Verbesserungen)',
      'Begleiter',
      'Erfolge, Herausforderungen, Quests und Titel',
      'Entdeckte Rezepte sowie legendäre und MIMO-Materialien',
      'Statistik, Rangliste und Glücksbonus im Shop',
      'Klasse und Prestige-Boni',
    ]),
    resets: Object.freeze([
      'Stufe und XP (zurück auf Stufe 1)',
      'Verbesserungen vom Stufenaufstieg und Talentverteilung (Bonuspunkte aus Endbossen bleiben)',
      'Normale und epische Items sowie normale und epische Materialien',
      'Glüglü und Boss-Trophäen',
      'Wellenfortschritt aller Welten (Welten werden neu freigeschaltet)',
    ]),
  });
})();
