// Patchnotes: merkt sich die zuletzt gesehene Version und entscheidet, ob die Neuerungen
// nach einem Update einmal automatisch angezeigt werden. Daten: js/data/patchnotes.js.
// reset() behält den Wert absichtlich (wie Einstellungen): Nach "Zurücksetzen" kein erneutes Popup.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // "0.0.1" < "0.1" < "0.1.2" < "1.0" – fehlende Stellen zählen als 0
  function compareVersions(a, b) {
    const pa = String(a).split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b).split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d !== 0) return d < 0 ? -1 : 1;
    }
    return 0;
  }

  function isVersion(v) {
    return typeof v === 'string' && /^\d+(\.\d+){0,2}$/.test(v);
  }

  class PatchNotesSystem {
    constructor({ data, currentVersion }) {
      this.data = data;
      this.currentVersion = currentVersion;
      this.lastSeen = null; // null = noch nie gesehen (neuer Spielstand)
    }

    reset() {}

    // Erstes Spiel überhaupt: aktuelle Version gilt als gesehen (kein Popup für neue Spieler)
    markNewPlayer() {
      if (this.lastSeen === null) this.lastSeen = this.currentVersion;
    }

    markSeen() {
      this.lastSeen = this.currentVersion;
    }

    shouldShow() {
      return this.lastSeen !== null && compareVersions(this.lastSeen, this.currentVersion) < 0;
    }

    // Veröffentlichte Versionen, die neuer sind als die zuletzt gesehene (bis zur aktuellen)
    unseenVersions() {
      if (this.lastSeen === null) return [];
      return this.data.versions.filter(
        (v) => compareVersions(v.version, this.lastSeen) > 0 && compareVersions(v.version, this.currentVersion) <= 0
      );
    }

    serialize() {
      return { lastSeen: this.lastSeen };
    }

    deserialize(d) {
      this.lastSeen = isVersion(d.lastSeen) ? d.lastSeen : null;
    }
  }

  G.PatchNotesSystem = PatchNotesSystem;
  G.compareVersions = compareVersions;
})();
