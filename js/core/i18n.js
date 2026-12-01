// Mehrsprachigkeit: G.t('schlüssel', { werte }) liefert den Anzeige-Text der aktiven Sprache.
// Fehlt ein Text in der aktiven Sprache, gilt immer Deutsch (G.langData.de). Fehlt er auch dort,
// erscheint sichtbar ⟦schlüssel⟧ (Tests finden das). Nur Anzeige-Texte – nie IDs oder Speicherschlüssel.
// Platzhalter: {name}. Mehrzahl: Wert als Objekt { one, other } und Zahl in vars.count.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  G.langData = G.langData || {};

  const FALLBACK = 'de';
  let lang = FALLBACK;
  const missing = new Set();
  const compiled = new Map(); // Text → [Text, Name, Text, Name, …] (einmal zerlegt, danach nur noch zusammensetzen)
  const pluralRules = {};

  function lookup(key) {
    const active = G.langData[lang];
    if (active && active[key] !== undefined) return active[key];
    const de = G.langData[FALLBACK];
    return de ? de[key] : undefined;
  }

  function pluralForm(count) {
    if (count === 1) return 'one';
    if (typeof Intl === 'undefined' || !Intl.PluralRules) return 'other';
    if (!pluralRules[lang]) pluralRules[lang] = new Intl.PluralRules(lang);
    return pluralRules[lang].select(count);
  }

  function parts(text) {
    let p = compiled.get(text);
    if (!p) {
      p = text.split(/\{(\w+)\}/);
      compiled.set(text, p);
    }
    return p;
  }

  G.t = function t(key, vars) {
    let text = lookup(key);
    if (text === undefined || text === null) {
      missing.add(key);
      return `⟦${key}⟧`;
    }
    if (typeof text === 'object') {
      const form = pluralForm(vars ? Number(vars.count) : NaN);
      text = text[form] !== undefined ? text[form] : text.other;
    }
    if (!vars || text.indexOf('{') < 0) return text;
    const p = parts(text);
    let out = p[0];
    for (let i = 1; i < p.length; i += 2) {
      const v = vars[p[i]];
      out += (v === undefined ? `{${p[i]}}` : v) + p[i + 1];
    }
    return out;
  };

  G.i18n = {
    FALLBACK,
    get lang() {
      return lang;
    },
    // Sprache wechseln (noch ohne sichtbaren Schalter – kommt, wenn eine Sprache vollständig ist)
    setLang(code) {
      if (!G.langData[code]) return false;
      lang = code;
      return true;
    },
    has(key) {
      return lookup(key) !== undefined;
    },
    languages() {
      return Object.keys(G.langData);
    },
    // Feste Texte im HTML: data-i18n (Textinhalt), data-i18n-title, data-i18n-aria, data-i18n-placeholder.
    // Einmal beim Start bzw. nach einem Sprachwechsel – nie im Game Loop.
    apply(root) {
      const scope = root || document;
      for (const el of scope.querySelectorAll('[data-i18n]')) el.textContent = G.t(el.dataset.i18n);
      for (const el of scope.querySelectorAll('[data-i18n-title]')) el.title = G.t(el.dataset.i18nTitle);
      for (const el of scope.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', G.t(el.dataset.i18nAria));
      for (const el of scope.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = G.t(el.dataset.i18nPlaceholder);
    },
    missing, // Schlüssel, die bisher in keiner Sprache gefunden wurden
  };
})();
