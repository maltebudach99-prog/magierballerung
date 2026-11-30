// Talente (reine Daten). Logik: js/systems/talents.js (Punkte, Seiten, Regeln, Werte),
// js/systems/talentEffects.js (Auslöser → Wirkung im Kampf). Konzept: docs/patch-0.2-plan.md
//
// Punkte: 1 pro `points.perLevels` Stufen (höchstens `maxFromLevel`) + 1 pro besiegtem Welt-Endboss
// (`bossIds`, zählt über progression.bossKills und übersteht Prestige), insgesamt höchstens `max`.
//
// Jede Klasse hat bis zu 3 Bäume mit 6 Ebenen (`tiers`):
//   split     zwei Talente, zusammen höchstens `points` Punkte, frei verteilbar (Wert pro Punkt)
//   choice    genau eines von drei Talenten (1 Punkt)
//   keystone  Schlüsselstein: genau eines von drei, verändert eine Spielregel (1 Punkt)
// `requires` = Punkte, die in den Ebenen darunter im selben Baum liegen müssen.
//
// Ein Talent kann enthalten (bei split-Talenten unter `perPoint`, Werte × Punkte):
//   stats        Spielerwerte (Getter des Players / Kampf), siehe STAT_KEYS in tests/talents.test.html:
//                damage, attackSpeed, critChance, critDamage, armor, hp, moveSpeed, cooldown, cooldownRate,
//                manaCost, manaRegen, mana, manaShield, lifesteal, hpRegen, healingReceived, damageTaken,
//                slowImmune, abilityDamage, explosionDamage, trapDamage, <element>Damage (fireDamage …),
//                dotDamage, burn|poison|bleed + Damage/Duration/Stacks, slowDuration, slowStrength,
//                stunDuration, pickupHeal, pickupRadius, minionDamage/Speed/Duration, beastDamage/Speed,
//                companionDamage
//   abilityMods  [{ target, add?, mult? }] – target: Fähigkeits-id, '@basic', '@melee', '@projectile',
//                '@type:<typ>', '@element:<element>', '@all'. add wie Meilensteine (auch onImpact, trail,
//                charges, pullIn, homing …), mult als Anteil (0.04 = +4 %; 'projectile.range' für Verschachteltes).
//   damageMods   [{ if, mult }] / critMods [{ if, add }] – bedingter Schaden bzw. Krit-Chance
//   effects      [{ on, if?, every?, cooldown?, capPerSecond?, oncePerWave?, threshold?, perTarget?, do }]
//                Auslöser, Bedingungen und Wirkungen: siehe Kopf von js/systems/talentEffects.js
//   stacks       { id?, on, if?, max, decay?, perStack: { damage, …Werte }, resetOn?, onMax?, consumeOnMax? }
//   meters       [{ id?, label?, color?, max, gain: { on, amount?, ofDamage?, if? }, onFull, consume?, timeout?, onTimeout }]
//   auras        [{ radius, interval, damage?, effects?, if?, color? }] – Dauer-Fläche um den Spieler
//   conditional  [{ if, stats, scale?: { by: missingHp|manaFill|enemiesWith|enemiesNear|stack, per, max, … } }]
//   grants       Fähigkeits-id aus abilities.js talentAbilities, die das Talent freischaltet
// Texte: `{v}` wird durch den aktuellen Wert ersetzt (valuePerPoint × Punkte).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const tiers = [
    { kind: 'split', points: 5, requires: 0 },
    { kind: 'choice', requires: 5 },
    { kind: 'split', points: 5, requires: 6 },
    { kind: 'choice', requires: 11 },
    { kind: 'split', points: 5, requires: 12 },
    { kind: 'keystone', requires: 17 },
  ];

  const warrior = [
    {
      id: 'weapons', name: 'Waffen', icon: '⚔️', color: '#dfe5ea',
      description: 'Präzise Schläge, schnelle Klinge und Hinrichtungen.',
      tiers: [
        [
          { id: 'wa_swordArt', name: 'Schwertkunst', icon: '🗡️', text: '+{v} % Schaden', valuePerPoint: 2, perPoint: { stats: { damage: 0.02 } } },
          { id: 'wa_quickBlade', name: 'Schnelle Klinge', icon: '⏩', text: '+{v} % Angriffsgeschwindigkeit', valuePerPoint: 2, perPoint: { stats: { attackSpeed: 0.02 } } },
        ],
        [
          {
            id: 'wa_deepWounds', name: 'Tiefe Wunden', icon: '🩸',
            text: 'Kritische Treffer verursachen Blutung (10/s für 3 s, wächst mit deinem Schaden).',
            effects: [{ on: 'crit', do: { type: 'status', effects: { bleed: { dps: 10, duration: 3 } } } }],
          },
          {
            id: 'wa_parry', name: 'Parade', icon: '🛡️',
            text: 'Alle 6 s wird ein Treffer abgewehrt und mit einem Gegenschlag beantwortet (60 Schaden im Umkreis).',
            effects: [{ on: 'damaged', cooldown: 6, do: [{ type: 'block', text: 'Pariert!' }, { type: 'nova', radius: 130, damage: 60, knockback: 320, color: '#dfe5ea' }] }],
          },
          {
            id: 'wa_momentum', name: 'Schwungmasse', icon: '🌀',
            text: 'Jeder Treffer in Folge gibt +5 % Schaden (bis +25 %). Nach 2 s ohne Treffer ist der Schwung weg.',
            stacks: { on: 'hit', max: 5, decay: 2, perStack: { damage: 0.05 } },
          },
        ],
        [
          { id: 'wa_precision', name: 'Präzision', icon: '🎯', text: '+{v} % Krit-Chance', valuePerPoint: 2, perPoint: { stats: { critChance: 0.02 } } },
          { id: 'wa_longBlade', name: 'Lange Klinge', icon: '📏', text: '+{v} % Schlagreichweite', valuePerPoint: 4, perPoint: { abilityMods: [{ target: '@melee', mult: { range: 0.04 } }] } },
        ],
        [
          { id: 'wa_headsman', name: 'Henker', icon: '☠️', text: 'Hinrichtung wirkt 10 % früher (bei 10 % mehr Restleben).', abilityMods: [{ target: 'execute', add: { executeThreshold: 0.1 } }] },
          { id: 'wa_bladeStorm', name: 'Klingensturm', icon: '🌪️', text: 'Wirbelwind zieht Gegner leicht zu dir heran.', abilityMods: [{ target: 'whirlwind', add: { pull: 120 } }] },
          { id: 'wa_chainStrike', name: 'Kettenhieb', icon: '⚔️', text: 'Doppelschlag schlägt einmal mehr zu.', abilityMods: [{ target: 'doubleStrike', add: { hits: 1 } }] },
        ],
        [
          { id: 'wa_warcraft', name: 'Kriegskunst', icon: '💢', text: '+{v} % Krit-Schaden', valuePerPoint: 4, perPoint: { stats: { critDamage: 0.04 } } },
          { id: 'wa_weaponMaster', name: 'Waffenmeister', icon: '🏅', text: '+{v} % Fähigkeitsschaden', valuePerPoint: 3, perPoint: { stats: { abilityDamage: 0.03 } } },
        ],
        [
          {
            id: 'wa_bladeWave', name: 'Klingenwelle', icon: '🌊',
            text: 'Jeder 3. Normalangriff schleudert eine Klingenwelle 400 px weit, die alle Gegner auf ihrem Weg trifft (150 % Angriffsschaden).',
            effects: [{ on: 'basicAttack', every: 3, do: { type: 'projectile', ofBasic: 1.5, spec: { kind: 'bladeWave', speed: 700, radius: 16, range: 400, pierce: -1 } } }],
          },
          {
            id: 'wa_conquest', name: 'Siegeszug', icon: '🏆',
            text: 'Jeder besiegte Gegner verkürzt alle Abklingzeiten um 1 s (höchstens 3 s pro Sekunde).',
            effects: [{ on: 'kill', capPerSecond: 3, do: { type: 'reduceCooldowns', seconds: 1 } }],
          },
          {
            id: 'wa_duelist', name: 'Duellant', icon: '🤺',
            text: '+40 % Schaden gegen Elite-Gegner, Mini-Bosse und Bosse, aber −15 % gegen alle anderen.',
            damageMods: [
              { if: { categories: ['elite', 'miniboss', 'boss'] }, mult: 1.4 },
              { if: { categories: ['normal', 'fast', 'strong', 'ranged', 'magic'] }, mult: 0.85 },
            ],
          },
        ],
      ],
    },
  ];

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  // Bäume weiterer Klassen folgen in den Etappen 0.2-C/D (Daten nach demselben Schema).
  const byClass = { warrior };

  // Nachschlagetabelle: Talent-id → { talent, tree, tierIndex, classId }
  const byId = {};
  for (const classId of Object.keys(byClass)) {
    for (const tree of byClass[classId]) {
      tree.tiers.forEach((list, tierIndex) => {
        for (const t of list) byId[t.id] = { talent: t, tree, tierIndex, classId };
      });
    }
  }

  G.talentData = deepFreeze({
    points: { perLevels: 3, maxFromLevel: 24, max: 30, bossIds: ['forestSpirit', 'demonDragon', 'frostGiant', 'boneKing', 'crystalWarden', 'mimoGuardian'] },
    tiers,
    pages: 2, // Talentseiten pro Klasse (weitere Seiten später z. B. über die Klassen-Meisterschaft)
    byClass,
    byId,
  });
})();
