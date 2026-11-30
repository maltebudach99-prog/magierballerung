// Lebenslange Statistik und Spielerprofil (Name, gewählter Titel). Wird gespeichert.
// Hört auf den Ereignis-Bus; liefert Werte für Herausforderungen (metricValue).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const COUNTERS = ['monstersKilled', 'elitesKilled', 'bossesKilled', 'minibossesKilled', 'wavesCompleted', 'itemsFound',
    'chestsOpened', 'glueglueEarned', 'abilitiesUsed', 'deaths', 'highestLevel', 'highestWave', 'prestige',
    'itemsCrafted', 'itemsUpgraded', 'materialsFound', 'maxUpgrade',
    'prestigeWave', 'prestigeLevel']; // prestige…: Bestwerte seit dem letzten Prestige

  class StatsSystem {
    // playTimeSource(): gesamte Spielzeit in Sekunden
    constructor({ data, playTimeSource }) {
      this.data = data;
      this.playTimeSource = playTimeSource || (() => 0);
      this.reset();
    }

    reset() {
      for (const k of COUNTERS) this[k] = 0;
      this.highestLevel = 1;
      this.prestigeLevel = 1;
      this.itemsByRarity = { normal: 0, epic: 0, legendary: 0, mimo: 0 };
      this.playerName = this.data.defaultName;
      this.selectedTitle = this.data.defaultTitle;
    }

    bind(events) {
      events.on('enemyKilled', (e) => {
        this.monstersKilled++;
        if (e.category === 'elite') this.elitesKilled++;
        if (e.category === 'boss') this.bossesKilled++;
        if (e.category === 'miniboss') this.minibossesKilled++;
      });
      events.on('waveStarted', (e) => {
        this.highestWave = Math.max(this.highestWave, e.wave);
        this.prestigeWave = Math.max(this.prestigeWave, e.wave);
      });
      events.on('waveCompleted', () => { this.wavesCompleted++; });
      events.on('levelUp', (e) => {
        this.highestLevel = Math.max(this.highestLevel, e.level);
        this.prestigeLevel = Math.max(this.prestigeLevel, e.level);
      });
      events.on('itemCrafted', () => { this.itemsCrafted++; });
      events.on('itemUpgraded', (e) => {
        this.itemsUpgraded++;
        this.maxUpgrade = Math.max(this.maxUpgrade, e.level);
      });
      events.on('materialFound', (e) => { this.materialsFound += e.count; });
      events.on('prestige', (e) => {
        this.prestige = e.level;
        this.prestigeWave = 0;
        this.prestigeLevel = 1;
      });
      events.on('chestOpened', () => { this.chestsOpened++; });
      events.on('itemFound', (e) => {
        this.itemsFound++;
        if (this.itemsByRarity[e.item.rarity] !== undefined) this.itemsByRarity[e.item.rarity]++;
      });
      events.on('glueglueGained', (e) => { this.glueglueEarned += e.amount; });
      events.on('abilityUsed', () => { this.abilitiesUsed++; });
      events.on('defeat', () => { this.deaths++; });
    }

    // Absoluter Wert für Herausforderungen
    metricValue(def) {
      switch (def.metric) {
        case 'kills': return def.categories ? (def.categories.includes('elite') ? this.elitesKilled : 0) : this.monstersKilled;
        case 'bossKills': return this.bossesKilled + this.minibossesKilled;
        case 'wavesCompleted': return this.wavesCompleted;
        case 'waveReached': return this.highestWave;
        case 'levelReached': return this.highestLevel;
        case 'chestsOpened': return this.chestsOpened;
        case 'itemsFound':
          return def.rarities ? def.rarities.reduce((s, r) => s + (this.itemsByRarity[r] || 0), 0) : this.itemsFound;
        case 'glueglueEarned': return this.glueglueEarned;
        case 'abilitiesUsed': return this.abilitiesUsed;
        case 'playTime': return this.playTimeSource();
        case 'itemsCrafted': return this.itemsCrafted;
        case 'itemsUpgraded': return this.itemsUpgraded;
        case 'materialsFound': return this.materialsFound;
        case 'maxUpgrade': return this.maxUpgrade;
        case 'prestige': return this.prestige;
        case 'prestigeWave': return this.prestigeWave;
        case 'prestigeLevel': return this.prestigeLevel;
        default: return 0;
      }
    }

    setName(name) {
      const clean = String(name || '').replace(/[<>]/g, '').trim().slice(0, 20);
      this.playerName = clean || this.data.defaultName;
    }

    serialize() {
      const out = { itemsByRarity: Object.assign({}, this.itemsByRarity), playerName: this.playerName, selectedTitle: this.selectedTitle };
      for (const k of COUNTERS) out[k] = this[k];
      return out;
    }

    deserialize(d) {
      this.reset();
      for (const k of COUNTERS) if (Number.isFinite(d[k]) && d[k] >= 0) this[k] = Math.floor(d[k]);
      this.highestLevel = Math.max(1, this.highestLevel);
      if (d.itemsByRarity && typeof d.itemsByRarity === 'object') {
        for (const r of Object.keys(this.itemsByRarity)) {
          const v = d.itemsByRarity[r];
          if (Number.isFinite(v) && v >= 0) this.itemsByRarity[r] = Math.floor(v);
        }
      }
      if (typeof d.playerName === 'string') this.setName(d.playerName);
      if (typeof d.selectedTitle === 'string' || d.selectedTitle === null) this.selectedTitle = d.selectedTitle;
    }
  }

  G.StatsSystem = StatsSystem;
})();
