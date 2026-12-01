// Patchnotes-Menü (Taste N): alle Versionen mit Neuerungen. Nach einem Update öffnet es sich
// einmal automatisch mit "Neu in Version …". Daten: js/data/patchnotes.js.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  class PatchNotesMenu {
    // onSeen(): beim Schließen – zuletzt gesehene Version speichern
    constructor({ patchNotes, loop, input, canOpen, onSeen }) {
      this.patchNotes = patchNotes;
      this.data = patchNotes.data;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onSeen = onSeen;
      this.isOpen = false;
      this.root = document.getElementById('patchnotes');
      this.content = document.getElementById('patchnotes-content');
      this.subtitle = document.getElementById('patchnotes-subtitle');

      document.getElementById('patchnotes-button').addEventListener('click', () => this.toggle());
      document.getElementById('patchnotes-close').addEventListener('click', () => this.close());
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'KeyN' && !e.repeat) {
          if (this.isOpen || (!this.loop.paused && this.canOpen())) this.toggle();
          e.preventDefault();
        } else if (e.code === 'Escape' && this.isOpen && !G.confirmDialog.isOpen()) {
          this.close();
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      }, true);
    }

    toggle() {
      if (this.isOpen) this.close();
      else this.open();
    }

    // auto: nach einem Update (zeigt "Neu in Version …" oben, ignoriert ein pausiertes Spiel)
    open(auto) {
      if (this.isOpen || (!auto && !this.canOpen())) return;
      this.isOpen = true;
      this.render(!!auto);
      this.root.classList.remove('hidden');
      this.content.scrollTop = 0;
      this.input.clear();
      this.loop.setPaused(true, 'patchnotes');
    }

    // silent: schließen, ohne die Version als gesehen zu markieren (z. B. beim Laden eines Spielstands)
    close(silent) {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'patchnotes');
      if (silent) return;
      const wasNew = this.patchNotes.shouldShow();
      this.patchNotes.markSeen();
      if (wasNew && this.onSeen) this.onSeen();
    }

    _versionCard(v, highlight) {
      const d = this.data;
      const current = G.compareVersions(v.version, this.patchNotes.currentVersion) === 0;
      const inWork = !v.date;
      let html = `<article class="pn-card${highlight ? ' pn-new' : ''}${inWork ? ' pn-wip' : ''}">`;
      html += `<header class="pn-head"><h2>${G.t('patchnotes.version', { version: esc(v.version) })}</h2><span class="pn-title">${esc(v.title)}</span>` +
        `<span class="pn-date">${inWork ? G.t('patchnotes.inWork') : esc(v.date)}</span>${current ? `<span class="pn-badge">${G.t('patchnotes.yourVersion')}</span>` : ''}</header>`;
      for (const name of d.sectionOrder) {
        const items = v.sections[name];
        if (!items || !items.length) continue;
        html += `<h3 class="pn-section">${d.sectionIcons[name] || ''} ${esc(name)}</h3><ul class="pn-list">`;
        for (const it of items) html += `<li>${esc(it)}</li>`;
        html += '</ul>';
      }
      return html + '</article>';
    }

    render(auto) {
      const unseen = auto ? this.patchNotes.unseenVersions() : [];
      const unseenSet = new Set(unseen.map((v) => v.version));
      this.subtitle.textContent = auto && unseen.length
        ? G.t('patchnotes.newIn', { version: this.patchNotes.currentVersion })
        : G.t('patchnotes.youPlay', { version: this.patchNotes.currentVersion });
      let html = '';
      if (auto && unseen.length) {
        html += `<p class="pn-intro">${G.t('patchnotes.intro')}</p>`;
        for (const v of unseen) html += this._versionCard(v, true);
        const older = this.data.versions.filter((v) => !unseenSet.has(v.version) && G.compareVersions(v.version, this.patchNotes.currentVersion) <= 0);
        if (older.length) {
          html += `<details class="pn-older"><summary>${G.t('patchnotes.older', { count: older.length })}</summary>`;
          for (const v of older) html += this._versionCard(v, false);
          html += '</details>';
        }
      } else {
        for (const v of this.data.versions) html += this._versionCard(v, false);
      }
      this.content.innerHTML = html;
    }
  }

  G.PatchNotesMenu = PatchNotesMenu;
})();
