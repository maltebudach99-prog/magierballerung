// Items: Seltenheiten, Werte, Grundgegenstände, MIMO-Unikate, Dropchancen (reine Daten).
// Logik: js/systems/itemGenerator.js, js/systems/inventory.js
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // Seltenheiten (Reihenfolge = Rang). MIMO ist die stärkste Stufe.
  const rarities = {
    normal: { id: 'normal', name: 'Normal', rank: 0, color: '#c9d1d9', statMult: 1.0, extraStats: [0, 1], sellBase: 4 },
    epic: { id: 'epic', name: 'Episch', rank: 1, color: '#b072ff', statMult: 1.4, extraStats: [2, 2], sellBase: 15 },
    legendary: { id: 'legendary', name: 'Legendär', rank: 2, color: '#ffb020', statMult: 1.9, extraStats: [3, 3], sellBase: 60, protected: true },
    mimo: { id: 'mimo', name: 'MIMO', rank: 3, color: '#ff7ad9', statMult: 2.8, extraStats: [0, 0], sellBase: 300, protected: true },
  };
  const rarityOrder = ['normal', 'epic', 'legendary', 'mimo'];

  // Werte. percent: Anzeige mit "%", base: Wert bei Gegenstandsstufe 1 (Normal),
  // max: Obergrenze pro Item, weight: Stärke pro Punkt (für Vergleich/Sortierung),
  // classes: nur für diese Klassen auswürfeln.
  const stats = {
    damage: { name: 'Schaden', percent: true, base: 4, max: 60, weight: 3 },
    magicDamage: { name: 'Magieschaden', percent: true, base: 5, max: 75, weight: 3, classes: ['mage', 'necromancer'] },
    attackSpeed: { name: 'Angriffsgeschwindigkeit', percent: true, base: 3, max: 35, weight: 3.5 },
    moveSpeed: { name: 'Bewegungsgeschwindigkeit', percent: true, base: 3, max: 25, weight: 2 },
    hp: { name: 'Lebenspunkte', percent: false, base: 12, max: 600, weight: 0.5 },
    armor: { name: 'Rüstung', percent: false, base: 2, max: 60, weight: 2 },
    critChance: { name: 'Krit-Chance', percent: true, base: 2, max: 20, weight: 4 },
    critDamage: { name: 'Krit-Schaden', percent: true, base: 8, max: 120, weight: 1 },
    mana: { name: 'Mana', percent: false, base: 10, max: 300, weight: 0.4, classes: ['mage', 'necromancer'] },
  };
  const statOrder = ['damage', 'magicDamage', 'attackSpeed', 'moveSpeed', 'hp', 'armor', 'critChance', 'critDamage', 'mana'];

  // Ausrüstungsplätze (Ring passt in Ring 1 und Ring 2)
  const slots = {
    weapon: { name: 'Waffe', icon: '⚔️', accepts: 'weapon' },
    helmet: { name: 'Helm', icon: '🪖', accepts: 'helmet' },
    armor: { name: 'Rüstung', icon: '🛡️', accepts: 'armor' },
    boots: { name: 'Schuhe', icon: '👢', accepts: 'boots' },
    amulet: { name: 'Amulett', icon: '📿', accepts: 'amulet' },
    ring1: { name: 'Ring 1', icon: '💍', accepts: 'ring' },
    ring2: { name: 'Ring 2', icon: '💍', accepts: 'ring' },
  };
  const slotOrder = ['weapon', 'helmet', 'armor', 'boots', 'amulet', 'ring1', 'ring2'];
  const typeNames = { weapon: 'Waffe', helmet: 'Helm', armor: 'Rüstung', boots: 'Schuhe', amulet: 'Amulett', ring: 'Ring' };
  const typeOrder = ['weapon', 'helmet', 'armor', 'boots', 'amulet', 'ring'];

  // Grundgegenstände. gender: m/f/n/p (für die Adjektivendung im Namen), main: Hauptwert,
  // classId: Waffe nur für diese Klasse.
  const bases = {
    // Waffen
    sword: { type: 'weapon', name: 'Schwert', gender: 'n', icon: '🗡️', main: 'damage', classId: 'warrior' },
    axe: { type: 'weapon', name: 'Axt', gender: 'f', icon: '🪓', main: 'damage', classId: 'warrior' },
    greatsword: { type: 'weapon', name: 'Zweihänder', gender: 'm', icon: '⚔️', main: 'critDamage', classId: 'warrior' },
    mace: { type: 'weapon', name: 'Streitkolben', gender: 'm', icon: '🔨', main: 'damage', classId: 'warrior' },
    bow: { type: 'weapon', name: 'Bogen', gender: 'm', icon: '🏹', main: 'damage', classId: 'ranger' },
    longbow: { type: 'weapon', name: 'Langbogen', gender: 'm', icon: '🎯', main: 'critChance', classId: 'ranger' },
    crossbow: { type: 'weapon', name: 'Armbrust', gender: 'f', icon: '🏹', main: 'attackSpeed', classId: 'ranger' },
    staff: { type: 'weapon', name: 'Stab', gender: 'm', icon: '🦯', main: 'magicDamage', classId: 'mage' },
    wand: { type: 'weapon', name: 'Zauberstab', gender: 'm', icon: '🪄', main: 'magicDamage', classId: 'mage' },
    orb: { type: 'weapon', name: 'Kristallkugel', gender: 'f', icon: '🔮', main: 'mana', classId: 'mage' },
    tome: { type: 'weapon', name: 'Zauberbuch', gender: 'n', icon: '📖', main: 'magicDamage', classId: 'mage' },
    shadowBlade: { type: 'weapon', name: 'Schattenklinge', gender: 'f', icon: '🔪', main: 'magicDamage', classId: 'necromancer' },
    boneStaff: { type: 'weapon', name: 'Knochenstab', gender: 'm', icon: '🦴', main: 'magicDamage', classId: 'necromancer' },
    skull: { type: 'weapon', name: 'Schädel', gender: 'm', icon: '💀', main: 'mana', classId: 'necromancer' },
    whip: { type: 'weapon', name: 'Peitsche', gender: 'f', icon: '〰️', main: 'damage', classId: 'beastmaster' },
    spear: { type: 'weapon', name: 'Speer', gender: 'm', icon: '📌', main: 'critChance', classId: 'beastmaster' },
    horn: { type: 'weapon', name: 'Horn', gender: 'n', icon: '📯', main: 'attackSpeed', classId: 'beastmaster' },
    // Helme
    helm: { type: 'helmet', name: 'Helm', gender: 'm', icon: '🪖', main: 'hp' },
    hood: { type: 'helmet', name: 'Kapuze', gender: 'f', icon: '🧢', main: 'critChance' },
    circlet: { type: 'helmet', name: 'Stirnreif', gender: 'm', icon: '👑', main: 'mana' },
    // Rüstungen
    plate: { type: 'armor', name: 'Brustpanzer', gender: 'm', icon: '🛡️', main: 'armor' },
    robe: { type: 'armor', name: 'Robe', gender: 'f', icon: '🥋', main: 'hp' },
    leather: { type: 'armor', name: 'Lederwams', gender: 'n', icon: '🦺', main: 'moveSpeed' },
    // Schuhe
    boots: { type: 'boots', name: 'Stiefel', gender: 'p', icon: '👢', main: 'moveSpeed' },
    sandals: { type: 'boots', name: 'Sandalen', gender: 'p', icon: '🩴', main: 'attackSpeed' },
    // Amulette
    amulet: { type: 'amulet', name: 'Amulett', gender: 'n', icon: '📿', main: 'critDamage' },
    talisman: { type: 'amulet', name: 'Talisman', gender: 'm', icon: '🧿', main: 'damage' },
    // Ringe
    ring: { type: 'ring', name: 'Ring', gender: 'm', icon: '💍', main: 'critChance' },
    signet: { type: 'ring', name: 'Siegelring', gender: 'm', icon: '💍', main: 'attackSpeed' },
  };

  // Namensteile: Adjektiv nach Hauptwert, Zusatz nach Nebenwert (Episch/Legendär)
  const nameParts = {
    adjective: {
      damage: 'Wuchtig', magicDamage: 'Arkan', attackSpeed: 'Flink', moveSpeed: 'Wendig', hp: 'Robust',
      armor: 'Gehärtet', critChance: 'Präzis', critDamage: 'Grausam', mana: 'Mystisch',
    },
    endings: { m: 'er', f: 'e', n: 'es', p: 'e' },
    suffix: {
      damage: 'der Zerstörung', magicDamage: 'der Magie', attackSpeed: 'der Eile', moveSpeed: 'des Windes', hp: 'des Lebens',
      armor: 'der Festung', critChance: 'des Falken', critDamage: 'des Henkers', mana: 'der Weisheit',
    },
  };

  // Besondere passive Effekte der MIMO-Unikate (Logik in Player/Combat/Abilities)
  const passives = {
    starfall: { name: 'Sternenregen', text: '15 % Chance bei Treffern: Ein Stern schlägt ein und verursacht 100 % Schaden im Umkreis.', chance: 0.15, damage: 1.0, radius: 70 },
    bigBang: { name: 'Urknall', text: 'Kritische Treffer lösen mit 25 % Chance eine kosmische Explosion aus (60 % Schaden, großer Radius).', chance: 0.25, damage: 0.6, radius: 95 },
    prism: { name: 'Prisma', text: 'Jeder besiegte Gegner heilt 2 % Leben und gibt 5 Mana zurück.', heal: 0.02, mana: 5 },
    cosmicShield: { name: 'Kosmischer Schild', text: 'Alle 10 Sekunden wird ein Treffer vollständig abgewehrt.', cooldown: 10 },
    lastStand: { name: 'Letzter Widerstand', text: 'Ein tödlicher Treffer lässt dich mit 1 Leben überleben und macht dich 2 s unverwundbar (alle 90 s).', cooldown: 90, invuln: 2 },
    phase: { name: 'Nebelgang', text: '+15 % Bewegungsgeschwindigkeit und 12 % Chance, Angriffen komplett auszuweichen.', moveSpeed: 0.15, dodge: 0.12 },
    cooldownSurge: { name: 'Sternenfokus', text: 'Abklingzeiten aller Fähigkeiten −20 %.', cooldownMult: 0.8 },
    infinity: { name: 'Unendlichkeit', text: 'Manakosten −30 % und du regenerierst 1 % Leben pro Sekunde.', manaCostMult: 0.7, regen: 0.01 },
  };

  // MIMO-Unikate: feste Namen, feste Werte (werden mit Gegenstandsstufe und MIMO-Faktor skaliert)
  const uniques = {
    cosmicStaff: { base: 'staff', name: 'Stab des Kosmos', stats: { magicDamage: 1.4, mana: 1, critChance: 1, attackSpeed: 1 }, passive: 'starfall', flavor: 'In seiner Spitze kreisen ferne Galaxien.' },
    bigBangHammer: { base: 'mace', name: 'Urknall-Hammer', stats: { damage: 1.4, hp: 1, critDamage: 1, armor: 1 }, passive: 'bigBang', flavor: 'Jeder Schlag hallt bis ans Ende der Zeit.' },
    rainbowString: { base: 'bow', name: 'Regenbogen-Sehne', stats: { damage: 1.3, attackSpeed: 1, critChance: 1, moveSpeed: 1 }, passive: 'starfall', flavor: 'Ihre Pfeile ziehen bunte Schweife hinter sich her.' },
    crownOfStars: { base: 'circlet', name: 'Krone der tausend Sterne', stats: { hp: 1, critChance: 1, damage: 1, armor: 1 }, passive: 'cooldownSurge', flavor: 'Wer sie trägt, hört das Flüstern der Sterne.' },
    galaxyPlate: { base: 'plate', name: 'Galaxienpanzer', stats: { armor: 1.4, hp: 1.2, damage: 1, critDamage: 1 }, passive: 'lastStand', flavor: 'Geschmiedet aus dem Herzen eines sterbenden Sterns.' },
    nebulaWalkers: { base: 'boots', name: 'Nebelschreiter', stats: { moveSpeed: 1.2, attackSpeed: 1, hp: 1, critChance: 1 }, passive: 'phase', flavor: 'Sie hinterlassen keine Spuren – nur Sternenstaub.' },
    eternalPrism: { base: 'amulet', name: 'Prisma des Ewigen', stats: { critDamage: 1.3, damage: 1, hp: 1, attackSpeed: 1 }, passive: 'prism', flavor: 'Bricht das Licht in alle Farben des Lebens.' },
    heartOfBigBang: { base: 'talisman', name: 'Herz des Urknalls', stats: { damage: 1.3, critChance: 1, critDamage: 1, moveSpeed: 1 }, passive: 'bigBang', flavor: 'Es schlägt im Takt des ersten Augenblicks.' },
    cosmicBand: { base: 'ring', name: 'Kosmischer Reif', stats: { critChance: 1.2, armor: 1, hp: 1, damage: 1 }, passive: 'cosmicShield', flavor: 'Ein Ring aus gefrorenem Sternenlicht.' },
    silentLegion: { base: 'skull', name: 'Schädel der stillen Legion', stats: { magicDamage: 1.4, mana: 1, critChance: 1, hp: 1 }, passive: 'infinity', flavor: 'Tausend Stimmen flüstern darin – und keine verrät dich.' },
    primalHorn: { base: 'horn', name: 'Horn der Urwildnis', stats: { damage: 1.3, attackSpeed: 1, critChance: 1, hp: 1 }, passive: 'bigBang', flavor: 'Wer es hört, vergisst, dass er je gezähmt war.' },
    infinityRing: { base: 'signet', name: 'Ring der Unendlichkeit', stats: { attackSpeed: 1.2, critDamage: 1, damage: 1, hp: 1 }, passive: 'infinity', flavor: 'Er hat weder Anfang noch Ende.' },
  };

  // Dropchancen nach Gegnerkategorie (kann pro Gegner mit rewards.itemChance überschrieben werden).
  // rarityWeights: relative Gewichte. MIMO ist extrem selten.
  // Patch 0.3.1: Legendär ca. ×0,35 (Rest an Episch) – Ziel ca. 1 legendäres Item pro 10 Wellen.
  const drops = {
    byCategory: {
      normal: { chance: 0.05, count: 1, rarityWeights: { normal: 7800, epic: 2030, legendary: 70, mimo: 5 } },
      fast: { chance: 0.05, count: 1, rarityWeights: { normal: 7800, epic: 2030, legendary: 70, mimo: 5 } },
      ranged: { chance: 0.07, count: 1, rarityWeights: { normal: 7600, epic: 2205, legendary: 85, mimo: 10 } },
      strong: { chance: 0.12, count: 1, rarityWeights: { normal: 7000, epic: 2720, legendary: 120, mimo: 15 } },
      magic: { chance: 0.1, count: 1, rarityWeights: { normal: 7000, epic: 2720, legendary: 120, mimo: 15 } },
      elite: { chance: 0.6, count: 1, rarityWeights: { normal: 4000, epic: 5200, legendary: 400, mimo: 30 } },
      miniboss: { chance: 1, count: 2, rarityWeights: { normal: 1500, epic: 7400, legendary: 1000, mimo: 100 } },
      boss: { chance: 1, count: 3, rarityWeights: { normal: 0, epic: 8000, legendary: 1800, mimo: 200 } },
    },
    // Welt-/Begleiter-Bonus auf die Seltenheit: Gewicht × (1 + Bonus × Faktor). Patch 0.3.1: Legendär 1,5 → 1.
    rarityBoost: { epic: 1, legendary: 1, mimo: 2 },
    groundLifetime: 90, // Sekunden für Normal/Episch am Boden (Legendär/MIMO verschwinden nie)
  };

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  for (const id of Object.keys(bases)) bases[id].id = id;
  for (const id of Object.keys(uniques)) uniques[id].id = id;

  G.itemData = deepFreeze({
    rarities, rarityOrder, stats, statOrder, slots, slotOrder, typeNames, typeOrder,
    bases, nameParts, passives, uniques, drops,
    capacity: 300,
    levelScaling: 0.045, // +4,5 % Werte pro Gegenstandsstufe (Patch 0.1: vorher 6 %)
    sellLevelScaling: 0.1,
  });
})();
