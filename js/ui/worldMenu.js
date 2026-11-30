// Weltauswahl (Taste M): Arenen mit Vorschau, Schwierigkeit, Belohnungen, Boss, Monstern,
// Fortschritt und Freischaltbedingung.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function n(v) {
    return String(Math.round(v * 100) / 100).replace('.', ',');
  }

  const RARITY_NAMES = { epic: 'episches Item', legendary: 'legendäres Item', mimo: 'MIMO-Item' };

  class WorldMenu {
    // onSwitch(worldId): Welt wechseln (main.js räumt auf und startet die Welle neu)
    constructor({ worlds, waves, loop, input, canOpen, onSwitch }) {
      this.worlds = worlds;
      this.waves = waves;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onSwitch = onSwitch;
      this.isOpen = false;
      this.root = document.getElementById('worlds');
      this.grid = document.getElementById('worlds-grid');

      document.getElementById('worlds-button').addEventListener('click', () => this.toggle());
      document.getElementById('worlds-close').addEventListener('click', () => this.close());
      this.grid.addEventListener('click', (e) => {
        const b = e.target.closest('[data-enter]');
        if (b && !b.disabled) this._enter(b.dataset.enter);
      });
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'KeyM') {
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

    open() {
      if (this.isOpen || !this.canOpen()) return;
      this.isOpen = true;
      this.render();
      this.root.classList.remove('hidden');
      this.input.clear();
      this.loop.setPaused(true, 'worlds');
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'worlds');
    }

    async _enter(id) {
      if (this.waves.state === 'active') {
        const ok = await G.confirmDialog({
          title: 'Welt wechseln?',
          text: 'Die laufende Welle wird abgebrochen. Der Fortschritt beider Welten bleibt erhalten.',
          confirmLabel: 'Wechseln',
          danger: false,
        });
        if (!ok) return;
      }
      if (this.onSwitch(id)) this.close();
    }

    render() {
      const ws = this.worlds;
      const parts = [];
      for (const w of G.worldData.worlds) {
        const unlocked = ws.isUnlocked(w.id);
        const current = ws.currentId === w.id;
        const p = ws.progress[w.id];
        const best = ws.bestWave(w.id);
        const wave = current ? this.waves.wave : p.wave;
        const r = w.rewards;
        const first = r.firstBoss;
        const bossDone = !!ws.firstBossKills[w.id];
        const monsters = w.enemies.map((id) => G.enemies[id].name);
        const t = w.theme;
        const preview = `background: radial-gradient(circle at 30% 30%, ${t.ground.variant}, ${t.ground.base} 55%, ${t.background});`;
        parts.push(
          `<div class="world-card ${unlocked ? '' : 'locked'} ${current ? 'current' : ''} world-${w.id}">` +
            `<div class="world-preview" style="${preview}"><span class="world-icon">${w.icon}</span>${unlocked ? '' : '<span class="world-lock">🔒</span>'}</div>` +
            `<div class="world-body">` +
              `<h2>${esc(w.name)}${current ? ' <span class="world-here">Hier bist du</span>' : ''}</h2>` +
              `<p class="muted">${esc(w.description)}</p>` +
              `<div class="world-facts">` +
                `<div><span>Schwierigkeit</span><strong>Leben ×${n(w.difficulty.hp)} · Schaden ×${n(w.difficulty.damage)}</strong></div>` +
                `<div><span>Belohnungen</span><strong>×${n(r.multiplier)} XP & Glüglü · +${r.itemLevelBonus} Item-Stufe${r.rarityBoost ? ` · +${Math.round(r.rarityBoost * 100)} % bessere Items` : ''}</strong></div>` +
                `<div><span>Boss (Welle 10, 20 …)</span><strong>${esc(G.enemies[w.boss].name)}${bossDone ? ' ✔' : ''}</strong></div>` +
                `<div><span>Erstsieg</span><strong class="${bossDone ? 'done' : ''}">+${first.glueglue.toLocaleString('de-DE')} Glüglü + ${RARITY_NAMES[first.item]}${bossDone ? ' (erhalten)' : ''}</strong></div>` +
                `<div><span>Monster</span><strong class="world-monsters">${esc(monsters.slice(0, 7).join(', '))}${monsters.length > 7 ? ` und ${monsters.length - 7} weitere` : ''}</strong></div>` +
              `</div>` +
              (unlocked
                ? `<div class="world-progress">Beste Welle: <strong>${best}</strong> · Nächste Welle: <strong>${wave}</strong></div>`
                : `<div class="world-unlock">🔒 ${esc(ws.unlockText(w))}</div>`) +
              `<button type="button" data-enter="${w.id}" ${!unlocked || current ? 'disabled' : ''}>${current ? 'Aktuelle Welt' : unlocked ? 'Betreten' : 'Gesperrt'}</button>` +
            `</div>` +
          `</div>`
        );
      }
      this.grid.innerHTML = parts.join('');
    }
  }

  G.WorldMenu = WorldMenu;
})();
