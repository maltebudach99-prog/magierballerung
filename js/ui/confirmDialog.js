// Sicherheitsabfrage als eigener Dialog. Liefert ein Promise<boolean>.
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

  G.confirmDialog = function confirmDialog({ title, text, confirmLabel, danger = true }) {
    if (pendingResolve) close(false);
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-text').textContent = text;
    const okButton = document.getElementById('confirm-ok');
    okButton.textContent = confirmLabel;
    okButton.classList.toggle('danger', danger);
    document.getElementById('confirm').classList.remove('hidden');
    document.getElementById('confirm-cancel').focus(); // Sicherer Standard: Abbrechen
    return new Promise((resolve) => {
      pendingResolve = resolve;
    });
  };

  G.confirmDialog.isOpen = () => pendingResolve !== null;
  G.confirmDialog.cancel = () => close(false);

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('confirm-ok').addEventListener('click', () => close(true));
    document.getElementById('confirm-cancel').addEventListener('click', () => close(false));
  });
})();
