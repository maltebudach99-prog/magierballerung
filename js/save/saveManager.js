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
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const EXPORT_PREFIX = 'MAGIERBALLERUNG-SAVE:';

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
    if (!isPlainObject(save)) throw new SaveError('Der Spielstand ist kein gültiges Datenobjekt.');
    if (save.game !== gameId) throw new SaveError('Dieser Spielstand gehört nicht zu diesem Spiel.');
    if (!Number.isInteger(save.version) || save.version < 1) {
      throw new SaveError('Der Spielstand hat keine gültige Versionsnummer.');
    }
    if (!isPlainObject(save.data)) throw new SaveError('Im Spielstand fehlen die Spieldaten.');
  }

  // Bringt einen Spielstand Schritt für Schritt auf targetVersion. Das Original bleibt unverändert.
  function migrateSave(save, targetVersion, steps) {
    const fromVersion = save.version;
    if (fromVersion > targetVersion) {
      throw new SaveError(
        `Der Spielstand stammt aus einer neueren Spielversion (Format ${fromVersion}, unterstützt bis ${targetVersion}).`
      );
    }
    let current = JSON.parse(JSON.stringify(save));
    let version = fromVersion;
    while (version < targetVersion) {
      const step = steps[version];
      if (typeof step !== 'function') {
        throw new SaveError(`Keine Migration von Format ${version} auf ${version + 1} vorhanden.`);
      }
      const next = step(current);
      if (!isPlainObject(next) || !isPlainObject(next.data)) {
        throw new SaveError(`Die Migration von Format ${version} auf ${version + 1} ist fehlgeschlagen.`);
      }
      version += 1;
      next.version = version;
      current = next;
    }
    return { save: current, fromVersion, migrated: version !== fromVersion };
  }

  // Liest Text aus Export-Code (mit Präfix) oder reinem JSON.
  function parseSaveText(text) {
    const trimmed = String(text == null ? '' : text).trim();
    if (!trimmed) throw new SaveError('Es wurde kein Spielstand eingegeben.');

    let json;
    if (trimmed.startsWith(EXPORT_PREFIX)) {
      try {
        json = G.base64.decode(trimmed.slice(EXPORT_PREFIX.length));
      } catch (err) {
        throw new SaveError('Der Spielstand-Code ist beschädigt oder unvollständig.');
      }
    } else if (trimmed.startsWith('{')) {
      json = trimmed;
    } else {
      throw new SaveError('Unbekanntes Format. Erwartet wird ein exportierter Spielstand.');
    }

    try {
      return JSON.parse(json);
    } catch (err) {
      throw new SaveError('Der Spielstand konnte nicht gelesen werden (ungültige Daten).');
    }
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
        this._emit('error', { action: 'save', message: 'Speichern nicht möglich: Der Browser erlaubt keinen lokalen Speicher.' });
        return false;
      }
      try {
        this.storage.setItem(this.storageKey, JSON.stringify(this.createSnapshot()));
        this.lastSavedAt = new Date();
        this._emit('saved', { reason });
        return true;
      } catch (err) {
        const detail = err && err.name === 'QuotaExceededError' ? 'Der Speicher ist voll.' : String(err && err.message);
        this._emit('error', { action: 'save', message: `Speichern fehlgeschlagen: ${detail}` });
        return false;
      }
    }

    // ----- Laden -----

    load() {
      if (!this.storage) {
        this._resetSystems();
        this._emit('error', { action: 'load', message: 'Lokaler Speicher nicht verfügbar. Fortschritt wird nicht gespeichert.' });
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
          throw new SaveError('Der gespeicherte Spielstand ist beschädigt.');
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
          message: `${err.message} Ein neuer Spielstand wurde gestartet, der alte liegt als Sicherung vor.`,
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
          message: `Einige Daten konnten nicht geladen werden und wurden zurückgesetzt: ${failed.join(', ')}.`,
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
      if (!raw) throw new SaveError('Es ist keine Sicherung vorhanden.');
      const prepared = this._prepare(parseSaveText(raw));
      this._backupCurrentState();
      this._applyData(prepared.save.data);
      this.save('restore');
      return this._finishLoad('restored');
    }

    // ----- Export / Import -----

    exportString() {
      return EXPORT_PREFIX + G.base64.encode(JSON.stringify(this.createSnapshot()));
    }

    exportFileName(date = new Date()) {
      const stamp =
        `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
        `_${pad2(date.getHours())}-${pad2(date.getMinutes())}`;
      return `${this.exportFilePrefix}_${stamp}.txt`;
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
    importString(text) {
      const prepared = this._prepare(parseSaveText(text));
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
  G.SaveFormat = Object.freeze({ EXPORT_PREFIX, validateSave, migrateSave, parseSaveText });
})();
