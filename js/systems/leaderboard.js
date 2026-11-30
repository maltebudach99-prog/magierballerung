// Lokale Rangliste: ein Eintrag pro Durchlauf (vom Klassenstart bis zum Zurücksetzen).
// Bleibt beim Zurücksetzen des Spielstands erhalten – dafür ist sie da.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const MAX_STORED = 50;

  class Leaderboard {
    constructor({ size }) {
      this.size = size || 10;
      this.runs = [];
      this.nextId = 1;
      this.currentRunId = null;
    }

    // Beim Zurücksetzen nur den laufenden Durchlauf beenden, Einträge behalten
    reset() {
      this.currentRunId = null;
    }

    current() {
      return this.runs.find((r) => r.id === this.currentRunId) || null;
    }

    startRun(classId, date, prestige) {
      const run = { id: this.nextId++, classId, wave: 1, level: 1, date: (date || new Date()).toISOString(), title: null, world: null, prestige: prestige || 0 };
      this.runs.push(run);
      this.currentRunId = run.id;
      this._trim();
      return run;
    }

    // Fortschritt des laufenden Durchlaufs (nur Bestwerte)
    update(wave, level, title, worldId) {
      const run = this.current();
      if (!run) return;
      if (wave > run.wave || (wave === run.wave && !run.world)) {
        run.wave = wave;
        if (worldId) run.world = worldId; // Welt, in der die beste Welle erreicht wurde
      }
      if (level > run.level) run.level = level;
      if (title !== undefined) run.title = title;
    }

    sorted() {
      return this.runs.slice().sort((a, b) => b.wave - a.wave || b.level - a.level || a.date.localeCompare(b.date));
    }

    top() {
      return this.sorted().slice(0, this.size);
    }

    rankOf(runId) {
      return this.sorted().findIndex((r) => r.id === runId) + 1;
    }

    _trim() {
      if (this.runs.length <= MAX_STORED) return;
      const keep = new Set(this.sorted().slice(0, MAX_STORED - 1).map((r) => r.id));
      if (this.currentRunId) keep.add(this.currentRunId);
      this.runs = this.runs.filter((r) => keep.has(r.id));
    }

    serialize() {
      return { runs: this.runs.map((r) => Object.assign({}, r)), nextId: this.nextId, currentRunId: this.currentRunId };
    }

    deserialize(d) {
      this.runs = [];
      if (Array.isArray(d.runs)) {
        for (const r of d.runs) {
          if (!r || !Number.isInteger(r.id) || !G.classes[r.classId] || typeof r.date !== 'string') continue;
          this.runs.push({
            id: r.id,
            classId: r.classId,
            wave: Number.isInteger(r.wave) && r.wave > 0 ? r.wave : 1,
            level: Number.isInteger(r.level) && r.level > 0 ? r.level : 1,
            date: r.date,
            title: typeof r.title === 'string' ? r.title : null,
            world: typeof r.world === 'string' && (!G.worldData || G.worldData.byId[r.world]) ? r.world : null,
            prestige: Number.isInteger(r.prestige) && r.prestige > 0 ? r.prestige : 0,
          });
        }
      }
      const maxId = this.runs.reduce((m, r) => Math.max(m, r.id), 0);
      this.nextId = Math.max(Number.isInteger(d.nextId) ? d.nextId : 1, maxId + 1);
      this.currentRunId = this.runs.some((r) => r.id === d.currentRunId) ? d.currentRunId : null;
      this._trim();
    }
  }

  G.Leaderboard = Leaderboard;
})();
