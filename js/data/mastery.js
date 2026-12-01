// Klassen-Meisterschaft (reine Daten, Patch 0.3). Logik: js/systems/mastery.js, Anzeige: Menü K → Reiter „Meisterschaft“.
// Konzept und Beispiele: docs/patch-0.3-plan.md (Etappe C). Texte über G.t (js/data/lang/de.js, Schlüssel mastery.*).
//
// Lauf: beginnt beim ersten Wellenstart (nach Klassenwahl, Weltwechsel, Niederlage, Laden ohne laufenden Lauf),
// endet bei Niederlage, Weltwechsel, Prestige oder „Lauf beenden“. Gewertet ab minWaves geschafften Wellen.
// Punkte 0–100: Wellen (× Weltfaktor = scoreFactor in worlds.js), Bosse, wenig Schaden (relativ zum eigenen Leben),
// Kills pro Minute (Kills von Verbündeten zählen mit).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const DAY = 24 * 60 * 60 * 1000;

  G.masteryData = Object.freeze({
    minWaves: 3,
    score: Object.freeze({
      wavesMax: 50, wavesPerWave: 2.5,     // min(50, Wellen × Weltfaktor × 2,5)
      bossesMax: 20, perBoss: 10,          // 10 je Boss/Mini-Boss, höchstens 2
      damageMax: 20,                       // 20 × (1 − min(1, Ø erlittener Schaden pro Welle ÷ max. Leben))
      killsMax: 10, killsPerMinute: 40,    // 10 × min(1, Kills pro Minute ÷ 40)
    }),
    // Noten von oben nach unten: erste, deren Mindestpunkte erreicht sind
    grades: Object.freeze([
      Object.freeze({ id: 'S', min: 90, xp: 500, color: '#ff7ad9' }),
      Object.freeze({ id: 'A', min: 75, xp: 350, color: '#ffb020' }),
      Object.freeze({ id: 'B', min: 60, xp: 200, color: '#b072ff' }),
      Object.freeze({ id: 'C', min: 40, xp: 100, color: '#5ee08a' }),
      Object.freeze({ id: 'D', min: 0, xp: 50, color: '#8b949e' }),
    ]),
    xpPerWave: 10,
    // XP für Stufe n: round(base × n^exp). Ab marksFromLevel braucht jede Stufe zusätzlich gesammelte Marken
    // (Voraussetzung, nichts wird verbraucht): 1 pro Stufe bis marksDoubleAfter, danach 2.
    level: Object.freeze({ base: 400, exp: 1.3, marksFromLevel: 5, marksDoubleAfter: 10 }),
    // Saison: 4 Wochen, fester Beginn (Montag 07.12.2026 00:00 UTC). Saisonende: Marken-Guthaben und Meilensteine zurück.
    season: Object.freeze({ start: Date.UTC(2026, 11, 7), length: 28 * DAY }),
    // Meilensteine der Saison, der Reihe nach: count Läufe mit mindestens grade und insgesamt runs gewertete Läufe
    milestones: Object.freeze([
      Object.freeze({ grade: 'B', count: 1, runs: 4, marks: 1 }),
      Object.freeze({ grade: 'A', count: 1, runs: 4, marks: 1 }),
      Object.freeze({ grade: 'S', count: 1, runs: 4, marks: 2 }),
      Object.freeze({ grade: 'S', count: 1, runs: 4, marks: 2, title: true }),
    ]),
    repeat: Object.freeze({ grade: 'S', count: 3, runs: 7, marks: 1 }), // danach wiederholbar
    // Abzeichen nach Meisterschaftsstufe (höchstes erreichtes zählt)
    badges: Object.freeze([
      Object.freeze({ id: 'bronze', level: 1, icon: '🥉' }),
      Object.freeze({ id: 'silver', level: 3, icon: '🥈' }),
      Object.freeze({ id: 'gold', level: 5, icon: '🥇' }),
      Object.freeze({ id: 'crystal', level: 8, icon: '💎' }),
      Object.freeze({ id: 'cosmos', level: 10, icon: '🌌' }),
    ]),
    // Marken-Laden (Marken der gerade gespielten Klasse). Boni je Klasse zusammen höchstens bonusCap.
    bonusCap: 5,
    shop: Object.freeze([
      Object.freeze({ id: 'damage', icon: '⚔️', cost: 3, kind: 'bonus', stat: 'damage', value: 0.01 }),
      Object.freeze({ id: 'hp', icon: '❤️', cost: 3, kind: 'bonus', stat: 'hp', value: 0.01 }),
      Object.freeze({ id: 'talentPage', icon: '📄', cost: 5, kind: 'talentPage' }),     // 3. Talentseite, einmalig für alle Klassen
      Object.freeze({ id: 'glueglue', icon: '🪙', cost: 1, kind: 'reward', reward: Object.freeze({ glueglue: 3000 }) }),
      Object.freeze({ id: 'chest', icon: '🧰', cost: 1, kind: 'reward', reward: Object.freeze({ item: Object.freeze({ rarity: 'epic' }) }) }),
    ]),
    // Klassentitel der Saison (4. Meilenstein, gilt bis Saisonende). Anzeige mit beiden Formen „m / f“.
    // Als Funktionen, damit ein späterer Sprachwechsel greift (Schlüssel fest im Code für tests/i18n.test.html)
    titles: Object.freeze({
      mage: Object.freeze({ m: () => G.t('mastery.titleMageM'), f: () => G.t('mastery.titleMageF') }),
      warrior: Object.freeze({ m: () => G.t('mastery.titleWarriorM'), f: () => G.t('mastery.titleWarriorF') }),
      ranger: Object.freeze({ m: () => G.t('mastery.titleRangerM'), f: () => G.t('mastery.titleRangerF') }),
      necromancer: Object.freeze({ m: () => G.t('mastery.titleNecroM'), f: () => G.t('mastery.titleNecroF') }),
      beastmaster: Object.freeze({ m: () => G.t('mastery.titleBeastM'), f: () => G.t('mastery.titleBeastF') }),
    }),
    titlePrefix: 'mastery_', // Titel-ID im Titelsystem: mastery_<klasse>
  });
})();
