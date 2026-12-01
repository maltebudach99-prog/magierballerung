// Begleiter-Menü (Taste C): Vorschau, Werte, Fähigkeiten, Freischaltung, Kaufen, Aktivieren.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function num(v) {
    return String(Math.round(v * 10) / 10).replace('.', ',');
  }

  const TYPE_NAMES = {
    coin: () => G.t('companions.typeCoin'),
    item: () => G.t('companions.typeItem'),
    heal: () => G.t('companions.typeHeal'),
    mana: () => G.t('companions.typeMana'),
  };

  // Fähigkeiten als lesbare Liste
  function abilityLines(def) {
    const a = def.attack;
    const lines = [];
    lines.push(G.t('companions.attack', {
      damage: num(a.damage),
      cooldown: num(a.cooldown),
      kind: a.kind === 'melee' ? G.t('companions.melee') : G.t('companions.ranged'),
      range: a.range,
    }) + (a.projectile && a.projectile.splashRadius ? G.t('companions.withExplosion') : ''));
    const e = a.effects || {};
    if (e.burn) lines.push(G.t('companions.burn', { dps: num(e.burn.dps) }));
    if (e.slow) lines.push(G.t('companions.slow', { percent: Math.round((1 - e.slow.factor) * 100) }));
    if (e.bleed) lines.push(G.t('companions.bleed', { dps: num(e.bleed.dps) }));
    if (def.collector) lines.push(G.t('companions.collects', { types: def.collector.types.map((t) => TYPE_NAMES[t]()).join(', ') }));
    if (def.itemFind) lines.push(G.t('companions.itemFind', { chance: Math.round(def.itemFind.chance * 100), rarity: Math.round(def.itemFind.rarity * 100) }));
    const p = def.passive || {};
    if (p.damageMult) lines.push(G.t('companions.passiveDamage', { percent: Math.round(p.damageMult * 100) }));
    if (p.moveSpeedMult) lines.push(G.t('companions.passiveSpeed', { percent: Math.round(p.moveSpeedMult * 100) }));
    if (p.critChanceAdd) lines.push(G.t('companions.passiveCrit', { percent: Math.round(p.critChanceAdd * 100) }));
    if (p.armorAdd) lines.push(G.t('companions.passiveArmor', { armor: p.armorAdd }));
    if (p.glueglueMult) lines.push(G.t('companions.passiveGlueglue', { percent: Math.round(p.glueglueMult * 100) }));
    if (p.hpRegen) lines.push(G.t('companions.passiveRegen', { percent: num(p.hpRegen * 100) }));
    return lines;
  }

  class CompanionMenu {
    constructor({ companions, progression, loop, input, canOpen, onChanged }) {
      this.companions = companions;
      this.progression = progression;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onChanged = onChanged;
      this.isOpen = false;
      this.root = document.getElementById('companions');
      this.grid = document.getElementById('companions-grid');
      this.goldEl = document.getElementById('companions-gold');

      document.getElementById('companions-button').addEventListener('click', () => this.toggle());
      document.getElementById('companions-close').addEventListener('click', () => this.close());
      this.grid.addEventListener('click', (e) => {
        const b = e.target.closest('[data-action]');
        if (b && !b.disabled) this._action(b.dataset.action, b.dataset.id);
      });
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'KeyC') {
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
      this.loop.setPaused(true, 'companions');
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'companions');
    }

    async _action(action, id) {
      const cs = this.companions;
      const def = G.companionData.byId[id];
      if (action === 'buy') {
        const ok = await G.confirmDialog({
          title: `${def.name} kaufen?`,
          text: G.t('companions.buyText', { price: def.unlock.price.toLocaleString('de-DE') }),
          confirmLabel: G.t('companions.buy'),
          danger: false,
        });
        if (!ok) return;
        if (cs.buy(id)) G.toast(G.t('companions.bought', { name: def.name }), 'success');
      } else if (action === 'activate') {
        cs.setActive(id);
        G.toast(G.t('companions.activated', { name: def.name }), 'success');
      } else if (action === 'dismiss') {
        cs.setActive(null);
      }
      if (this.onChanged) this.onChanged();
      this.render();
    }

    render() {
      const cs = this.companions;
      this.goldEl.textContent = G.t('common.glueglue', { amount: this.progression.glueglue.toLocaleString('de-DE') });
      const parts = [];
      for (const def of G.companionData.companions) {
        const owned = cs.isOwned(def.id);
        const active = cs.activeId === def.id;
        let button;
        if (active) button = `<button type="button" data-action="dismiss" data-id="${def.id}">${G.t('companions.dismiss')}</button>`;
        else if (owned) button = `<button type="button" class="comp-activate" data-action="activate" data-id="${def.id}">${G.t('companions.activate')}</button>`;
        else if (def.unlock.type === 'shop') {
          const err = cs.buyError(def.id);
          button = `<button type="button" class="shop-buy ${err ? 'poor' : ''}" data-action="buy" data-id="${def.id}" ${err ? `disabled title="${esc(err)}"` : ''}><span class="coin-sm"></span> ${G.t('common.glueglue', { amount: def.unlock.price.toLocaleString('de-DE') })}</button>`;
        } else button = `<button type="button" disabled>${G.t('companions.locked')}</button>`;
        parts.push(
          `<div class="comp-card ${owned ? '' : 'locked'} ${active ? 'active' : ''}" style="--comp-color:${def.visual.glow}">` +
            `<canvas class="comp-preview" width="200" height="140" data-preview="${def.id}"></canvas>` +
            `<h2>${def.icon} ${esc(def.name)}${active ? ` <span class="world-here">${G.t('companions.active')}</span>` : ''}</h2>` +
            `<div class="comp-role">${esc(def.role)}</div>` +
            `<p class="muted">${esc(def.description)}</p>` +
            `<ul class="comp-abilities">${abilityLines(def).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` +
            `<div class="comp-unlock ${owned ? 'done' : ''}">${owned ? G.t('companions.unlocked') : `🔒 ${esc(cs.unlockText(def))}`}</div>` +
            button +
          `</div>`
        );
      }
      this.grid.innerHTML = parts.join('');
      // Vorschaubilder einmalig zeichnen
      for (const c of this.grid.querySelectorAll('[data-preview]')) {
        const def = G.companionData.byId[c.dataset.preview];
        const ctx = c.getContext('2d');
        ctx.scale(2, 2);
        ctx.fillStyle = G.enemyVisuals.hexAlpha(def.visual.glow, 0.2);
        ctx.beginPath();
        ctx.arc(50, 36, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(50, 36);
        if (def.visual.ghost) ctx.globalAlpha = 0.7;
        ctx.rotate(-0.3);
        G.enemyVisuals.SHAPES[def.visual.shape](ctx, 18, 0.8, def.visual);
        ctx.restore();
      }
    }
  }

  G.CompanionMenu = CompanionMenu;
  G.companionText = Object.freeze({ abilityLines });
})();
