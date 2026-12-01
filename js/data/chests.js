// Glüglü-Shop: Kisten und Glückssystem (reine Daten). Logik: js/systems/shop.js
//   chances      Grundchancen in Prozent (Summe 100)
//   ilvlBonus    Gegenstandsstufe = max(Stufe, Welle) + ilvlBonus
//   design       CSS-Klasse für das Aussehen (css/style.css, "Kisten")
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const chests = [
    {
      id: 'wood', name: 'Holztruhe', price: 140, ilvlBonus: 0, design: 'chest-wood', deco: '', // 0.3.1: 100 → 140
      description: 'Eine schlichte Truhe aus Eichenholz. Meist Normales, manchmal mehr.',
      chances: { normal: 80, epic: 18, legendary: 1.9, mimo: 0.1 },
    },
    {
      id: 'magic', name: 'Magiekiste', price: 500, ilvlBonus: 0, design: 'chest-magic', deco: '✧ ᚱ ✧',
      description: 'Von Runen versiegelt. Gute Chance auf epische Items.',
      chances: { normal: 55, epic: 38, legendary: 6.7, mimo: 0.3 },
    },
    {
      id: 'epic', name: 'Epische Truhe', price: 1000, ilvlBonus: 1, design: 'chest-epic', deco: '◆',
      description: 'Garantiert mindestens Episch.',
      chances: { normal: 0, epic: 84.5, legendary: 15, mimo: 0.5 },
    },
    {
      id: 'legendary', name: 'Legendäre Truhe', price: 2500, ilvlBonus: 2, design: 'chest-legendary', deco: '♛', // 0.3.1: 2000 → 2500
      description: 'Goldbeschlagen – fast jede zweite enthält Legendäres.',
      chances: { normal: 0, epic: 59, legendary: 40, mimo: 1 },
    },
    {
      id: 'demon', name: 'Dämonentruhe', price: 3500, ilvlBonus: 3, design: 'chest-demon', deco: '☠',
      description: 'Aus der Unterwelt. Heiß, gefährlich und voller Schätze.',
      chances: { normal: 0, epic: 45, legendary: 53, mimo: 2 },
    },
    {
      id: 'crystal', name: 'Kristalltruhe', price: 5000, ilvlBonus: 4, design: 'chest-crystal', deco: '❖',
      description: 'Aus reinem Kristall geschliffen. Überwiegend Legendäres.',
      chances: { normal: 0, epic: 30, legendary: 66.5, mimo: 3.5 },
    },
    {
      id: 'mystic', name: 'Mystische Truhe', price: 7500, ilvlBonus: 5, design: 'chest-mystic', deco: '☾ ✦',
      description: 'Niemand weiß, woher sie kommt. Hohe MIMO-Chance.',
      chances: { normal: 0, epic: 15, legendary: 79, mimo: 6 },
    },
    {
      id: 'mimo', name: 'MIMO-Truhe', price: 10000, ilvlBonus: 6, design: 'chest-mimo', deco: '✦',
      description: 'Die kostbarste aller Truhen. Mindestens Legendär, beste MIMO-Chance.',
      chances: { normal: 0, epic: 0, legendary: 85, mimo: 15 },
    },
  ];

  const byId = {};
  for (const c of chests) byId[c.id] = c;

  G.chestData = Object.freeze({
    chests,
    byId,
    // Glückssystem: steigt nach jeder Öffnung ohne Episch oder besser, Rücksetzung danach.
    // Wirkung: Gewicht × (1 + Glück × Faktor) für die besseren Seltenheiten.
    luck: Object.freeze({
      perMiss: 0.05,  // +5 % pro Öffnung ohne Episch+
      max: 1.0,       // höchstens +100 %
      factors: Object.freeze({ normal: 0, epic: 1, legendary: 1.5, mimo: 2 }),
    }),
  });
  for (const c of chests) Object.freeze(c.chances), Object.freeze(c);
})();
