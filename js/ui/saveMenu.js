// Pausenmenü: Speichern, Export, Import, Sicherung, Zurücksetzen.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function formatTime(date) {
    if (!date || isNaN(date.getTime())) return G.t('save.never');
    return date.toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'medium' });
  }

  class SaveMenu {
    // mastery (optional): Klassen-Meisterschaft – „Lauf beenden“ und Häkchen „Auch Meisterschaft löschen“
    constructor({ saveManager, loop, input, playStats, settings, canOpenSettings, onSettingsChanged, mastery, onEndRun }) {
      this.mastery = mastery || null;
      this.onEndRun = onEndRun || null;
      this.save = saveManager;
      this.loop = loop;
      this.input = input;
      this.playStats = playStats;
      this.settings = settings || null;
      this.canOpenSettings = canOpenSettings || (() => true);
      this.onSettingsChanged = onSettingsChanged || null;

      this.root = document.getElementById('menu');
      this.info = document.getElementById('menu-info');
      this.exportText = document.getElementById('export-text');
      this.importText = document.getElementById('import-text');
      this.importFile = document.getElementById('import-file');
      this.importError = document.getElementById('import-error');
      this.restoreButton = document.getElementById('btn-restore');
      this.endRunButton = document.getElementById('btn-end-run');
      this.isOpen = false;

      this.root.addEventListener('click', (e) => {
        const button = e.target.closest('[data-action]');
        if (button) this.handleAction(button.dataset.action);
      });
      document.getElementById('menu-button').addEventListener('click', () => this.toggle());
      this.importFile.addEventListener('change', () => this._importFromFile());
      window.addEventListener('keydown', (e) => this._onKeyDown(e));
      if (this.settings) this._bindSettings();
    }

    // ---------- Einstellungen ----------

    _bindSettings() {
      const view = this.root.querySelector('.menu-view[data-view="settings"]');
      if (!view) return;
      this.settingsView = view;
      view.addEventListener('input', (e) => {
        const key = e.target.dataset && e.target.dataset.setting;
        if (!key) return;
        if (e.target.type === 'range') this.settings.set(key, Number(e.target.value) / 100);
        else if (e.target.type === 'checkbox') this.settings.set(key, e.target.checked);
        this._settingsChanged();
      });
      view.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-value]');
        const group = chip ? chip.closest('[data-setting]') : null;
        if (!group) return;
        this.settings.set(group.dataset.setting, chip.dataset.value);
        this._settingsChanged();
      });
    }

    _settingsChanged() {
      this._refreshSettings();
      if (this.onSettingsChanged) this.onSettingsChanged();
    }

    _refreshSettings() {
      const v = this.settingsView;
      if (!v) return;
      for (const el of v.querySelectorAll('input[data-setting]')) {
        const val = this.settings.get(el.dataset.setting);
        if (el.type === 'range') {
          el.value = Math.round(val * 100);
          const out = v.querySelector(`output[data-for="${el.dataset.setting}"]`);
          if (out) out.textContent = `${Math.round(val * 100)} %`;
        } else el.checked = !!val;
      }
      for (const group of v.querySelectorAll('.chips[data-setting]')) {
        const val = this.settings.get(group.dataset.setting);
        for (const chip of group.querySelectorAll('[data-value]')) chip.classList.toggle('active', chip.dataset.value === val);
      }
    }

    // Taste O: Einstellungen direkt öffnen/schließen
    toggleSettings() {
      if (this.isOpen && this.currentView === 'settings') this.close();
      else if (this.isOpen) this.showView('settings');
      else if (this.canOpenSettings()) {
        this.open();
        this.showView('settings');
      }
    }

    open() {
      this.isOpen = true;
      this.loop.setPaused(true, 'menu');
      this.input.clear();
      this.showView('main');
      this.root.classList.remove('hidden');
    }

    close() {
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'menu');
    }

    toggle() {
      if (this.isOpen) this.close();
      else this.open();
    }

    showView(name) {
      for (const view of this.root.querySelectorAll('.menu-view')) {
        view.classList.toggle('hidden', view.dataset.view !== name);
      }
      this.currentView = name;
      if (name === 'main') this._refreshInfo();
      if (name === 'export') this.exportText.value = this.save.exportString();
      if (name === 'settings') this._refreshSettings();
      if (name === 'import') {
        this.importText.value = '';
        this.importError.textContent = '';
      }
      const first = this.root.querySelector(`.menu-view[data-view="${name}"] button`);
      if (first) first.focus();
    }

    _refreshInfo() {
      this.info.textContent =
        G.t('save.info', { time: this.playStats.formatPlayTime(), saved: formatTime(this.save.lastSavedAt) }) +
        (G.VERSION ? G.t('save.infoVersion', { version: G.VERSION }) : '');
      this.restoreButton.classList.toggle('hidden', !this.save.hasBackup());
      this.endRunButton.classList.toggle('hidden', !(this.mastery && this.mastery.run));
    }

    _onKeyDown(e) {
      if (e.code === 'KeyO' && this.settings && !e.repeat) {
        if (e.target && (e.target.tagName === 'INPUT' && e.target.type === 'text' || e.target.tagName === 'TEXTAREA')) return;
        if (G.confirmDialog.isOpen()) return;
        e.preventDefault();
        this.toggleSettings();
        return;
      }
      if (e.code !== 'Escape') return;
      e.preventDefault();
      if (G.confirmDialog.isOpen()) G.confirmDialog.cancel();
      else if (this.isOpen && this.currentView !== 'main') this.showView('main');
      else this.toggle();
    }

    async handleAction(action) {
      switch (action) {
        case 'resume':
          this.close();
          break;
        case 'save':
          if (this.save.save('manual')) G.toast(G.t('save.saved'), 'success');
          this._refreshInfo();
          break;
        case 'show-settings':
          this.showView('settings');
          break;
        case 'show-export':
          this.showView('export');
          break;
        case 'show-import':
          this.showView('import');
          break;
        case 'back':
          this.showView('main');
          break;
        case 'copy-export':
          await this._copyExport();
          break;
        case 'download-export':
          this.save.downloadExport();
          G.toast(G.t('save.downloading'), 'success');
          break;
        case 'do-import':
          await this._import(this.importText.value);
          break;
        case 'restore-backup':
          await this._restoreBackup();
          break;
        case 'reset':
          await this._reset();
          break;
        case 'end-run':
          await this._endRun();
          break;
      }
    }

    async _copyExport() {
      const text = this.exportText.value;
      try {
        await navigator.clipboard.writeText(text);
      } catch (err) {
        // Fallback für Browser ohne Clipboard-API (z. B. bei file://)
        this.exportText.select();
        if (!document.execCommand('copy')) {
          G.toast(G.t('save.copyFailed'), 'error', 4000);
          return;
        }
      }
      G.toast(G.t('save.copied'), 'success');
    }

    async _importFromFile() {
      const file = this.importFile.files[0];
      this.importFile.value = ''; // gleiche Datei später erneut wählbar
      if (!file) return;
      try {
        const text = await file.text();
        this.importText.value = text;
        await this._import(text);
      } catch (err) {
        this.importError.textContent = G.t('save.fileUnreadable');
      }
    }

    // Vorschau des Spielstands für die Rückfrage („Magier · Stufe 34 · Welle 18 im Vulkan · gespeichert am …“)
    _previewText(info) {
      const s = info.summary;
      if (!s || !s.classId) return G.t('save.previewNoClass');
      const parts = [G.t('save.previewMain', { name: s.name || '–', class: G.classes[s.classId].name, level: s.level, wave: s.wave, world: s.world ? G.worldData.byId[s.world].name : '–' })];
      if (s.prestige > 0) parts.push(G.t('save.previewPrestige', { level: s.prestige }));
      const date = info.savedAt ? new Date(info.savedAt) : null;
      if (date && !isNaN(date.getTime())) parts.push(G.t('save.previewDate', { date: formatTime(date) }));
      return parts.join(' · ');
    }

    async _import(text) {
      this.importError.textContent = '';
      let info;
      try {
        // Erst prüfen (Format, Prüfsumme, Migration), dann fragen – so sieht man Fehler, bevor man etwas bestätigt.
        info = this.save.inspectImport(text);
      } catch (err) {
        this.importError.textContent = err.message;
        return;
      }
      const ok = await G.confirmDialog({
        title: G.t('save.importTitle'),
        text: `${this._previewText(info)}. ${G.t('save.importText')}`,
        confirmLabel: G.t('import.button'),
      });
      if (!ok) return;
      try {
        this.save.importInspected(info);
        G.toast(G.t('save.imported'), 'success');
        this.close();
      } catch (err) {
        this.importError.textContent = err.message;
      }
    }

    async _restoreBackup() {
      const ok = await G.confirmDialog({
        title: G.t('save.restoreTitle'),
        text: G.t('save.restoreText'),
        confirmLabel: G.t('save.restoreConfirm'),
      });
      if (!ok) return;
      try {
        this.save.restoreBackup();
        G.toast(G.t('save.restored'), 'success');
        this.close();
      } catch (err) {
        G.toast(err.message, 'error', 4000);
      }
    }

    // Lauf jetzt werten (Klassen-Meisterschaft)
    async _endRun() {
      if (!this.mastery || !this.mastery.run) return;
      const ok = await G.confirmDialog({
        title: G.t('save.endRunTitle'),
        text: G.t('save.endRunText', { min: G.masteryData.minWaves }),
        confirmLabel: G.t('pause.endRun'),
        danger: false,
      });
      if (!ok) return;
      if (this.onEndRun) this.onEndRun();
      this.close();
    }

    async _reset() {
      const ok = await G.confirmDialog({
        title: G.t('save.resetTitle'),
        text: G.t('save.resetText'),
        confirmLabel: G.t('save.resetConfirm'),
        checkbox: this.mastery ? G.t('save.resetMastery') : null,
      });
      if (!ok) return;
      const wipeMastery = this.mastery && G.confirmDialog.checked;
      this.save.resetAll();
      // Meisterschaft übersteht das Zurücksetzen – außer mit Häkchen
      if (wipeMastery) {
        this.mastery.wipe();
        this.save.save('reset');
      }
      G.toast(G.t('save.wasReset'), 'info');
      this.close();
    }
  }

  G.SaveMenu = SaveMenu;
})();
