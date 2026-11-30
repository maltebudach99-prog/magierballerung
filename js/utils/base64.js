// UTF-8-sichere Base64-Kodierung (Umlaute, ß, Emojis bleiben erhalten).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const CHUNK_SIZE = 0x8000;

  function encode(text) {
    const bytes = new TextEncoder().encode(String(text));
    let binary = '';
    for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK_SIZE));
    }
    return btoa(binary);
  }

  function decode(base64) {
    const binary = atob(String(base64).replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  G.base64 = Object.freeze({ encode, decode });
})();
