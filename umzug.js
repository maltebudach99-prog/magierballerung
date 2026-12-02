// Umzugsseite (läuft auf der ALTEN Adresse https://maltebudach99-prog.github.io/magierballerung/, Release 0.3.3).
// Liest den Spielstand aus dem localStorage der alten Adresse und schickt ihn im Adress-Fragment (#umzug=…) an
// https://mimofantasy.de/. Das Fragment wird vom Browser nicht an den Server gesendet; die neue Seite entfernt es
// sofort und prüft Prüfsumme, Spiel und Format (js/save/transfer.js + saveManager.inspectImport).
// Eigenständig (ohne Spielcode), damit die Umzugsseite auch ohne die übrigen Spieldateien funktioniert.
// Format der Hülle wie der Export ab 0.3 („.mbsave“): { game, format: 2, gameVersion, savedAt, summary, checksum, save }.
(function (root) {
  'use strict';

  const TARGET = 'https://mimofantasy.de/';
  const STORAGE_KEY = 'magierballerung.save';   // Speicherschlüssel bleiben beim Umzug unverändert
  const GAME_ID = 'magierballerung';
  const FRAGMENT_KEY = 'umzug';
  const MAX_URL_LENGTH = 1500000;                // darüber nur der Datei-Weg
  const FILE_PREFIX = 'MBSAVE2:';

  // Prüfsumme FNV-1a (32 Bit) – identisch mit G.SaveFormat.checksum im Spiel
  function checksum(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  function bytesToBinary(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return binary;
  }

  // Base64 wie G.base64.encode (UTF-8)
  function base64(text) {
    return btoa(bytesToBinary(new TextEncoder().encode(String(text))));
  }

  // Base64url (für das Fragment: ohne +, / und =)
  function base64Url(bytes) {
    return btoa(bytesToBinary(bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  async function deflate(text) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      const stream = new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (err) {
      return null; // Rückfall: unkomprimiert
    }
  }

  // Gespeicherten Rohtext prüfen und als Spielstand-Objekt zurückgeben (wirft bei ungültigen Daten)
  function parseStored(raw) {
    const save = JSON.parse(raw);
    if (!save || typeof save !== 'object' || save.game !== GAME_ID || !save.data || typeof save.data !== 'object') {
      throw new Error('Kein gültiger Spielstand');
    }
    return save;
  }

  function envelope(save) {
    return { game: save.game, format: 2, gameVersion: null, savedAt: save.savedAt || null, summary: null, checksum: checksum(JSON.stringify(save)), save };
  }

  // Fragment ohne „#“: „umzug=z.<base64url>“ (komprimiert) oder „umzug=p.<base64url>“ (Rückfall)
  async function buildFragment(raw, opts) {
    const text = JSON.stringify(envelope(parseStored(raw)));
    const z = opts && opts.noCompression ? null : await deflate(text);
    if (z) return `${FRAGMENT_KEY}=z.${base64Url(z)}`;
    return `${FRAGMENT_KEY}=p.${base64Url(new TextEncoder().encode(text))}`;
  }

  async function transferUrl(raw, opts) {
    return `${TARGET}#${await buildFragment(raw, opts)}`;
  }

  // Inhalt der .mbsave-Datei (für den Import auf der neuen Seite)
  function fileText(raw) {
    return FILE_PREFIX + base64(JSON.stringify(envelope(parseStored(raw))));
  }

  // Kurze Vorschau für die Umzugsseite (Name, Stufe, Welle)
  function summary(raw) {
    const d = parseStored(raw).data;
    return {
      name: d.stats && typeof d.stats.playerName === 'string' ? d.stats.playerName : '',
      level: d.progression && Number.isFinite(d.progression.level) ? d.progression.level : 0,
      wave: d.waves && Number.isFinite(d.waves.wave) ? d.waves.wave : 0,
      hasClass: !!(d.player && d.player.classId),
    };
  }

  root.MimoUmzug = Object.freeze({ TARGET, STORAGE_KEY, FRAGMENT_KEY, MAX_URL_LENGTH, checksum, buildFragment, transferUrl, fileText, summary });
})(typeof window !== 'undefined' ? window : this);
