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
//                slowImmune, poisonImmune, poisonSlow, abilityDamage, explosionDamage, trapDamage, <element>Damage (fireDamage …),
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

  // Kurzschreibweise für Punkte-Talente (E1/E3/E5): Wert pro Punkt in perPoint, {v} im Text
  const P = (id, name, icon, text, valuePerPoint, perPoint) => ({ id, name, icon, text, valuePerPoint, perPoint });
  const stat = (key, value) => ({ stats: { [key]: value } });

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
    {
      id: 'protection', name: 'Schutz', icon: '🛡️', color: '#6fa8ff',
      description: 'Rüstung, Leben und Gegenwehr – wer dich trifft, bereut es.',
      tiers: [
        [
          P('wp_ironSkin', 'Eisenhaut', '🪨', '+{v} Rüstung', 1.5, stat('armor', 1.5)),
          P('wp_endurance', 'Ausdauer', '❤️', '+{v} % Leben', 3, stat('hp', 0.03)),
        ],
        [
          {
            id: 'wp_thorns', name: 'Dornenpanzer', icon: '🌵',
            text: 'Wirft 15 % des erlittenen Nahkampfschadens auf den Angreifer zurück.',
            effects: [{ on: 'hurt', do: { type: 'damage', ofHit: 0.15 } }],
          },
          {
            id: 'wp_secondWind', name: 'Zweiter Atem', icon: '💨',
            text: '1× pro Welle: Fällst du unter 30 % Leben, heilst du sofort 25 %.',
            effects: [{ on: 'hpBelow', threshold: 0.3, oncePerWave: true, do: [{ type: 'heal', fraction: 0.25 }, { type: 'text', text: 'Zweiter Atem!' }] }],
          },
          {
            id: 'wp_bulwark', name: 'Bollwerk', icon: '🏰',
            text: 'Stehst du 1 s still, erleidest du 15 % weniger Schaden.',
            conditional: [{ if: { standing: 1 }, stats: { damageTaken: -0.15 } }],
          },
        ],
        [
          P('wp_retort', 'Gegenwehr', '⚡', '+{v} % Schaden für 3 s nach einem erlittenen Treffer', 3, { conditional: [{ if: { hurtWithin: 3 }, stats: { damage: 0.03 } }] }),
          P('wp_fortress', 'Festung', '🏯', '+{v} % erhaltene Heilung', 4, stat('healingReceived', 0.04)),
        ],
        [
          { id: 'wp_steadfast', name: 'Unerschütterlich', icon: '🗿', text: 'Du bist immun gegen Verlangsamung.', stats: { slowImmune: 1 } },
          {
            id: 'wp_shieldBash', name: 'Schildstoß', icon: '💥',
            text: 'Schildwall stößt Gegner um dich zurück und betäubt sie 1 s.',
            effects: [{ on: 'cast', if: { ability: 'shieldWall' }, do: { type: 'nova', radius: 150, damage: 20, knockback: 500, effects: { stun: { duration: 1 } }, color: '#6fa8ff' } }],
          },
          { id: 'wp_ironWill', name: 'Eiserner Wille', icon: '⏳', text: 'Schildwall hält 2 s länger.', abilityMods: [{ target: 'shieldWall', add: { duration: 2 } }] },
        ],
        [
          P('wp_regen', 'Regeneration', '💚', '+{v} % max. Leben pro Sekunde', 0.2, stat('hpRegen', 0.002)),
          P('wp_steelSkin', 'Stahlhaut', '⛓️', '−{v} % erlittener Schaden', 1, stat('damageTaken', -0.01)),
        ],
        [
          {
            id: 'wp_retribution', name: 'Vergeltung', icon: '🌀',
            text: '20 % des erlittenen Schadens laden einen Schild auf. 3 s nach dem letzten Treffer entlädt sich die gesammelte Kraft als Schockwelle (300 % davon als Schaden).',
            effects: [{ on: 'hurt', do: { type: 'shield', ofHit: 0.2, stack: true, maxFraction: 0.4, duration: 3 } }],
            meters: [{ id: 'retribution', hidden: true, max: 1e9, gain: { on: 'hurt', ofDamage: 0.2 }, timeout: 3, onTimeout: { type: 'nova', radius: 180, fromValue: 3, knockback: 300, color: '#6fa8ff' } }],
          },
          {
            id: 'wp_unbroken', name: 'Unbeugsam', icon: '🦾',
            text: '1× pro Welle: Tödlicher Schaden lässt dich 4 s mit mindestens 1 Leben weiterkämpfen. Kills in dieser Zeit heilen 10 %.',
            effects: [
              { on: 'lethal', oncePerWave: true, do: [{ type: 'undying', duration: 4, text: 'Unbeugsam!' }, { type: 'buff', id: 'unbroken', stats: {}, duration: 4 }] },
              { on: 'kill', if: { buff: 'unbroken' }, do: { type: 'heal', fraction: 0.1 } },
            ],
          },
          {
            id: 'wp_armorStrike', name: 'Rüstungsschlag', icon: '🔨',
            text: '+0,5 % Schaden pro Rüstungspunkt (höchstens +60 %), aber −10 % Angriffsgeschwindigkeit.',
            stats: { attackSpeed: -0.1 },
            conditional: [{ stats: { damage: 0.005 }, scale: { by: 'armor', per: 1, max: 120 } }],
          },
        ],
      ],
    },
    {
      id: 'berserker', name: 'Berserker', icon: '😡', color: '#ff4a3a',
      description: 'Rasende Angriffe, Blutungen und Lebensraub – je wilder, desto stärker.',
      tiers: [
        [
          P('wb_rage', 'Wut', '💢', '+{v} % Schaden', 2, stat('damage', 0.02)),
          P('wb_frenzy', 'Raserei', '⏩', '+{v} % Angriffsgeschwindigkeit', 2, stat('attackSpeed', 0.02)),
        ],
        [
          { id: 'wb_bloodRush', name: 'Blutrausch', icon: '🩸', text: 'Jeder besiegte Gegner heilt dich um 3 % Leben.', effects: [{ on: 'kill', do: { type: 'heal', fraction: 0.03 } }] },
          { id: 'wb_wildCharge', name: 'Wilder Ansturm', icon: '⤴️', text: 'Sprungschlag: −2 s Abklingzeit.', abilityMods: [{ target: 'leapStrike', add: { cooldown: -2 } }] },
          { id: 'wb_reckless', name: 'Rücksichtslos', icon: '🔥', text: '+15 % Schaden, aber +10 % erlittener Schaden.', stats: { damage: 0.15, damageTaken: 0.1 } },
        ],
        [
          P('wb_lifesteal', 'Lebensraub', '🧛', '+{v} % Lebensraub', 1, stat('lifesteal', 0.01)),
          P('wb_huntRush', 'Jagdrausch', '🏃', '+{v} % Bewegung für 3 s nach einem Kill', 3, { conditional: [{ if: { killWithin: 3 }, stats: { moveSpeed: 0.03 } }] }),
        ],
        [
          {
            id: 'wb_deathWish', name: 'Todesmut', icon: '💀',
            text: '+4 % Schaden je 10 % fehlendem Leben.',
            conditional: [{ stats: { damage: 0.04 }, scale: { by: 'missingHp', per: 0.1, max: 10 } }],
          },
          {
            id: 'wb_unstoppable', name: 'Unaufhaltsam', icon: '🐂',
            text: 'Berserkerwut hält 2 s länger und macht dich währenddessen immun gegen Verlangsamung und Gift.',
            abilityMods: [{ target: 'berserk', add: { duration: 2 } }],
            conditional: [{ if: { buff: 'berserk' }, stats: { slowImmune: 1, poisonImmune: 1 } }],
          },
          {
            id: 'wb_warCry', name: 'Kriegsschrei', icon: '📢',
            text: 'Berserkerwut betäubt Gegner im Umkreis 0,8 s.',
            effects: [{ on: 'cast', if: { ability: 'berserk' }, do: { type: 'nova', radius: 170, effects: { stun: { duration: 0.8 } }, color: '#ff4a3a' } }],
          },
        ],
        [
          P('wb_carnage', 'Gemetzel', '🪓', '+{v} % Krit-Schaden', 4, stat('critDamage', 0.04)),
          P('wb_impetus', 'Ungestüm', '👟', '+{v} % Bewegung', 2, stat('moveSpeed', 0.02)),
        ],
        [
          {
            id: 'wb_bloodStorm', name: 'Blutsturm', icon: '🌪️',
            text: 'Blutungen stapeln sich bis 5×. Bei 5 Stapeln platzt das Ziel (Radius 90, 120 Schaden).',
            stats: { bleedStacks: 5 },
            effects: [{ on: 'statusApplied', if: { targetStacks: { status: 'bleed', min: 5 } }, do: [{ type: 'explode', radius: 90, damage: 120, color: '#c8141e' }, { type: 'clearStatus', status: 'bleed' }] }],
          },
          {
            id: 'wb_endlessRage', name: 'Endlose Wut', icon: '♾️',
            text: 'Jeder Kill während der Berserkerwut verlängert sie um 0,5 s (höchstens +9 s).',
            effects: [{ on: 'kill', if: { buff: 'berserk' }, do: { type: 'extendBuff', ability: 'berserk', seconds: 0.5, max: 9 } }],
          },
          {
            id: 'wb_frenziedBlades', name: 'Rasende Klingen', icon: '⚔️',
            text: '+5 % Angriffsgeschwindigkeit pro Treffer (bis +50 %). Nach 2 s ohne Treffer ist der Bonus weg.',
            stacks: { id: 'frenzy', label: 'Rasende Klingen', color: '#ff4a3a', on: 'hit', max: 10, decay: 2, perStack: { attackSpeed: 0.05 } },
          },
        ],
      ],
    },
  ];

  const mage = [
    {
      id: 'fire', name: 'Feuer', icon: '🔥', color: '#ff7a1a',
      description: 'Brennen, Explosionen und Meteore – alles brennt.',
      tiers: [
        [
          P('mf_glut', 'Glut', '🔥', '+{v} % Feuerschaden', 2, stat('fireDamage', 0.02)),
          P('mf_tinder', 'Zunder', '🪵', '+{v} % Brenndauer', 5, stat('burnDuration', 0.05)),
        ],
        [
          {
            id: 'mf_wildfire', name: 'Flächenbrand', icon: '💥',
            text: 'Brennende Gegner explodieren beim Tod (Radius 70, 30 Schaden) und setzen Umstehende in Brand.',
            effects: [{ on: 'enemyDeath', if: { targetStatus: 'burn' }, do: { type: 'explode', radius: 70, damage: 30, element: 'fire', effects: { burn: { dps: 6, duration: 2 } }, color: '#ff7a1a' } }],
          },
          {
            id: 'mf_heatShield', name: 'Hitzeschild', icon: '🛡️',
            text: '−8 % erlittener Schaden, solange ein brennender Gegner in 200 px ist.',
            conditional: [{ if: { enemiesNear: { radius: 200, status: 'burn', min: 1 } }, stats: { damageTaken: -0.08 } }],
          },
          {
            id: 'mf_flameTrail', name: 'Flammenspur', icon: '🛤️',
            text: 'Feuerbälle hinterlassen eine Spur aus brennendem Boden (2 s).',
            abilityMods: [{ target: 'fireball', add: { trail: { every: 70, zone: { radius: 35, duration: 2, interval: 0.5, damage: 6, element: 'fire', effects: { burn: { dps: 6, duration: 2 } }, visual: 'fire', color: '#ff7a1a' } } } }],
          },
        ],
        [
          P('mf_scorch', 'Sengende Hitze', '☀️', '+{v} % Krit-Chance gegen Brennende', 3, { critMods: [{ if: { targetStatus: 'burn' }, add: 0.03 }] }),
          P('mf_conflag', 'Feuersbrunst', '💢', '+{v} % Explosionsradius deiner Feuerzauber', 4, { abilityMods: [{ target: '@element:fire', mult: { splashRadius: 0.04, radius: 0.04 } }] }),
        ],
        [
          {
            id: 'mf_phoenix', name: 'Phönixfeder', icon: '🪶',
            text: '1× pro Welle: Ein tödlicher Treffer belebt dich mit 30 % Leben wieder und löst eine Feuernova aus.',
            effects: [{ on: 'lethal', oncePerWave: true, do: [{ type: 'revive', hp: 0.3, invuln: 1, text: 'Phönixfeder!' }, { type: 'nova', radius: 160, damage: 80, element: 'fire', effects: { burn: { dps: 10, duration: 3 } }, color: '#ff7a1a' }] }],
          },
          {
            id: 'mf_blazingFury', name: 'Lodernde Wut', icon: '😤',
            text: '+1 % Schaden je brennendem Gegner in der Nähe (höchstens +15 %).',
            conditional: [{ stats: { damage: 0.01 }, scale: { by: 'enemiesWith', status: 'burn', radius: 700, per: 1, max: 15 } }],
          },
          {
            id: 'mf_starfall', name: 'Sternenfall', icon: '☄️',
            text: 'Meteor: −2 s Abklingzeit, der Einschlag hinterlässt 3 s Lava.',
            abilityMods: [{ target: 'meteor', add: { cooldown: -2 } }],
            effects: [{ on: 'cast', if: { ability: 'meteor' }, do: { type: 'zone', at: 'aim', delay: 0.9, radius: 80, duration: 3, interval: 0.5, damage: 10, element: 'fire', effects: { burn: { dps: 8, duration: 2 } }, visual: 'fire', color: '#ff5a2a' } }],
          },
        ],
        [
          P('mf_inferno', 'Inferno', '🌋', '+{v} % Brennschaden', 3, stat('burnDamage', 0.03)),
          P('mf_ashes', 'Asche zu Asche', '⚱️', '+{v} % Schaden gegen Gegner unter 50 % Leben', 2, { damageMods: [{ if: { targetHpBelow: 0.5 }, mult: 1.02 }] }),
        ],
        [
          {
            id: 'mf_splinter', name: 'Splitterfeuer', icon: '✴️',
            text: 'Feuerbälle teilen sich beim Aufprall in 3 Splitter (je 35 % Schaden, setzen in Brand).',
            abilityMods: [{ target: 'fireball', add: { onImpact: { type: 'projectiles', count: 3, damage: 0.35, element: 'fire', spec: { kind: 'fireball', speed: 480, radius: 7, range: 200, effects: { burn: { dps: 5, duration: 2 } } } } } }],
          },
          {
            id: 'mf_emberCore', name: 'Glutkern', icon: '🔴',
            text: 'Brennen stapelt sich bis 5×. Bei 5 Stapeln explodiert das Ziel (Radius 90, 150 Schaden).',
            stats: { burnStacks: 5 },
            effects: [{ on: 'statusApplied', if: { targetStacks: { status: 'burn', min: 5 } }, do: [{ type: 'explode', radius: 90, damage: 150, element: 'fire', color: '#ff3a1a' }, { type: 'clearStatus', status: 'burn' }] }],
          },
          {
            id: 'mf_sunHeart', name: 'Sonnenherz', icon: '🌞',
            text: 'Alle 10 s: Dein nächster Zauber kostet kein Mana und macht doppelten Schaden.',
            effects: [{ on: 'interval', every: 10, do: { type: 'empower', damageMult: 2, free: true, text: 'Sonnenherz bereit' } }],
          },
        ],
      ],
    },
    {
      id: 'frost', name: 'Frost', icon: '❄️', color: '#6fc3ff',
      description: 'Verlangsamen, Einfrieren, Zersplittern – und dabei kühl bleiben.',
      tiers: [
        [
          P('mi_chill', 'Klirrende Kälte', '🥶', '+{v} % Verlangsamungsdauer', 4, stat('slowDuration', 0.04)),
          P('mi_iceSkin', 'Eishaut', '🧊', '+{v} Rüstung', 1, stat('armor', 1)),
        ],
        [
          { id: 'mi_shatter', name: 'Splitterfrost', icon: '💎', text: 'Eingefrorene Gegner erleiden +20 % Schaden.', damageMods: [{ if: { targetStatus: 'frozen' }, mult: 1.2 }] },
          {
            id: 'mi_frostArmor', name: 'Frostpanzer', icon: '🛡️',
            text: 'Gegner, die dich im Nahkampf treffen, werden 2 s um 40 % verlangsamt.',
            effects: [{ on: 'hurt', do: { type: 'status', element: 'ice', effects: { slow: { factor: 0.6, duration: 2 } } } }],
          },
          {
            id: 'mi_iceTomb', name: 'Eisgrab', icon: '⚰️',
            text: 'Fällst du unter 25 % Leben, frierst du dich 2 s unverwundbar ein (60 s Abklingzeit).',
            effects: [{ on: 'hpBelow', threshold: 0.25, cooldown: 60, do: { type: 'invulnerable', duration: 2, root: true, text: 'Eisgrab!' } }],
          },
        ],
        [
          P('mi_permafrost', 'Permafrost', '🌨️', '+{v} % Schaden gegen Verlangsamte', 3, { damageMods: [{ if: { targetStatus: 'slow' }, mult: 1.03 }] }),
          P('mi_clarity', 'Klarheit', '💧', '+{v} % max. Mana', 3, stat('mana', 0.03)),
        ],
        [
          {
            id: 'mi_glacier', name: 'Gletscherpfad', icon: '🏔️',
            text: 'Eisnova hinterlässt 3 s eine Eisfläche, die Gegner verlangsamt.',
            effects: [{ on: 'cast', if: { ability: 'iceNova' }, do: { type: 'zone', at: 'player', radius: 150, duration: 3, interval: 0.5, damage: 4, element: 'ice', effects: { slow: { factor: 0.5, duration: 1 } }, visual: 'ice', color: '#9fe0ff' } }],
          },
          { id: 'mi_frostbite', name: 'Frostbiss', icon: '🦷', text: 'Normalangriffe verlangsamen 1 s um 20 %.', abilityMods: [{ target: '@basic', add: { effects: { slow: { factor: 0.8, duration: 1 } } } }] },
          {
            id: 'mi_iceShards', name: 'Eissplitter', icon: '❄️',
            text: 'Eingefrorene Gegner zersplittern beim Tod und treffen Umstehende (Radius 90, 60 Schaden).',
            effects: [{ on: 'enemyDeath', if: { targetStatus: 'frozen' }, do: { type: 'explode', radius: 90, damage: 60, element: 'ice', color: '#9fe0ff' } }],
          },
        ],
        [
          P('mi_winterCore', 'Winterkern', '⏳', '−{v} % Abklingzeiten', 2, stat('cooldown', 0.02)),
          P('mi_frostBlood', 'Frostblut', '❤️', '+{v} % Leben', 3, stat('hp', 0.03)),
        ],
        [
          {
            id: 'mi_frostEcho', name: 'Frostecho', icon: '🔔',
            text: 'Jeder 4. Treffer löst am Ziel eine kleine Eisnova aus (Radius 90, 25 Schaden, verlangsamt; höchstens 3 pro Sekunde).',
            effects: [{ on: 'hit', every: 4, capPerSecond: 3, do: { type: 'nova', at: 'target', radius: 90, damage: 25, element: 'ice', effects: { slow: { factor: 0.6, duration: 1.5 } }, color: '#9fe0ff' } }],
          },
          {
            id: 'mi_zeroPoint', name: 'Nullpunkt', icon: '🌡️',
            text: 'Wird ein Gegner innerhalb von 4 s 3-mal verlangsamt, friert er 1,5 s ein.',
            effects: [{ on: 'statusApplied', perTarget: { status: 'slow', count: 3, window: 4 }, do: { type: 'status', effects: { stun: { duration: 1.5, freeze: true } } } }],
          },
          {
            id: 'mi_winterStorm', name: 'Wintersturm', icon: '🌨️',
            text: 'Neue Fähigkeit: ein Frostwirbel um dich (Radius 120), der schadet und verlangsamt. Ein- und ausschaltbar, kostet 3 Mana pro Sekunde.',
            grants: 'winterStorm',
          },
        ],
      ],
    },
    {
      id: 'arcane', name: 'Arkan', icon: '✨', color: '#d18bff',
      description: 'Mana, Krits und Zeit – reine Zauberkunst.',
      tiers: [
        [
          P('ma_power', 'Arkane Macht', '🔮', '+{v} % Magieschaden', 2, stat('damage', 0.02)),
          P('ma_flow', 'Manafluss', '💧', '+{v} % Manaregeneration', 4, stat('manaRegen', 0.04)),
        ],
        [
          { id: 'ma_echo', name: 'Arkanes Echo', icon: '🔁', text: '15 % Chance: Eine Schadensfähigkeit wird kostenlos mit 50 % Schaden wiederholt.', effects: [{ on: 'cast', if: { chance: 0.15 }, do: { type: 'recast', damageMult: 0.5 } }] },
          { id: 'ma_manaShield', name: 'Manaschild', icon: '🔷', text: '20 % des erlittenen Schadens werden von deinem Mana abgezogen.', stats: { manaShield: 0.2 } },
          { id: 'ma_timeRift', name: 'Zeitriss', icon: '⌛', text: 'Jeder kritische Treffer verkürzt alle Abklingzeiten um 0,3 s (höchstens 1,2 s pro Sekunde).', effects: [{ on: 'crit', capPerSecond: 4, do: { type: 'reduceCooldowns', seconds: 0.3 } }] },
        ],
        [
          P('ma_focus', 'Fokus', '🎯', '+{v} % Krit-Chance', 2, stat('critChance', 0.02)),
          P('ma_reach', 'Weite', '📡', '+{v} % Reichweite und Geschossgeschwindigkeit', 4, { abilityMods: [{ target: '@all', mult: { range: 0.04, speed: 0.04, length: 0.04 } }, { target: '@basic', mult: { 'projectile.range': 0.04, 'projectile.speed': 0.04 } }] }),
        ],
        [
          { id: 'ma_phase', name: 'Phasensprung', icon: '💫', text: 'Neue Fähigkeit: Teleport zur Mausposition (220 weit, 8 s Abklingzeit).', grants: 'phaseJump' },
          { id: 'ma_gravity', name: 'Schwerkraftbrunnen', icon: '🌀', text: 'Schwarzes Loch: +30 % Radius und Zugkraft.', abilityMods: [{ target: 'blackHole', mult: { radius: 0.3, pull: 0.3 } }] },
          { id: 'ma_overload', name: 'Überladung', icon: '⚡', text: '+20 % Schaden, solange dein Mana über 80 % liegt.', conditional: [{ if: { manaAbove: 0.8 }, stats: { damage: 0.2 } }] },
        ],
        [
          P('ma_precision', 'Arkane Präzision', '💠', '+{v} % Krit-Schaden', 5, stat('critDamage', 0.05)),
          P('ma_calm', 'Ruhe', '🧘', '−{v} % Manakosten', 2, stat('manaCost', 0.02)),
        ],
        [
          {
            id: 'ma_cascade', name: 'Arkane Kaskade', icon: '🌠',
            text: 'Jede 5. Fähigkeit feuert 5 zielsuchende Arkangeschosse (je 40 Schaden).',
            effects: [{ on: 'cast', every: 5, do: { type: 'projectile', count: 5, spread: 70, damage: 40, element: 'arcane', spec: { kind: 'magicBolt', speed: 520, radius: 6, range: 900, homing: 5 } } }],
          },
          {
            id: 'ma_manaBurn', name: 'Manabrand', icon: '🔥',
            text: 'Zauber kosten doppelt so viel Mana, dafür bis zu +60 % Schaden – je voller dein Mana, desto mehr.',
            stats: { manaCost: -1 },
            conditional: [{ stats: { damage: 0.6 }, scale: { by: 'manaFill', per: 1, max: 1 } }],
          },
          {
            id: 'ma_timeWarp', name: 'Zeitkrümmung', icon: '🕰️',
            text: 'Alle 20 s: Alle Gegner werden 2 s um 50 % verlangsamt (Bosse 25 %), und deine Abklingzeiten laufen 2 s lang 1,5-mal so schnell.',
            effects: [{ on: 'interval', every: 20, do: [{ type: 'statusAll', effects: { slow: { factor: 0.5, duration: 2 } } }, { type: 'buff', id: 'timeWarp', stats: { cooldownRate: 0.5 }, duration: 2 }, { type: 'text', text: 'Zeitkrümmung!' }] }],
          },
        ],
      ],
    },
  ];

  const ranger = [
    {
      id: 'marksman', name: 'Treffsicherheit', icon: '🎯', color: '#ffd23f',
      description: 'Krits, Durchschlag und Meisterschüsse aus sicherer Entfernung.',
      tiers: [
        [
          P('rm_eagle', 'Adlerauge', '🦅', '+{v} % Krit-Chance', 2, stat('critChance', 0.02)),
          P('rm_draw', 'Zugkraft', '🏹', '+{v} % Schaden', 2, stat('damage', 0.02)),
        ],
        [
          { id: 'rm_weakSpot', name: 'Schwachstelle', icon: '🎯', text: 'Kritische Treffer markieren das Ziel 3 s: Es erleidet +10 % Schaden.', effects: [{ on: 'crit', do: { type: 'mark', id: 'weakSpot', duration: 3, taken: 1.1, color: '#ffd23f' } }] },
          { id: 'rm_steadyHand', name: 'Ruhige Hand', icon: '✋', text: 'Stehst du 1 s still, hast du +15 % Krit-Chance.', conditional: [{ if: { standing: 1 }, stats: { critChance: 0.15 } }] },
          {
            id: 'rm_ricochet', name: 'Querschläger', icon: '↪️',
            text: 'Tötet ein Pfeil einen Gegner, springt ein Pfeil zum nächsten Gegner weiter (60 % Schaden).',
            effects: [{ on: 'kill', if: { source: ['basic', 'ability'] }, do: { type: 'projectile', from: 'target', aim: 'nearest', range: 450, ofHit: 0.6, spec: { kind: 'arrow', speed: 900, radius: 4, range: 480 } } }],
          },
        ],
        [
          P('rm_deadly', 'Tödlich', '💀', '+{v} % Krit-Schaden', 5, stat('critDamage', 0.05)),
          P('rm_longShot', 'Weitschuss', '📏', '+{v} % Reichweite', 4, { abilityMods: [{ target: '@all', mult: { range: 0.04 } }, { target: '@basic', mult: { 'projectile.range': 0.04 } }] }),
        ],
        [
          { id: 'rm_sniper', name: 'Scharfschütze', icon: '🔭', text: 'Präzisionsschuss: −3 s Abklingzeit.', abilityMods: [{ target: 'preciseShot', add: { cooldown: -3 } }] },
          { id: 'rm_pierce', name: 'Durchschlag', icon: '➹', text: 'Alle Pfeile durchbohren einen Gegner mehr.', abilityMods: [{ target: '@projectile', add: { pierce: 1 } }, { target: '@basic', add: { projectile: { pierce: 1 } } }] },
          {
            id: 'rm_bounty', name: 'Kopfgeld', icon: '💰',
            text: 'Stirbt ein Elite-Gegner, Mini-Boss oder Boss, hast du 10 s +20 % Krit-Chance.',
            effects: [{ on: 'enemyDeath', if: { categories: ['elite', 'miniboss', 'boss'] }, do: { type: 'buff', id: 'bounty', stats: { critChance: 0.2 }, duration: 10 } }],
          },
        ],
        [
          P('rm_concentration', 'Konzentration', '🧠', '+{v} % Angriffsgeschwindigkeit', 2, stat('attackSpeed', 0.02)),
          P('rm_coldBlood', 'Kaltblütig', '🧊', '+{v} % Krit-Chance', 2, stat('critChance', 0.02)),
        ],
        [
          {
            id: 'rm_deadlyStreak', name: 'Tödliche Serie', icon: '🔥',
            text: 'Jeder kritische Treffer gibt +6 % Krit-Schaden (bis zu 8-mal). Ein Treffer ohne Krit beendet die Serie.',
            stacks: { id: 'streak', label: 'Serie', color: '#ffd23f', on: 'crit', max: 8, perStack: { critDamage: 0.06 }, resetOn: 'nonCrit' },
          },
          {
            id: 'rm_stormQuiver', name: 'Sturmköcher', icon: '🌬️',
            text: 'Jeder 5. Normalangriff feuert zusätzlich einen Fächer aus 5 Pfeilen (je 60 % Schaden).',
            effects: [{ on: 'basicAttack', every: 5, do: { type: 'projectile', count: 5, spread: 40, ofBasic: 0.6, spec: { kind: 'arrow', speed: 900, radius: 4, range: 800 } } }],
          },
          {
            id: 'rm_masterShot', name: 'Meisterschuss', icon: '🌟',
            text: 'Jeder 10. Normalangriff feuert zusätzlich einen Meisterschuss: garantiert kritisch, +200 % Krit-Schaden, durchbohrt alle Gegner.',
            effects: [{ on: 'basicAttack', every: 10, do: { type: 'projectile', ofBasic: 1, spec: { kind: 'preciseArrow', speed: 1500, radius: 6, range: 1300, pierce: -1, guaranteedCrit: true, extraCritMult: 2 } } }],
          },
        ],
      ],
    },
    {
      id: 'trapper', name: 'Fallensteller', icon: '🪤', color: '#7ddc3a',
      description: 'Gift, Fallen und Explosionen – das Schlachtfeld gehört dir.',
      tiers: [
        [
          P('rt_poisoner', 'Giftmischer', '🧪', '+{v} % Giftschaden', 4, stat('poisonDamage', 0.04)),
          P('rt_charge', 'Sprengsatz', '🧨', '+{v} % Explosionsradius', 4, { abilityMods: [{ target: '@all', mult: { splashRadius: 0.04 } }] }),
        ],
        [
          {
            id: 'rt_beartrap', name: 'Fangeisen', icon: '🪤',
            text: 'Schattenrolle hinterlässt am Startpunkt eine Falle, die Gegner 1,5 s festhält (höchstens 3 Fallen).',
            effects: [{ on: 'cast', if: { ability: 'shadowRoll' }, do: { type: 'trap', kind: 'beartrap', at: 'player', radius: 45, damage: 15, effects: { slow: { factor: 0.05, duration: 1.5 } }, arm: 0.3, life: 15, max: 3, color: '#c9a26a' } }],
          },
          {
            id: 'rt_poisonCloud', name: 'Giftnebel', icon: '☁️',
            text: 'Giftpfeile hinterlassen beim Aufprall eine Giftwolke (3 s).',
            abilityMods: [{ target: 'poisonArrow', add: { onImpact: { type: 'zone', at: 'point', radius: 70, duration: 3, interval: 0.5, damage: 4, element: 'poison', effects: { poison: { dps: 8, duration: 2 } }, visual: 'poison', color: '#7ddc3a' } } }],
          },
          {
            id: 'rt_shrapnel', name: 'Splitterladung', icon: '💥',
            text: 'Explosionspfeile streuen beim Aufprall 4 Splitter (je 35 % Schaden).',
            abilityMods: [{ target: 'explosiveArrow', add: { onImpact: { type: 'projectiles', count: 4, damage: 0.35, spec: { kind: 'arrow', speed: 700, radius: 4, range: 180 } } } }],
          },
        ],
        [
          P('rt_paralytic', 'Lähmgift', '🐌', 'Gift verlangsamt zusätzlich um {v} %', 3, stat('poisonSlow', 0.03)),
          P('rt_blaster', 'Sprengmeister', '💣', '+{v} % Explosionsschaden', 3, stat('explosionDamage', 0.03)),
        ],
        [
          {
            id: 'rt_minefield', name: 'Minenfeld', icon: '💣',
            text: 'Alle 4 s legst du eine Mine an deiner Position (höchstens 5). Sie explodiert bei Berührung (Radius 55, 60 Schaden).',
            effects: [{ on: 'interval', every: 4, do: { type: 'trap', kind: 'mine', at: 'player', radius: 55, damage: 60, arm: 0.8, life: 30, max: 5, color: '#ff7a3a' } }],
          },
          { id: 'rt_caustic', name: 'Ätzend', icon: '🧫', text: 'Vergiftete Gegner erleiden +10 % Schaden.', damageMods: [{ if: { targetStatus: 'poison' }, mult: 1.1 }] },
          {
            id: 'rt_net', name: 'Netzwurf', icon: '🕸️',
            text: 'Schattenrolle wirft ein Netz hinter dich, das Gegner 1 s festhält.',
            effects: [{ on: 'cast', if: { ability: 'shadowRoll' }, do: { type: 'zone', at: 'behind', radius: 90, duration: 1, interval: 0.5, damage: 2, effects: { slow: { factor: 0.05, duration: 1 } }, visual: 'net', color: '#b8a070' } }],
          },
        ],
        [
          P('rt_plague', 'Seuche', '☣️', '+{v} % Giftdauer', 5, stat('poisonDuration', 0.05)),
          P('rt_supply', 'Vorrat', '🎒', '−{v} % Abklingzeiten', 2, stat('cooldown', 0.02)),
        ],
        [
          {
            id: 'rt_chainReaction', name: 'Kettenreaktion', icon: '🎆',
            text: 'Gegner, die durch Explosionen sterben, explodieren selbst (Radius 80, 50 Schaden).',
            effects: [{ on: 'enemyDeath', if: { killedBySplash: true }, do: { type: 'explode', radius: 80, damage: 50, color: '#ff7a3a' } }],
          },
          {
            id: 'rt_plagueBringer', name: 'Pestbringer', icon: '🦠',
            text: 'Stirbt ein vergifteter Gegner, springt das Gift auf 2 Gegner in der Nähe über.',
            effects: [{ on: 'enemyDeath', if: { targetStatus: 'poison' }, do: { type: 'spreadStatus', status: 'poison', count: 2, radius: 200, duration: 4 } }],
          },
          {
            id: 'rt_trapMaster', name: 'Fallenmeister', icon: '🏆',
            text: 'Deine Fähigkeiten legen zusätzlich eine Falle am Zielort (höchstens 6), und alle Fallen machen 50 % mehr Schaden.',
            stats: { trapDamage: 0.5 },
            effects: [{ on: 'cast', do: { type: 'trap', kind: 'masterTrap', at: 'aim', radius: 50, damage: 40, effects: { slow: { factor: 0.3, duration: 1.5 } }, arm: 0.3, life: 15, max: 6, color: '#c9a26a' } }],
          },
        ],
      ],
    },
    {
      id: 'wild', name: 'Wildnis', icon: '🌿', color: '#a7d98c',
      description: 'Beweglichkeit, Elemente und die Kraft der Natur.',
      tiers: [
        [
          P('rw_light', 'Leichtfuß', '🍃', '+{v} % Bewegung', 2, stat('moveSpeed', 0.02)),
          P('rw_leather', 'Zähes Leder', '🦌', '+{v} % Leben', 3, stat('hp', 0.03)),
        ],
        [
          { id: 'rw_windrunner', name: 'Windläufer', icon: '💨', text: 'Nach der Schattenrolle hast du 2 s +30 % Bewegung.', effects: [{ on: 'cast', if: { ability: 'shadowRoll' }, do: { type: 'buff', id: 'windrunner', stats: { moveSpeed: 0.3 }, duration: 2 } }] },
          { id: 'rw_herbalism', name: 'Kräuterkunde', icon: '🌱', text: 'Heilkugeln heilen 50 % mehr.', stats: { pickupHeal: 0.5 } },
          { id: 'rw_vines', name: 'Dornenranken', icon: '🌵', text: 'Pfeilhagel hält getroffene Gegner 1 s fest.', abilityMods: [{ target: 'arrowRain', add: { effects: { slow: { factor: 0.05, duration: 1 } } } }] },
        ],
        [
          P('rw_hunter', 'Jäger', '🐺', '+{v} % Schaden gegen Verlangsamte', 3, { damageMods: [{ if: { targetStatus: 'slow' }, mult: 1.03 }] }),
          P('rw_tracker', 'Fährtenleser', '👣', '+{v} % Aufsammelradius', 5, stat('pickupRadius', 0.05)),
        ],
        [
          {
            id: 'rw_gale', name: 'Sturmwind', icon: '🌪️',
            text: 'Schattenrolle schleudert Gegner um dich herum weg.',
            effects: [{ on: 'cast', if: { ability: 'shadowRoll' }, do: { type: 'nova', radius: 140, damage: 10, knockback: 550, color: '#a7d98c' } }],
          },
          {
            id: 'rw_icicle', name: 'Eiszapfen', icon: '🧊',
            text: 'Frostpfeile frieren Getroffene immer 1 s ein, und eingefrorene Gegner erleiden +15 % Schaden.',
            abilityMods: [{ target: 'frostArrow', add: { effects: { stun: { duration: 1, freeze: true } } } }],
            damageMods: [{ if: { targetStatus: 'frozen' }, mult: 1.15 }],
          },
          { id: 'rw_wildHeart', name: 'Wildes Herz', icon: '💚', text: 'Begleiter verursachen 25 % mehr Schaden.', stats: { companionDamage: 0.25 } },
        ],
        [
          P('rw_elemental', 'Elementarpfeile', '🌈', '+{v} % Schaden gegen Gegner mit Brennen, Gift oder Verlangsamung', 3, { damageMods: [{ if: { targetStatus: ['burn', 'poison', 'slow'] }, mult: 1.03 }] }),
          P('rw_forestSpirit', 'Waldgeist', '🌳', '−{v} % Abklingzeiten', 2, stat('cooldown', 0.02)),
        ],
        [
          {
            id: 'rw_whirlwind', name: 'Wirbelsturm', icon: '🌀',
            text: 'Laufen lädt Windenergie. Ist sie voll, wird dein nächster Normalangriff zusätzlich ein Tornado-Pfeil (300 % Schaden, durchbohrt alle Gegner).',
            meters: [{ id: 'gale', label: 'Wind', color: '#a7d98c', max: 15, gain: { on: 'move', amount: 1 }, onFull: { type: 'buff', id: 'tornadoReady', stats: {}, duration: 60 } }],
            effects: [{ on: 'basicAttack', if: { buff: 'tornadoReady' }, do: [{ type: 'projectile', ofBasic: 3, spec: { kind: 'piercingArrow', speed: 700, radius: 16, range: 900, pierce: -1 } }, { type: 'removeBuff', id: 'tornadoReady' }] }],
          },
          {
            id: 'rw_elementQuiver', name: 'Elementarköcher', icon: '🏹',
            text: 'Normalangriffe setzen abwechselnd Brennen, Frost und Gift. Jeder 3. Treffer löst eine Elementarexplosion aus (Radius 90, 80 Schaden).',
            effects: [
              { on: 'hit', if: { source: 'basic' }, every: 3, offset: 2, do: { type: 'status', effects: { burn: { dps: 8, duration: 3 } } } },
              { on: 'hit', if: { source: 'basic' }, every: 3, offset: 1, do: { type: 'status', element: 'ice', effects: { slow: { factor: 0.6, duration: 2 } } } },
              { on: 'hit', if: { source: 'basic' }, every: 3, do: [{ type: 'status', effects: { poison: { dps: 8, duration: 3 } } }, { type: 'explode', at: 'target', radius: 90, damage: 80, color: '#c9ff8a' }] },
            ],
          },
          {
            id: 'rw_restless', name: 'Ruhelos', icon: '🏃',
            text: '+2 % Angriffsgeschwindigkeit pro Sekunde in Bewegung (bis +30 %). Stehenbleiben setzt den Bonus zurück.',
            stacks: { id: 'restless', label: 'Ruhelos', color: '#a7d98c', on: 'moving', max: 15, perStack: { attackSpeed: 0.02 }, resetOn: 'standing' },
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

  // Nekromant und Bestienzähmer folgen in Etappe 0.2-D (Daten nach demselben Schema).
  const byClass = { mage, warrior, ranger };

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
