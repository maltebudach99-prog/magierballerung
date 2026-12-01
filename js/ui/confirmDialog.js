// Sicherheitsabfrage als eigener Dialog. Liefert ein Promise<boolean>.
// Optional ein Häkchen (checkbox: Beschriftung, Standard aus); sein Zustand danach in G.confirmDialog.checked.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  let pendingResolve = null;

  function close(result) {
    document.getElementById('confirm').classList.add('hidden');
    const resolve = pendingResolve;
    pendingResolve = null;
    if (resolve) resolve(result);
  }

  G.confirmDialog = function confirmDialog({ title, text, confirmLabel, danger = true, checkbox = null }) {
    if (pendingResolve) close(false);
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-text').textContent = text;
    const row = document.getElementById('confirm-check-row'); // fehlt in älteren Einbettungen (Testseiten)
    if (row) {
      row.classList.toggle('hidden', !checkbox);
      document.getElementById('confirm-check').checked = false;
      document.getElementById('confirm-check-label').textContent = checkbox || '';
    }
    G.confirmDialog.checked = false;
    const okButton = document.getElementById('confirm-ok');
    okButton.textContent = confirmLabel;
    okButton.classList.toggle('danger', danger);
    document.getElementById('confirm').classList.remove('hidden');
    document.getElementById('confirm-cancel').focus(); // Sicherer Standard: Abbrechen
    return new Promise((resolve) => {
      pendingResolve = resolve;
    });
  };

  G.confirmDialog.checked = false;
  G.confirmDialog.isOpen = () => pendingResolve !== null;
  G.confirmDialog.cancel = () => close(false);

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('confirm-ok').addEventListener('click', () => {
      const check = document.getElementById('confirm-check');
      G.confirmDialog.checked = !!(check && check.checked);
      close(true);
    });
    document.getElementById('confirm-cancel').addEventListener('click', () => close(false));
  });
})();
