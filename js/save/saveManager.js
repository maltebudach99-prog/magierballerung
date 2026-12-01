// Zentrales Speichersystem.
//
// Jedes Spielsystem meldet sich mit einem eindeutigen Schlüssel an:
//   saveManager.register('player', {
//     serialize()      { return { x, y }; },   // aktuellen Zustand als reines Datenobjekt liefern
//     deserialize(d)   { ... },                // Zustand aus gespeicherten Daten wiederherstellen
//     reset()          { ... },                // Neuer Spielstand / Daten fehlen
//   });
//
// Format im localStorage:
//   { game: 'magierballerung', version: 1, savedAt: '2026-…', data: { player: {...}, ... } }
//
// Export (ab 0.3, Datei „.mbsave“ und kopierbarer Text – gleicher Inhalt, taugt später als Steam-Cloud-Datei):
//   'MBSAVE2:' + Base64(JSON { game, format: 2, gameVersion, savedAt, summary, checksum, save })
//   save = Spielstand wie oben, checksum = FNV-1a (32 Bit, hex) über JSON.stringify(save) – erkennt beschädigte
//   oder von Hand veränderte Dateien. Ältere Exporte ('MAGIERBALLERUNG-SAVE:' + Base64, reines JSON) bleiben lesbar.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const EXPORT_PREFIX = 'MAGIERBALLERUNG-SAVE:'; // bis 0.2 (wird weiter gelesen)
  const MBSAVE_PREFIX = 'MBSAVE2:';               // ab 0.3
  const FILE_EXTENSION = '.mbsave';

  class SaveError extends Error {
    constructor(message) {
      super(message);
      this.name = 'SaveError';
    }
  }

  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  // ---------- Reine Hilfsfunktionen (ohne Seiteneffekte, testbar) ----------

  function validateSave(save, gameId) {
    if (!isPlainObject(save)) throw new SaveError(G.t('saveError.notObject'));
    if (save.game !== gameId) throw new SaveError(G.t('saveError.wrongGame'));
    if (!Number.isInteger(save.version) || save.version < 1) {
      throw new SaveError(G.t('saveError.noVersion'));
    }
    if (!isPlainObject(save.data)) throw new SaveError(G.t('saveError.noData'));
  }

  // Bringt einen Spielstand Schritt für Schritt auf targetVersion. Das Original bleibt unverändert.
  function migrateSave(save, targetVersion, steps) {
    const fromVersion = save.version;
    if (fromVersion > targetVersion) {
      throw new SaveError(
        G.t('saveError.newerVersion', { from: fromVersion, to: targetVersion })
      );
    }
    let current = JSON.parse(JSON.stringify(save));
    let version = fromVersion;
    while (version < targetVersion) {
      const step = steps[version];
      if (typeof step !== 'function') {
        throw new SaveError(G.t('saveError.noMigration', { from: version, to: version + 1 }));
      }
      const next = step(current);
      if (!isPlainObject(next) || !isPlainObject(next.data)) {
        throw new SaveError(G.t('saveError.migrationFailed', { from: version, to: version + 1 }));
      }
      version += 1;
      next.version = version;
      current = next;
    }
    return { save: current, fromVersion, migrated: version !== fromVersion };
  }

  // Prüfsumme FNV-1a (32 Bit) als 8-stellige Hexzahl
  function checksum(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  // Exporthülle (Format 2) um einen Spielstand
  function buildEnvelope(save, gameVersion, summary) {
    return { game: save.game, format: 2, gameVersion: gameVersion || null, savedAt: save.savedAt, summary: summary || null, checksum: checksum(JSON.stringify(save)), save };
  }

  // Hülle prüfen (Format, Prüfsumme) und den Spielstand darin zurückgeben
  function openEnvelope(env) {
    if (!isPlainObject(env) || env.format !== 2 || !isPlainObject(env.save)) throw new SaveError(G.t('saveError.unknownFormat'));
    if (typeof env.checksum !== 'string' || env.checksum !== checksum(JSON.stringify(env.save))) throw new SaveError(G.t('saveError.checksum'));
    return env.save;
  }

  // Liest Text aus Export-Code (Format 2 „MBSAVE2:“, alter Code „MAGIERBALLERUNG-SAVE:“) oder reinem JSON.
  function parseSaveText(text) {
    const trimmed = String(text == null ? '' : text).trim();
    if (!trimmed) throw new SaveError(G.t('saveError.empty'));

    let json;
    if (trimmed.startsWith(MBSAVE_PREFIX)) {
      let env;
      try {
        env = JSON.parse(G.base64.decode(trimmed.slice(MBSAVE_PREFIX.length)));
      } catch (err) {
        throw new SaveError(G.t('saveError.corruptCode'));
      }
      return openEnvelope(env);
    }
    if (trimmed.startsWith(EXPORT_PREFIX)) {
      try {
        json = G.base64.decode(trimmed.slice(EXPORT_PREFIX.length));
      } catch (err) {
        throw new SaveError(G.t('saveError.corruptCode'));
      }
    } else if (trimmed.startsWith('{')) {
      json = trimmed;
    } else {
      throw new SaveError(G.t('saveError.unknownFormat'));
    }

    let parsed;
    try {
      parsed = JSON.parse(json);
    } catch (err) {
      throw new SaveError(G.t('saveError.invalidData'));
    }
    // Hülle als reines JSON (z. B. ausgepackte .mbsave-Datei)
    return isPlainObject(parsed) && parsed.format === 2 && 'checksum' in parsed ? openEnvelope(parsed) : parsed;
  }

  function defaultStorage() {
    try {
      return window.localStorage;
    } catch (err) {
      return null;
    }
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  // ---------- SaveManager ----------

  class SaveManager {
    constructor(options) {
      this.gameId = options.gameId;
      this.storageKey = options.storageKey;
      this.backupKey = options.backupKey;
      this.autosaveIntervalMs = options.autosaveIntervalMs;
      this.exportFilePrefix = options.exportFilePrefix || 'spielstand';
      this.version = options.migrations.CURRENT_VERSION;
      this.steps = options.migrations.steps;
      this.storage = options.storage !== undefined ? options.storage : defaultStorage();

      this.gameVersion = options.gameVersion || null;
      this.summarize = options.summarize || null; // (data) => { classId, level, wave, world, … } für Vorschau/Exporthülle
      this.systems = new Map();
      this.listeners = new Map();
      this.lastSavedAt = null;
      this._autosaveTimer = null;

      this._onPageHide = () => this.save('close');
      this._onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') this.save('hidden');
      };
    }

    // ----- Registrierung & Events -----

    register(key, handlers) {
      if (this.systems.has(key)) throw new Error(`Speicher-Schlüssel "${key}" ist bereits registriert.`);
      for (const fn of ['serialize', 'deserialize', 'reset']) {
        if (typeof handlers[fn] !== 'function') {
          throw new Error(`System "${key}" braucht eine Funktion "${fn}".`);
        }
      }
      this.systems.set(key, handlers);
    }

    on(eventName, callback) {
      if (!this.listeners.has(eventName)) this.listeners.set(eventName, []);
      this.listeners.get(eventName).push(callback);
    }

    _emit(eventName, payload) {
      const list = this.listeners.get(eventName);
      if (!list) return;
      for (const cb of list) cb(payload);
    }

    // ----- Speichern -----

    createSnapshot() {
      const data = {};
      for (const [key, system] of this.systems) data[key] = system.serialize();
      return { game: this.gameId, version: this.version, savedAt: new Date().toISOString(), data };
    }

    save(reason = 'manual') {
      if (!this.storage) {
        this._emit('error', { action: 'save', message: G.t('saveError.noStorageSave') });
        return false;
      }
      try {
        this.storage.setItem(this.storageKey, JSON.stringify(this.createSnapshot()));
        this.lastSavedAt = new Date();
        this._emit('saved', { reason });
        return true;
      } catch (err) {
        const detail = err && err.name === 'QuotaExceededError' ? G.t('saveError.quota') : String(err && err.message);
        this._emit('error', { action: 'save', message: G.t('saveError.saveFailed', { detail }) });
        return false;
      }
    }

    // ----- Laden -----

    load() {
      if (!this.storage) {
        this._resetSystems();
        this._emit('error', { action: 'load', message: G.t('saveError.noStorageLoad') });
        return this._finishLoad('unavailable');
      }

      const raw = this.storage.getItem(this.storageKey);
      if (raw === null) {
        this._resetSystems();
        return this._finishLoad('new');
      }

      try {
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (err) {
          throw new SaveError(G.t('saveError.corruptStored'));
        }
        const prepared = this._prepare(parsed);
        this._applyData(prepared.save.data);
        if (prepared.migrated) {
          this._writeBackup(raw); // Original vor der Migration aufbewahren
          this.save('migration');
          return this._finishLoad('migrated', { fromVersion: prepared.fromVersion });
        }
        this.lastSavedAt = parsed.savedAt ? new Date(parsed.savedAt) : null;
        return this._finishLoad('loaded');
      } catch (err) {
        this._writeBackup(raw);
        this._resetSystems();
        this._emit('error', {
          action: 'load',
          message: G.t('saveError.startedNew', { error: err.message }),
        });
        return this._finishLoad('corrupt');
      }
    }

    _finishLoad(status, extra) {
      const result = Object.assign({ status }, extra);
      this._emit('loaded', result);
      return result;
    }

    // Prüfen + migrieren, ohne den aktuellen Spielzustand anzufassen.
    _prepare(parsed) {
      validateSave(parsed, this.gameId);
      const result = migrateSave(parsed, this.version, this.steps);
      validateSave(result.save, this.gameId);
      return result;
    }

    _applyData(data) {
      const failed = [];
      for (const [key, system] of this.systems) {
        const slice = data[key];
        try {
          if (slice === undefined) system.reset();
          else system.deserialize(slice);
        } catch (err) {
          failed.push(key);
          system.reset();
        }
      }
      if (failed.length > 0) {
        this._emit('error', {
          action: 'load',
          message: G.t('saveError.partial', { keys: failed.join(', ') }),
        });
      }
    }

    _resetSystems() {
      for (const system of this.systems.values()) system.reset();
    }

    // ----- Sicherung (ein Slot) -----

    _writeBackup(raw) {
      if (!this.storage || raw == null) return;
      try {
        this.storage.setItem(this.backupKey, raw);
      } catch (err) {
        // Sicherung ist optional – Fehler hier dürfen das Spiel nicht blockieren.
      }
    }

    _backupCurrentState() {
      this._writeBackup(JSON.stringify(this.createSnapshot()));
    }

    hasBackup() {
      return !!this.storage && this.storage.getItem(this.backupKey) !== null;
    }

    // Tauscht aktuellen Stand und Sicherung (zweimal ausführen = rückgängig).
    restoreBackup() {
      const raw = this.storage && this.storage.getItem(this.backupKey);
      if (!raw) throw new SaveError(G.t('saveError.noBackup'));
      const prepared = this._prepare(parseSaveText(raw));
      this._backupCurrentState();
      this._applyData(prepared.save.data);
      this.save('restore');
      return this._finishLoad('restored');
    }

    // ----- Export / Import -----

    // Export im Format 2 (Text und .mbsave-Datei identisch)
    exportString() {
      const save = this.createSnapshot();
      const summary = this.summarize ? this._safeSummary(save.data) : null;
      return MBSAVE_PREFIX + G.base64.encode(JSON.stringify(buildEnvelope(save, this.gameVersion, summary)));
    }

    _safeSummary(data) {
      try {
        return this.summarize(data);
      } catch (err) {
        return null; // Vorschau ist nur Anzeige – ein ungewöhnlicher Stand darf den Export nie verhindern
      }
    }

    // Import prüfen, ohne etwas zu ändern: wirft SaveError, sonst Vorschau für die Rückfrage
    inspectImport(text) {
      const prepared = this._prepare(parseSaveText(text));
      return {
        prepared,
        fromVersion: prepared.fromVersion,
        savedAt: prepared.save.savedAt || null,
        summary: this.summarize ? this._safeSummary(prepared.save.data) : null,
      };
    }

    exportFileName(date = new Date()) {
      const stamp =
        `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
        `_${pad2(date.getHours())}-${pad2(date.getMinutes())}`;
      return `${this.exportFilePrefix}_${stamp}${FILE_EXTENSION}`;
    }

    downloadExport() {
      const blob = new Blob([this.exportString()], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = this.exportFileName();
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // Wirft SaveError bei ungültigem Text; der aktuelle Stand bleibt dann unverändert.
    // Vor dem Überschreiben wird der aktuelle Stand als Sicherung abgelegt (inkl. Legendär/MIMO, auch vom Boden).
    importString(text) {
      return this.importInspected(this.inspectImport(text));
    }

    importInspected(info) {
      const prepared = info.prepared;
      this._backupCurrentState();
      this._applyData(prepared.save.data);
      this.save('import');
      return this._finishLoad('imported', { fromVersion: prepared.fromVersion });
    }

    // ----- Zurücksetzen -----

    resetAll() {
      this._backupCurrentState();
      if (this.storage) this.storage.removeItem(this.storageKey);
      this._resetSystems();
      this.save('reset');
      return this._finishLoad('reset');
    }

    // ----- Autosave -----

    startAutosave() {
      if (this._autosaveTimer !== null) return;
      this._autosaveTimer = setInterval(() => this.save('autosave'), this.autosaveIntervalMs);
      window.addEventListener('pagehide', this._onPageHide);
      window.addEventListener('beforeunload', this._onPageHide);
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }

    stopAutosave() {
      if (this._autosaveTimer === null) return;
      clearInterval(this._autosaveTimer);
      this._autosaveTimer = null;
      window.removeEventListener('pagehide', this._onPageHide);
      window.removeEventListener('beforeunload', this._onPageHide);
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
  }

  G.SaveError = SaveError;
  G.SaveManager = SaveManager;
  G.SaveFormat = Object.freeze({ EXPORT_PREFIX, MBSAVE_PREFIX, FILE_EXTENSION, validateSave, migrateSave, parseSaveText, checksum, buildEnvelope });
})();
