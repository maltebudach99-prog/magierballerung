// Einstellungen: Lautstärke, Effektqualität, Schadenszahlen, Bildschirmwackeln.
// Werden gespeichert und überstehen "Spielstand zurücksetzen" (reset() behält die Werte).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class SettingsSystem {
    constructor({ data }) {
      this.data = data;
      this.values = Object.assign({}, data.settingsDefaults);
      this.listeners = [];
    }

    // Absichtlich ohne Wirkung: Einstellungen gehören dem Gerät, nicht dem Spielstand
    reset() {}

    get(key) {
      return this.values[key];
    }

    set(key, value) {
      const def = this.data.settingsDefaults;
      if (!(key in def)) return false;
      let v = value;
      if (typeof def[key] === 'number') v = Math.max(0, Math.min(1, Number(value) || 0));
      else if (typeof def[key] === 'boolean') v = !!value;
      else if (key === 'quality' && !this.data.quality[value]) return false;
      this.values[key] = v;
      for (const fn of this.listeners) fn(key, v);
      return true;
    }

    onChange(fn) {
      this.listeners.push(fn);
    }

    qualityPreset() {
      return this.data.quality[this.values.quality] || this.data.quality.high;
    }

    serialize() {
      return Object.assign({}, this.values);
    }

    deserialize(d) {
      const def = this.data.settingsDefaults;
      for (const key of Object.keys(def)) {
        if (d[key] === undefined) continue;
        if (typeof def[key] === typeof d[key]) this.set(key, d[key]);
      }
    }
  }

  G.SettingsSystem = SettingsSystem;
})();
