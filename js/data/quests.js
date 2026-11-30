// Quests, Herausforderungen, geheime Erfolge und Titel (reine Daten). Logik: js/systems/quests.js
//
// metric (was gezählt wird):
//   kills (optional categories), bossKills (Endbosse + Mini-Bosse), wavesCompleted,
//   waveReached (höchste Welle), levelUps, levelReached (höchste Stufe), chestsOpened,
//   itemsFound (optional rarities), glueglueEarned, abilitiesUsed, playTime (Sekunden)
// reward: { glueglue, xp, item: { rarity }, title }
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const daily = [
    { id: 'd_kill50', name: 'Monsterjagd', text: 'Töte 50 Monster.', metric: 'kills', target: 50, reward: { glueglue: 150, xp: 60 } },
    { id: 'd_kill150', name: 'Großreinemachen', text: 'Töte 150 Monster.', metric: 'kills', target: 150, reward: { glueglue: 350, xp: 150 } },
    { id: 'd_elite3', name: 'Elitejäger', text: 'Besiege 3 Elite-Gegner.', metric: 'kills', categories: ['elite'], target: 3, reward: { glueglue: 300, item: { rarity: 'epic' } } },
    { id: 'd_waves5', name: 'Durchhalten', text: 'Schließe 5 Wellen ab.', metric: 'wavesCompleted', target: 5, reward: { glueglue: 250, xp: 100 } },
    { id: 'd_chest3', name: 'Kistenfieber', text: 'Öffne 3 Kisten im Shop.', metric: 'chestsOpened', target: 3, reward: { glueglue: 200 } },
    { id: 'd_abilities30', name: 'Fähigkeitenübung', text: 'Setze 30-mal Fähigkeiten ein.', metric: 'abilitiesUsed', target: 30, reward: { glueglue: 200, xp: 100 } },
    { id: 'd_gold1000', name: 'Goldrausch', text: 'Sammle 1.000 Glüglü.', metric: 'glueglueEarned', target: 1000, reward: { xp: 150, item: { rarity: 'epic' } } },
    { id: 'd_items10', name: 'Schatzsucher', text: 'Finde 10 Items.', metric: 'itemsFound', target: 10, reward: { glueglue: 250 } },
    { id: 'd_boss1', name: 'Bossbezwinger', text: 'Besiege einen Boss oder Mini-Boss.', metric: 'bossKills', target: 1, reward: { glueglue: 500, item: { rarity: 'epic' } } },
    { id: 'd_play15', name: 'Ausdauer', text: 'Spiele 15 Minuten.', metric: 'playTime', target: 900, reward: { glueglue: 200, xp: 80 } },
    { id: 'd_upgrade3', name: 'Schmiedearbeit', text: 'Verbessere 3-mal ein Item.', metric: 'itemsUpgraded', target: 3, reward: { glueglue: 300, xp: 100 } },
    { id: 'd_materials20', name: 'Materialsammler', text: 'Sammle 20 Materialien.', metric: 'materialsFound', target: 20, reward: { glueglue: 250 } },
  ];

  const weekly = [
    { id: 'w_kill1000', name: 'Wochenjagd', text: 'Töte 1.000 Monster.', metric: 'kills', target: 1000, reward: { glueglue: 2000, item: { rarity: 'legendary' } } },
    { id: 'w_boss5', name: 'Bosswoche', text: 'Besiege 5 Bosse oder Mini-Bosse.', metric: 'bossKills', target: 5, reward: { glueglue: 2500 } },
    { id: 'w_waves40', name: 'Wellenbrecher', text: 'Schließe 40 Wellen ab.', metric: 'wavesCompleted', target: 40, reward: { glueglue: 1500, xp: 800 } },
    { id: 'w_chest15', name: 'Kistensammler', text: 'Öffne 15 Kisten im Shop.', metric: 'chestsOpened', target: 15, reward: { glueglue: 1500 } },
    { id: 'w_elite20', name: 'Elite-Säuberung', text: 'Besiege 20 Elite-Gegner.', metric: 'kills', categories: ['elite'], target: 20, reward: { item: { rarity: 'legendary' } } },
    { id: 'w_level3', name: 'Aufstieg', text: 'Steige 3 Stufen auf.', metric: 'levelUps', target: 3, reward: { glueglue: 1200 } },
    { id: 'w_legendary3', name: 'Legendensuche', text: 'Finde 3 legendäre Items.', metric: 'itemsFound', rarities: ['legendary'], target: 3, reward: { glueglue: 3000 } },
    { id: 'w_craft5', name: 'Handwerkswoche', text: 'Stelle 5 Items her.', metric: 'itemsCrafted', target: 5, reward: { glueglue: 2000, item: { rarity: 'epic' } } },
  ];

  // Langfristige Herausforderungen: zählen den gesamten bisherigen Fortschritt (Statistik)
  const challenges = [
    { id: 'c_kill100', name: 'Erste Jagd', text: '100 Monster töten.', metric: 'kills', target: 100, reward: { glueglue: 300, title: 'monsterHunter' } },
    { id: 'c_kill1000', name: 'Schlächter', text: '1.000 Monster töten.', metric: 'kills', target: 1000, reward: { glueglue: 2000, title: 'slaughterer' } },
    { id: 'c_kill10000', name: 'Gemetzel', text: '10.000 Monster töten.', metric: 'kills', target: 10000, reward: { item: { rarity: 'legendary' }, title: 'carnageLegend' } },
    { id: 'c_elite100', name: 'Elite-Schreck', text: '100 Elite-Gegner besiegen.', metric: 'kills', categories: ['elite'], target: 100, reward: { glueglue: 3000, title: 'eliteBane' } },
    { id: 'c_boss10', name: 'Bossjäger', text: '10 Bosse besiegen (Endbosse und Mini-Bosse).', metric: 'bossKills', target: 10, reward: { glueglue: 2500, title: 'bossSlayer' } },
    { id: 'c_wave10', name: 'Überlebt', text: 'Welle 10 erreichen.', metric: 'waveReached', target: 10, reward: { glueglue: 500 } },
    { id: 'c_wave25', name: 'Überlebenskünstler', text: 'Welle 25 erreichen.', metric: 'waveReached', target: 25, reward: { glueglue: 3000, title: 'survivor' } },
    { id: 'c_wave50', name: 'Unsterblich', text: 'Welle 50 erreichen.', metric: 'waveReached', target: 50, reward: { item: { rarity: 'legendary' }, title: 'immortal' } },
    { id: 'c_level20', name: 'Erfahren', text: 'Stufe 20 erreichen.', metric: 'levelReached', target: 20, reward: { glueglue: 1500, title: 'veteran' } },
    { id: 'c_chest20', name: 'Kistenknacker', text: '20 Kisten öffnen.', metric: 'chestsOpened', target: 20, reward: { glueglue: 1000, title: 'chestCracker' } },
    { id: 'c_legendary', name: 'Legendärer Fund', text: 'Ein legendäres Item erhalten.', metric: 'itemsFound', rarities: ['legendary'], target: 1, reward: { glueglue: 500, title: 'luckyOne' } },
    { id: 'c_mimo', name: 'Kosmischer Fund', text: 'Ein MIMO-Item finden.', metric: 'itemsFound', rarities: ['mimo'], target: 1, reward: { glueglue: 5000, title: 'mimoMaster' } },
    { id: 'c_gold100k', name: 'Reichtum', text: '100.000 Glüglü sammeln.', metric: 'glueglueEarned', target: 100000, reward: { title: 'baron' } },
    { id: 'c_ability500', name: 'Virtuose', text: '500-mal Fähigkeiten einsetzen.', metric: 'abilitiesUsed', target: 500, reward: { glueglue: 1000, title: 'virtuoso' } },
    // Crafting
    { id: 'c_craft10', name: 'Handwerker', text: '10 Items herstellen.', metric: 'itemsCrafted', target: 10, reward: { glueglue: 2000, title: 'craftsman' } },
    { id: 'c_upgrade10', name: 'Meisterschmied', text: 'Ein Item auf +10 verbessern.', metric: 'maxUpgrade', target: 10, reward: { glueglue: 5000, title: 'mastersmith' } },
    // Prestige (requiresPrestige: erst ab dieser Prestige-Stufe verfügbar)
    { id: 'c_prestige1', name: 'Wiedergeburt', text: 'Das erste Prestige durchführen.', metric: 'prestige', target: 1, reward: { glueglue: 5000 } },
    { id: 'c_prestigeWave30', name: 'Neuer Anlauf', text: 'Nach einem Prestige wieder Welle 30 erreichen.', metric: 'prestigeWave', target: 30, requiresPrestige: 1, reward: { glueglue: 10000, item: { rarity: 'legendary' } } },
    { id: 'c_prestigeLevel100', name: 'Doppelte Meisterschaft', text: 'Nach einem Prestige erneut Stufe 100 erreichen.', metric: 'prestigeLevel', target: 100, requiresPrestige: 1, reward: { item: { rarity: 'mimo' } } },
    { id: 'c_prestige3', name: 'Ewiger Kreislauf', text: 'Prestige-Stufe 3 erreichen.', metric: 'prestige', target: 3, requiresPrestige: 1, reward: { glueglue: 25000, item: { rarity: 'mimo' } } },
  ];

  // Geheime Erfolge: Name und Beschreibung erst nach Freischaltung sichtbar (Auslöser in quests.js)
  const secrets = [
    { id: 's_mimoWood', trigger: 'mimoFromWood', name: 'Glückspilz', text: 'Ein MIMO-Item aus einer Holztruhe gezogen.', reward: { glueglue: 1000, title: 'luckyMushroom' } },
    { id: 's_flawless', trigger: 'flawlessWave', name: 'Unberührbar', text: 'Eine Welle ab Welle 5 ohne einen einzigen Treffer abgeschlossen.', reward: { glueglue: 750, title: 'untouchable' } },
    { id: 's_maxLuck', trigger: 'maxLuck', name: 'Pechsträhne', text: 'Den Glücksbonus im Shop auf das Maximum gebracht.', reward: { glueglue: 500, title: 'unlucky' } },
    { id: 's_hoarder', trigger: 'hoarder', name: 'Sammelwut', text: '200 Items gleichzeitig im Inventar gehabt.', reward: { glueglue: 500, title: 'hoarder' } },
    { id: 's_bulkSale', trigger: 'bulkSale', name: 'Ausverkauf', text: '50 Items auf einmal verkauft.', reward: { glueglue: 500, title: 'merchant' } },
    { id: 's_lastStand', trigger: 'lastStand', name: 'Dem Tod entronnen', text: 'Durch „Letzter Widerstand“ einen tödlichen Treffer überlebt.', reward: { glueglue: 750, title: 'deathDodger' } },
    { id: 's_rich', trigger: 'rich', name: 'Dagobert', text: '100.000 Glüglü gleichzeitig besessen.', reward: { title: 'dagobert' } },
  ];

  const titles = {
    adventurer: 'Abenteurer',
    monsterHunter: 'Monsterjäger',
    slaughterer: 'Schlächter',
    carnageLegend: 'Legende des Gemetzels',
    eliteBane: 'Elite-Schreck',
    bossSlayer: 'Bossbezwinger',
    survivor: 'Überlebenskünstler',
    immortal: 'der Unsterbliche',
    veteran: 'Veteran',
    chestCracker: 'Kistenknacker',
    luckyOne: 'Glückskind',
    mimoMaster: 'MIMO-Meister',
    baron: 'Glüglü-Baron',
    virtuoso: 'Virtuose',
    luckyMushroom: 'Glückspilz',
    untouchable: 'der Unberührbare',
    unlucky: 'Pechvogel',
    hoarder: 'Sammler',
    merchant: 'Händler',
    deathDodger: 'Todesflüchtiger',
    dagobert: 'Dagobert',
    craftsman: 'Handwerker',
    mastersmith: 'Meisterschmied',
    // Prestige-Titel (vergeben von js/systems/prestige.js)
    reborn: 'der Wiedergeborene',
    ascended: 'Aufgestiegener',
    eternal: 'der Ewige',
    grandmaster: 'Großmeister der Ewigkeit',
  };

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  G.questData = deepFreeze({
    daily,
    weekly,
    challenges,
    secrets,
    titles,
    dailyCount: 3,
    weeklyCount: 2,
    defaultTitle: 'adventurer',
    defaultName: 'Held',
    leaderboardSize: 10,
  });
})();
