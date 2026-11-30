// Prestige-Menü (Taste P): Voraussetzung, Vorschau, Sicherheitsabfrage, permanente Boni, Titel.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  class PrestigeMenu {
    // highestWave(): höchste erreichte Welle (für die Punkte); onPrestige(): führt das Prestige aus
    constructor({ prestige, progression, highestWave, loop, input, canOpen, onPrestige, onChanged }) {
      this.prestige = prestige;
      this.progression = progression;
      this.highestWave = highestWave;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onPrestige = onPrestige;
      this.onChanged = onChanged;
      this.isOpen = false;
      this.root = document.getElementById('prestige');
      this.content = document.getElementById('prestige-content');

      document.getElementById('prestige-button').addEventListener('click', () => this.toggle());
      document.getElementById('prestige-close').addEventListener('click', () => this.close());
      this.content.addEventListener('click', (e) => {
        const b = e.target.closest('[data-action]');
        if (b && !b.disabled) this._action(b.dataset.action, b.dataset.id);
      });
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'KeyP') {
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
      this.loop.setPaused(true, 'prestige');
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'prestige');
    }

    async _action(action, id) {
      const p = this.prestige;
      if (action === 'buy') {
        if (p.buy(id)) G.toast(`${p.byId[id].name} verbessert!`, 'success');
      } else if (action === 'respec') {
        const ok = await G.confirmDialog({ title: 'Prestige-Punkte neu verteilen?', text: 'Alle ausgegebenen Punkte werden kostenlos zurückerstattet.', confirmLabel: 'Zurückerstatten', danger: false });
        if (!ok) return;
        p.respec();
      } else if (action === 'prestige') {
        const level = this.progression.level;
        const pts = p.pointsFor(level, this.highestWave());
        const d = G.prestigeData;
        // Sicherheitsabfrage, zweistufig: erst Übersicht, dann endgültige Bestätigung
        const first = await G.confirmDialog({
          title: `Prestige ${p.level + 1} durchführen?`,
          text: `Du erhältst ${pts} Prestige-Punkte. Zurückgesetzt: ${d.resets.join('; ')}. Erhalten bleiben: ${d.keeps.join('; ')}.`,
          confirmLabel: 'Weiter',
          danger: true,
        });
        if (!first) return;
        const second = await G.confirmDialog({
          title: 'Wirklich sicher?',
          text: 'Das Prestige kann nicht rückgängig gemacht werden. Deine Stufe wird auf 1 zurückgesetzt.',
          confirmLabel: 'Prestige jetzt durchführen',
          danger: true,
        });
        if (!second) return;
        this.onPrestige();
        this.close();
        return;
      }
      if (this.onChanged) this.onChanged();
      this.render();
    }

    render() {
      const p = this.prestige;
      const d = G.prestigeData;
      const level = this.progression.level;
      const can = p.canPrestige(level);
      const pts = p.pointsFor(level, this.highestWave());
      const frac = Math.min(1, level / d.requiredLevel);

      let html = `<div class="prestige-hero"><div class="prestige-star">🔱<span>${p.level}</span></div>` +
        `<div class="prestige-hero-text"><h2>Prestige-Stufe ${p.level}</h2><div class="prestige-points">${p.points} Prestige-Punkt${p.points === 1 ? '' : 'e'} verfügbar</div></div></div>`;

      html += `<section class="j-section"><h2>Neues Prestige</h2>` +
        `<div class="q-progress"><div class="q-bar"><div class="q-fill ${can ? 'done' : ''}" style="width:${frac * 100}%"></div></div><span class="q-count">Stufe ${level} / ${d.requiredLevel}</span></div>` +
        (can ? `<p class="up">Bereit! Ein Prestige bringt dir jetzt <strong>${pts} Punkte</strong> (${d.points.base} Grundpunkte, +1 je ${d.points.levelStep} Stufen über ${d.requiredLevel}, +1 je ${d.points.waveStep} Wellen Bestleistung).</p>`
          : `<p class="muted">Ab Stufe ${d.requiredLevel} möglich.</p>`) +
        `<div class="prestige-lists"><div><h4>Wird zurückgesetzt</h4><ul class="pl-reset">${d.resets.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` +
        `<div><h4>Bleibt erhalten</h4><ul class="pl-keep">${d.keeps.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div></div>` +
        `<button type="button" class="prestige-btn danger" data-action="prestige" ${can ? '' : 'disabled'}>🔱 Prestige durchführen</button></section>`;

      html += `<section class="j-section"><h2>Permanente Boni <span class="j-reset">gelten für immer, auch nach weiteren Prestiges</span></h2><div class="perk-grid">`;
      for (const perk of d.perks) {
        const rank = p.rank(perk.id);
        const err = p.buyError(perk.id);
        html += `<div class="perk-card"><div class="perk-head"><span class="perk-icon">${perk.icon}</span><strong>${esc(perk.name)}</strong></div>` +
          `<div class="muted">${esc(perk.text)} pro Rang</div>` +
          `<div class="skill-pips">${Array.from({ length: perk.maxRank }, (_, i) => `<span class="pip ${i < rank ? 'on' : ''}"></span>`).join('')}</div>` +
          `<button type="button" data-action="buy" data-id="${perk.id}" ${err ? `disabled title="${esc(err)}"` : ''}>${rank >= perk.maxRank ? 'Maximal' : `Kaufen (${perk.cost} Punkt${perk.cost === 1 ? '' : 'e'})`}</button></div>`;
      }
      html += `</div><button type="button" class="small-button" data-action="respec" ${Object.keys(p.ranks).length ? '' : 'disabled'}>Punkte neu verteilen</button></section>`;

      html += `<section class="j-section"><h2>Prestige-Titel</h2><div class="title-list">`;
      for (const t of d.titles) {
        const have = p.level >= t.level;
        html += `<span class="title-btn ${have ? 'active' : ''}">${have ? '' : '🔒 '}${esc(G.questData.titles[t.title])} <small>(Prestige ${t.level})</small></span>`;
      }
      html += '</div><p class="muted small">Freigeschaltete Titel wählst du unter Quests → Profil &amp; Titel.</p></section>';
      this.content.innerHTML = html;
    }
  }

  G.PrestigeMenu = PrestigeMenu;
})();
