// Klassen-Meisterschaft (Patch 0.3): Läufe werten (Note D–S), Meisterschafts-XP und -Stufe je Klasse (unbegrenzt),
// Saisons mit Meilensteinen und Marken, Marken-Laden (Boni, 3. Talentseite, Belohnungen), Abzeichen, Klassentitel.
// Daten: js/data/mastery.js. Anbindung nur über den G.EventBus (bind): hört auf waveStarted, waveCompleted,
// enemyKilled, playerDamaged, defeat, worldSwitched, prestige, runEndRequested; meldet runEnded,
// masteryChanged und masteryReward. Übersteht Prestige und „Zurücksetzen“ (reset() verwirft nur den laufenden Lauf).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const RANK = Object.freeze({ D: 0, C: 1, B: 2, A: 3, S: 4 });
  const num = (v, min = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= min ? v : min);
  const int = (v, min = 0) => Math.floor(num(v, min));

  function emptyClass() {
    return { level: 0, xp: 0, totalMarks: 0, marks: 0, bonuses: {}, runs: 0, lastGrade: null, bestGrade: null, milestone: 0, msRuns: 0, msHits: 0, title: false };
  }

  class MasterySystem {
    // classProvider: () => aktuelle Klassen-ID; now: () => Zeit in ms (Tests können die Uhr vorgeben)
    constructor({ data, classProvider, now }) {
      this.data = data;
      this.classProvider = classProvider || (() => null);
      this.now = now || (() => Date.now());
      this.events = null;
      this.wipe(true);
    }

    // ---------- Speichern ----------

    // „Spielstand zurücksetzen“: Meisterschaft bleibt, nur der laufende Lauf endet ungewertet
    reset() {
      this.run = null;
    }

    // Häkchen „Auch Meisterschaft löschen“ (silent: beim Laden/Erzeugen ohne Ereignis)
    wipe(silent) {
      this.classes = {};
      this.thirdPage = false;
      this.maxTime = this.now();
      this.season = this.seasonAt(this.maxTime);
      this.run = null;
      if (!silent) this._emit('masteryChanged', {});
    }

    serialize() {
      const classes = {};
      for (const [id, c] of Object.entries(this.classes)) classes[id] = Object.assign({}, c, { bonuses: Object.assign({}, c.bonuses) });
      return { season: this.season, maxTime: this.maxTime, thirdPage: this.thirdPage, classes, run: this.run ? Object.assign({}, this.run, { active: false }) : null };
    }

    deserialize(d) {
      this.wipe(true);
      if (!d || typeof d !== 'object') return;
      this.season = int(d.season);
      this.maxTime = num(d.maxTime);
      this.thirdPage = d.thirdPage === true;
      const grades = this.data.grades.map((g) => g.id);
      if (d.classes && typeof d.classes === 'object') {
        for (const [id, c] of Object.entries(d.classes)) {
          if (!G.classes[id] || !c || typeof c !== 'object') continue;
          const s = emptyClass();
          for (const k of ['level', 'totalMarks', 'marks', 'runs', 'milestone', 'msRuns', 'msHits']) s[k] = int(c[k]);
          s.xp = num(c.xp);
          s.marks = Math.min(s.marks, s.totalMarks);
          s.lastGrade = grades.includes(c.lastGrade) ? c.lastGrade : null;
          s.bestGrade = grades.includes(c.bestGrade) ? c.bestGrade : null;
          s.title = c.title === true;
          if (c.bonuses && typeof c.bonuses === 'object') {
            for (const item of this.data.shop) if (item.kind === 'bonus' && c.bonuses[item.stat]) s.bonuses[item.stat] = int(c.bonuses[item.stat]);
            this._capBonuses(s);
          }
          this.classes[id] = s;
        }
      }
      const r = d.run;
      if (r && typeof r === 'object' && G.classes[r.classId]) {
        this.run = {
          classId: r.classId,
          world: typeof r.world === 'string' ? r.world : '',
          worldFactor: num(r.worldFactor, 0) > 0 ? r.worldFactor : 1,
          waves: int(r.waves), bosses: int(r.bosses), kills: int(r.kills),
          damage: num(r.damage), time: num(r.time),
          active: false, // die angefangene Welle startet nach dem Laden neu
        };
      }
      this.checkSeason();
    }

    // ---------- Ereignisse ----------

    bind(events) {
      this.events = events;
      events.on('waveStarted', (p) => this.onWaveStarted(p));
      events.on('waveCompleted', () => this.onWaveCompleted());
      events.on('enemyKilled', (p) => this.onKill(p));
      events.on('playerDamaged', (p) => this.onDamaged(p));
      events.on('defeat', () => this.endRun('defeat'));
      events.on('worldSwitched', () => this.endRun('world'));
      events.on('prestige', () => this.endRun('prestige'));
      events.on('runEndRequested', () => this.endRun('manual'));
    }

    _emit(name, payload) {
      if (this.events) this.events.emit(name, payload);
    }

    // ---------- Lauf ----------

    onWaveStarted(p) {
      const classId = (p && p.classId) || this.classProvider();
      if (!classId || !G.classes[classId]) return;
      if (!this.run) {
        const w = G.worldData && p && p.world ? G.worldData.byId[p.world] : null;
        this.run = { classId, world: w ? w.id : '', worldFactor: w ? w.scoreFactor || 1 : 1, waves: 0, bosses: 0, kills: 0, damage: 0, time: 0, active: false };
      }
      this.run.active = true;
    }

    onWaveCompleted() {
      if (!this.run) return;
      this.run.waves++;
      this.run.active = false;
    }

    // Kills von Verbündeten zählen mit (enemyKilled kommt für jeden besiegten Gegner)
    onKill(p) {
      if (!this.run) return;
      this.run.kills++;
      if (p && (p.category === 'boss' || p.category === 'miniboss')) this.run.bosses++;
    }

    // Schaden relativ zum eigenen max. Leben (Tank-Klassen werden nicht bestraft)
    onDamaged(p) {
      if (!this.run || !p) return;
      this.run.damage += num(p.amount) / Math.max(1, num(p.maxHp, 1));
    }

    // Laufzeit (nur während Wellen) für Kills pro Minute – fester Zeitschritt aus main.js
    update(dt) {
      if (this.run && this.run.active) this.run.time += dt;
    }

    score(r) {
      const S = this.data.score;
      const waves = Math.min(S.wavesMax, r.waves * r.worldFactor * S.wavesPerWave);
      const bosses = Math.min(S.bossesMax, Math.min(2, r.bosses) * S.perBoss);
      const perWave = r.waves > 0 ? r.damage / r.waves : 1;
      const damage = S.damageMax * (1 - Math.min(1, perWave));
      const perMinute = r.kills / Math.max(1 / 60, r.time / 60);
      const kills = S.killsMax * Math.min(1, perMinute / S.killsPerMinute);
      return { waves, bosses, damage, kills, total: waves + bosses + damage + kills };
    }

    gradeFor(points) {
      for (const g of this.data.grades) if (points >= g.min) return g;
      return this.data.grades[this.data.grades.length - 1];
    }

    // Lauf beenden und werten. Gibt das Ergebnis zurück (oder null ohne Lauf).
    endRun(reason) {
      const r = this.run;
      if (!r) return null;
      this.run = null;
      this.checkSeason();
      const result = { reason, classId: r.classId, waves: r.waves, graded: r.waves >= this.data.minWaves, grade: null, points: 0, xp: 0, levelUps: 0, milestone: null };
      if (result.graded) {
        const sc = this.score(r);
        const g = this.gradeFor(sc.total);
        const c = this.cls(r.classId);
        result.points = sc.total;
        result.parts = sc;
        result.grade = g.id;
        result.xp = g.xp + this.data.xpPerWave * r.waves;
        c.runs++;
        c.lastGrade = g.id;
        if (!c.bestGrade || RANK[g.id] > RANK[c.bestGrade]) c.bestGrade = g.id;
        result.milestone = this._progressMilestone(c, g.id);
        result.levelUps = this.addXp(r.classId, result.xp);
      }
      this._emit('runEnded', result);
      this._emit('masteryChanged', {});
      return result;
    }

    // ---------- Stufe, Marken, Meilensteine ----------

    cls(id) {
      if (!this.classes[id]) this.classes[id] = emptyClass();
      return this.classes[id];
    }

    xpForLevel(n) {
      const L = this.data.level;
      return Math.round(L.base * Math.pow(n, L.exp));
    }

    // gesammelte Marken (insgesamt), die Stufe n voraussetzt – nichts wird verbraucht
    marksForLevel(n) {
      const L = this.data.level;
      let sum = 0;
      for (let k = L.marksFromLevel; k <= n; k++) sum += k <= L.marksDoubleAfter ? 1 : 2;
      return sum;
    }

    addXp(id, amount) {
      const c = this.cls(id);
      c.xp += amount;
      return this._levelUp(c);
    }

    _levelUp(c) {
      let ups = 0;
      while (c.xp >= this.xpForLevel(c.level + 1) && c.totalMarks >= this.marksForLevel(c.level + 1)) {
        c.xp -= this.xpForLevel(c.level + 1);
        c.level++;
        ups++;
      }
      return ups;
    }

    // Stufe wartet auf Marken (XP reicht schon)?
    blockedByMarks(id) {
      const c = this.cls(id);
      return c.xp >= this.xpForLevel(c.level + 1) && c.totalMarks < this.marksForLevel(c.level + 1);
    }

    currentMilestone(c) {
      const list = this.data.milestones;
      return c.milestone < list.length ? list[c.milestone] : this.data.repeat;
    }

    _progressMilestone(c, gradeId) {
      const m = this.currentMilestone(c);
      c.msRuns++;
      if (RANK[gradeId] >= RANK[m.grade]) c.msHits++;
      if (c.msRuns < m.runs || c.msHits < m.count) return null;
      c.marks += m.marks;
      c.totalMarks += m.marks;
      if (m.title) c.title = true;
      c.milestone++;
      c.msRuns = 0;
      c.msHits = 0;
      this._levelUp(c); // neue Marken können eine wartende Stufe freigeben
      return m;
    }

    // ---------- Saison ----------

    seasonAt(t) {
      const S = this.data.season;
      return Math.max(0, Math.floor((t - S.start) / S.length));
    }

    seasonEndsAt() {
      const S = this.data.season;
      return S.start + (this.season + 1) * S.length;
    }

    daysLeft() {
      return Math.max(0, Math.ceil((this.seasonEndsAt() - Math.max(this.now(), this.maxTime)) / (24 * 60 * 60 * 1000)));
    }

    // Saisonwechsel prüfen. Die Zeit läuft nie rückwärts (zurückgestellte Uhr: höchste gesehene Zeit zählt);
    // übersprungene Saisons setzen nur einmal zurück. Stufe und XP bleiben.
    checkSeason() {
      const t = Math.max(this.now(), this.maxTime || 0);
      this.maxTime = t;
      const s = this.seasonAt(t);
      if (s <= this.season) return false;
      this.season = s;
      for (const c of Object.values(this.classes)) {
        c.marks = 0;
        c.milestone = 0;
        c.msRuns = 0;
        c.msHits = 0;
        c.title = false;
      }
      this._emit('masteryChanged', { seasonEnded: true });
      return true;
    }

    // ---------- Marken-Laden und Boni ----------

    bonusTotal(c) {
      let n = 0;
      for (const k of Object.keys(c.bonuses)) n += c.bonuses[k];
      return n;
    }

    _capBonuses(c) {
      while (this.bonusTotal(c) > this.data.bonusCap) {
        const k = Object.keys(c.bonuses).find((x) => c.bonuses[x] > 0);
        c.bonuses[k]--;
      }
    }

    // Fehlertext oder null
    buyError(itemId) {
      const item = this.data.shop.find((i) => i.id === itemId);
      const classId = this.classProvider();
      if (!item) return G.t('mastery.errorUnknown');
      if (!classId) return G.t('error.chooseClass');
      const c = this.cls(classId);
      if (item.kind === 'talentPage' && this.thirdPage) return G.t('error.alreadyOwned');
      if (item.kind === 'bonus' && this.bonusTotal(c) >= this.data.bonusCap) return G.t('mastery.errorCap', { cap: this.data.bonusCap });
      if (c.marks < item.cost) return G.t('mastery.errorMarks');
      return null;
    }

    buy(itemId) {
      if (this.buyError(itemId)) return false;
      const item = this.data.shop.find((i) => i.id === itemId);
      const c = this.cls(this.classProvider());
      c.marks -= item.cost;
      if (item.kind === 'bonus') c.bonuses[item.stat] = (c.bonuses[item.stat] || 0) + 1;
      else if (item.kind === 'talentPage') this.thirdPage = true;
      else if (item.kind === 'reward') this._emit('masteryReward', { reward: item.reward });
      this._emit('masteryChanged', {});
      return true;
    }

    _bonus(stat) {
      const id = this.classProvider();
      const c = id ? this.classes[id] : null;
      if (!c || !c.bonuses[stat]) return 0;
      const item = this.data.shop.find((i) => i.kind === 'bonus' && i.stat === stat);
      return c.bonuses[stat] * item.value;
    }

    // Player-Getter (Quelle player.mastery)
    damageMult() {
      return 1 + this._bonus('damage');
    }

    hpMult() {
      return 1 + this._bonus('hp');
    }

    // 3. Talentseite (Index 2) erst nach dem Kauf
    pageUnlocked(index) {
      return index < 2 || this.thirdPage;
    }

    // ---------- Anzeige ----------

    badge(id) {
      const c = this.classes[id];
      let best = null;
      if (c) for (const b of this.data.badges) if (c.level >= b.level) best = b;
      return best;
    }

    titleId(classId) {
      return this.data.titlePrefix + classId;
    }

    // Titel-IDs, die gerade gelten (für das Titelsystem in quests.js)
    activeTitles() {
      const out = [];
      for (const [id, c] of Object.entries(this.classes)) if (c.title) out.push(this.titleId(id));
      return out;
    }
  }

  // Klassentitel mit beiden Formen („Erzmagier / Erzmagierin“); spätere Formauswahl über die Einstellungen
  G.masteryTitleText = function masteryTitleText(classId) {
    const t = G.masteryData && G.masteryData.titles[classId];
    return t ? `${t.m()} / ${t.f()}` : '';
  };

  G.MasterySystem = MasterySystem;
})();
