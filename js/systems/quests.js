// Quests: tägliche und wöchentliche Aufgaben (Reset nach Datum), langfristige Herausforderungen,
// geheime Erfolge, Titel. Belohnungen werden bei Abschluss sofort vergeben. Wird gespeichert.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // Anzeige-Text eines Titels: Quest-/Prestige-Titel aus questData, Saison-Klassentitel der Meisterschaft
  // („mastery_<klasse>“, beide Formen) aus js/data/mastery.js. Leer, wenn unbekannt.
  G.titleName = function titleName(id) {
    if (!id) return '';
    if (G.questData && G.questData.titles[id]) return G.questData.titles[id];
    const M = G.masteryData;
    if (M && id.indexOf(M.titlePrefix) === 0 && G.masteryTitleText) return G.masteryTitleText(id.slice(M.titlePrefix.length));
    return '';
  };

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  // Lokales Datum als Schlüssel, z. B. "2026-11-29"
  function dayKey(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  // ISO-Kalenderwoche (Montag bis Sonntag), z. B. "2026-W48"
  function weekKey(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = (t.getUTCDay() + 6) % 7; // Montag = 0
    t.setUTCDate(t.getUTCDate() - day + 3); // Donnerstag dieser Woche
    const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    const week = 1 + Math.round(((t - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
    return `${t.getUTCFullYear()}-W${pad2(week)}`;
  }

  function nextMidnight(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }

  function nextMonday(d) {
    const days = ((1 - d.getDay() + 7) % 7) || 7;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  }

  // Deterministischer Zufall aus einem Text (gleiche Quests für denselben Tag)
  function seededRandom(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    let a = h >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Ereignis → Zuwachs für eine Quest (null = nicht betroffen)
  function amountFor(def, event, p) {
    switch (def.metric) {
      case 'kills':
        if (event !== 'enemyKilled') return null;
        return !def.categories || def.categories.includes(p.category) ? 1 : null;
      case 'bossKills': return event === 'enemyKilled' && (p.category === 'boss' || p.category === 'miniboss') ? 1 : null;
      case 'wavesCompleted': return event === 'waveCompleted' ? 1 : null;
      case 'levelUps': return event === 'levelUp' ? p.gained || 1 : null;
      case 'chestsOpened': return event === 'chestOpened' ? 1 : null;
      case 'itemsFound':
        if (event !== 'itemFound') return null;
        return !def.rarities || def.rarities.includes(p.item.rarity) ? 1 : null;
      case 'glueglueEarned': return event === 'glueglueGained' ? p.amount : null;
      case 'abilitiesUsed': return event === 'abilityUsed' ? 1 : null;
      case 'playTime': return event === 'tick' ? p.dt : null;
      case 'itemsCrafted': return event === 'itemCrafted' ? 1 : null;
      case 'itemsUpgraded': return event === 'itemUpgraded' ? 1 : null;
      case 'materialsFound': return event === 'materialFound' ? p.count : null;
      default: return null;
    }
  }

  // "Höchstwert"-Quests (Welle/Stufe erreichen): Fortschritt = höchster Wert im Zeitraum
  function maxValueFor(def, event, p) {
    if (def.metric === 'waveReached' && event === 'waveStarted') return p.wave;
    if (def.metric === 'levelReached' && event === 'levelUp') return p.level;
    return null;
  }

  class QuestSystem {
    // grantReward(reward) → Text; notify(kind, def, rewardText); context: { inventoryCount(), glueglue(), luckMax }
    constructor({ data, stats, grantReward, notify, context, now }) {
      this.data = data;
      this.stats = stats;
      this.grantReward = grantReward || (() => '');
      this.notify = notify || (() => {});
      this.context = context || {};
      this.now = now || (() => new Date());
      this.byId = {};
      for (const list of [data.daily, data.weekly, data.challenges, data.secrets]) for (const q of list) this.byId[q.id] = q;
      this._resetTimer = 0;
      this.tookDamageThisWave = false;
      this.reset();
    }

    reset() {
      this.daily = { key: null, quests: [] };   // [{ id, progress, done }]
      this.weekly = { key: null, quests: [] };
      this.challengesDone = {};                  // id → Datum
      this.secretsDone = {};                     // id → Datum
      this.titles = { [this.data.defaultTitle]: true };
    }

    // ---------- Zeitraum ----------

    _generate(pool, count, seed) {
      const rnd = seededRandom(seed);
      const ids = pool.map((q) => q.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      return ids.slice(0, count).map((id) => ({ id, progress: 0, done: false }));
    }

    // Neue Quests, wenn ein neuer Tag / eine neue Woche begonnen hat. true = es wurde zurückgesetzt.
    checkReset() {
      const now = this.now();
      let changed = false;
      const dk = dayKey(now);
      if (this.daily.key !== dk) {
        this.daily = { key: dk, quests: this._generate(this.data.daily, this.data.dailyCount, `daily:${dk}`) };
        changed = true;
      }
      const wk = weekKey(now);
      if (this.weekly.key !== wk) {
        this.weekly = { key: wk, quests: this._generate(this.data.weekly, this.data.weeklyCount, `weekly:${wk}`) };
        changed = true;
      }
      return changed;
    }

    timeUntilDailyReset() {
      const now = this.now();
      return nextMidnight(now) - now;
    }

    timeUntilWeeklyReset() {
      const now = this.now();
      return nextMonday(now) - now;
    }

    // ---------- Ereignisse ----------

    bind(events) {
      const names = ['enemyKilled', 'waveStarted', 'waveCompleted', 'levelUp', 'chestOpened', 'itemFound', 'glueglueGained', 'abilityUsed',
        'itemCrafted', 'itemUpgraded', 'materialFound', 'prestige'];
      for (const n of names) events.on(n, (p) => this.handle(n, p));
      events.on('playerDamaged', () => { this.tookDamageThisWave = true; });
      events.on('itemsSold', (p) => { if (p.count >= 50) this.unlockSecret('bulkSale'); });
      events.on('passiveTriggered', (p) => { if (p.id === 'lastStand') this.unlockSecret('lastStand'); });
    }

    handle(event, p) {
      if (event !== 'tick') this.checkReset(); // pro Tick prüft update() nur alle 30 s
      if (event === 'tick' && !this._hasPlayTimeQuest()) return;
      for (const period of [this.daily, this.weekly]) {
        for (const q of period.quests) {
          if (q.done) continue;
          const def = this.byId[q.id];
          const max = maxValueFor(def, event, p);
          if (max !== null) q.progress = Math.max(q.progress, max);
          else {
            const add = amountFor(def, event, p);
            if (add === null) continue;
            q.progress += add;
          }
          if (q.progress >= def.target) this._completePeriodQuest(q, period === this.daily ? 'daily' : 'weekly');
        }
      }
      if (event !== 'tick') this.checkChallenges();
      this._checkSecrets(event, p);
    }

    _hasPlayTimeQuest() {
      for (const period of [this.daily, this.weekly]) {
        for (const q of period.quests) if (!q.done && this.byId[q.id].metric === 'playTime') return true;
      }
      return false;
    }

    _completePeriodQuest(q, kind) {
      q.done = true;
      q.progress = this.byId[q.id].target;
      const def = this.byId[q.id];
      this.notify(kind, def, this._reward(def.reward));
    }

    checkChallenges() {
      for (const def of this.data.challenges) {
        if (this.challengesDone[def.id] || !this.isChallengeAvailable(def)) continue;
        if (this.stats.metricValue(def) >= def.target) {
          this.challengesDone[def.id] = dayKey(this.now());
          this.notify('challenge', def, this._reward(def.reward));
        }
      }
    }

    // Prestige-Herausforderungen erst ab der nötigen Prestige-Stufe
    isChallengeAvailable(def) {
      return !def.requiresPrestige || this.stats.prestige >= def.requiresPrestige;
    }

    _checkSecrets(event, p) {
      const ctx = this.context;
      if (event === 'chestOpened') {
        if (p.chestId === 'wood' && p.rarity === 'mimo') this.unlockSecret('mimoFromWood');
        if (ctx.luckMax !== undefined && p.luckAfter >= ctx.luckMax) this.unlockSecret('maxLuck');
      } else if (event === 'waveStarted') {
        this.tookDamageThisWave = false;
      } else if (event === 'waveCompleted') {
        if (p.wave >= 5 && !this.tookDamageThisWave) this.unlockSecret('flawlessWave');
      } else if (event === 'itemFound') {
        if (ctx.inventoryCount && ctx.inventoryCount() >= 200) this.unlockSecret('hoarder');
      } else if (event === 'glueglueGained') {
        if (ctx.glueglue && ctx.glueglue() >= 100000) this.unlockSecret('rich');
      }
    }

    unlockSecret(trigger) {
      const def = this.data.secrets.find((s) => s.trigger === trigger);
      if (!def || this.secretsDone[def.id]) return false;
      this.secretsDone[def.id] = dayKey(this.now());
      this.notify('secret', def, this._reward(def.reward));
      return true;
    }

    _reward(reward) {
      if (reward.title) this.titles[reward.title] = true;
      return this.grantReward(reward);
    }

    // Für die Spielzeit-Quests (wird jeden Tick aufgerufen) und den Datumswechsel
    update(dt) {
      this.handle('tick', { dt });
      this._resetTimer -= dt;
      if (this._resetTimer <= 0) {
        this._resetTimer = 30;
        this.checkReset();
      }
    }

    // ---------- Anzeige ----------

    periodProgress(q) {
      const def = this.byId[q.id];
      return { def, progress: Math.min(q.progress, def.target), target: def.target, done: q.done };
    }

    challengeProgress(def) {
      return { def, progress: Math.min(this.stats.metricValue(def), def.target), target: def.target, done: !!this.challengesDone[def.id] };
    }

    unlockedTitles() {
      return Object.keys(this.titles).filter((id) => G.titleName(id)); // inkl. Saison-Klassentitel
    }

    // ---------- Speichern ----------

    serialize() {
      const copy = (p) => ({ key: p.key, quests: p.quests.map((q) => ({ id: q.id, progress: Math.round(q.progress * 100) / 100, done: q.done })) });
      return {
        daily: copy(this.daily),
        weekly: copy(this.weekly),
        challengesDone: Object.assign({}, this.challengesDone),
        secretsDone: Object.assign({}, this.secretsDone),
        titles: Object.keys(this.titles),
      };
    }

    deserialize(d) {
      this.reset();
      const readPeriod = (raw, pool) => {
        if (!raw || typeof raw.key !== 'string' || !Array.isArray(raw.quests)) return { key: null, quests: [] };
        const ids = new Set(pool.map((q) => q.id));
        const quests = raw.quests
          .filter((q) => q && ids.has(q.id))
          .map((q) => ({ id: q.id, progress: Number.isFinite(q.progress) && q.progress > 0 ? q.progress : 0, done: !!q.done }));
        return { key: raw.key, quests };
      };
      this.daily = readPeriod(d.daily, this.data.daily);
      this.weekly = readPeriod(d.weekly, this.data.weekly);
      for (const [field, list] of [['challengesDone', this.data.challenges], ['secretsDone', this.data.secrets]]) {
        const raw = d[field];
        if (!raw || typeof raw !== 'object') continue;
        for (const def of list) if (raw[def.id]) this[field][def.id] = String(raw[def.id]);
      }
      if (Array.isArray(d.titles)) for (const id of d.titles) if (this.data.titles[id]) this.titles[id] = true;
      this.checkReset(); // abgelaufene Tages-/Wochenquests sofort ersetzen
    }
  }

  G.QuestSystem = QuestSystem;
  G.questTime = Object.freeze({ dayKey, weekKey, nextMidnight, nextMonday, seededRandom });
})();
