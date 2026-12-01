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
        const ok = await G.confirmDialog({ title: G.t('prestige.respecTitle'), text: G.t('prestige.respecText'), confirmLabel: G.t('prestige.respecConfirm'), danger: false });
        if (!ok) return;
        p.respec();
      } else if (action === 'prestige') {
        const level = this.progression.level;
        const pts = p.pointsFor(level, this.highestWave());
        const d = G.prestigeData;
        // Sicherheitsabfrage, zweistufig: erst Übersicht, dann endgültige Bestätigung
        const first = await G.confirmDialog({
          title: G.t('prestige.confirmTitle', { level: p.level + 1 }),
          text: G.t('prestige.confirmText', { points: pts, resets: d.resets.join('; '), keeps: d.keeps.join('; ') }),
          confirmLabel: G.t('prestige.confirmNext'),
          danger: true,
        });
        if (!first) return;
        const second = await G.confirmDialog({
          title: G.t('prestige.sureTitle'),
          text: G.t('prestige.sureText'),
          confirmLabel: G.t('prestige.sureConfirm'),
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
        `<div class="prestige-hero-text"><h2>${G.t('prestige.level', { level: p.level })}</h2><div class="prestige-points">${G.t('prestige.pointsAvailable', { count: p.points })}</div></div></div>`;

      html += `<section class="j-section"><h2>${G.t('prestige.newPrestige')}</h2>` +
        `<div class="q-progress"><div class="q-bar"><div class="q-fill ${can ? 'done' : ''}" style="width:${frac * 100}%"></div></div><span class="q-count">${G.t('prestige.levelProgress', { level, required: d.requiredLevel })}</span></div>` +
        (can ? `<p class="up">${G.t('prestige.ready', { points: `<strong>${G.t('prestige.points', { count: pts })}</strong>`, base: d.points.base, levelStep: d.points.levelStep, required: d.requiredLevel, waveStep: d.points.waveStep })}</p>`
          : `<p class="muted">${G.t('prestige.requires', { level: d.requiredLevel })}</p>`) +
        `<div class="prestige-lists"><div><h4>${G.t('prestige.resets')}</h4><ul class="pl-reset">${d.resets.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` +
        `<div><h4>${G.t('prestige.keeps')}</h4><ul class="pl-keep">${d.keeps.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div></div>` +
        `<button type="button" class="prestige-btn danger" data-action="prestige" ${can ? '' : 'disabled'}>${G.t('prestige.doIt')}</button></section>`;

      html += `<section class="j-section"><h2>${G.t('prestige.perks')} <span class="j-reset">${G.t('prestige.perksNote')}</span></h2><div class="perk-grid">`;
      for (const perk of d.perks) {
        const rank = p.rank(perk.id);
        const err = p.buyError(perk.id);
        html += `<div class="perk-card"><div class="perk-head"><span class="perk-icon">${perk.icon}</span><strong>${esc(perk.name)}</strong></div>` +
          `<div class="muted">${G.t('prestige.perRank', { text: esc(perk.text) })}</div>` +
          `<div class="skill-pips">${Array.from({ length: perk.maxRank }, (_, i) => `<span class="pip ${i < rank ? 'on' : ''}"></span>`).join('')}</div>` +
          `<button type="button" data-action="buy" data-id="${perk.id}" ${err ? `disabled title="${esc(err)}"` : ''}>${rank >= perk.maxRank ? G.t('prestige.maxed') : G.t('prestige.buy', { cost: G.t('prestige.points', { count: perk.cost }) })}</button></div>`;
      }
      html += `</div><button type="button" class="small-button" data-action="respec" ${Object.keys(p.ranks).length ? '' : 'disabled'}>${G.t('prestige.respec')}</button></section>`;

      html += `<section class="j-section"><h2>${G.t('prestige.titles')}</h2><div class="title-list">`;
      for (const t of d.titles) {
        const have = p.level >= t.level;
        html += `<span class="title-btn ${have ? 'active' : ''}">${have ? '' : '🔒 '}${esc(G.questData.titles[t.title])} <small>${G.t('prestige.titleLevel', { level: t.level })}</small></span>`;
      }
      html += `</div><p class="muted small">${G.t('prestige.titlesHint')}</p></section>`;
      this.content.innerHTML = html;
    }
  }

  G.PrestigeMenu = PrestigeMenu;
})();
