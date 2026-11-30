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

  const TYPE_NAMES = { coin: 'Glüglü', item: 'Items', heal: 'Heilkugeln', mana: 'Manakugeln' };

  // Fähigkeiten als lesbare Liste
  function abilityLines(def) {
    const a = def.attack;
    const lines = [];
    lines.push(`⚔️ Angriff: ${num(a.damage)} Schaden alle ${num(a.cooldown)} s (${a.kind === 'melee' ? 'Nahkampf' : 'Fernkampf'}, Reichweite ${a.range})${a.projectile && a.projectile.splashRadius ? ', mit Explosion' : ''}`);
    const e = a.effects || {};
    if (e.burn) lines.push(`🔥 Setzt in Brand (${num(e.burn.dps)}/s)`);
    if (e.slow) lines.push(`❄️ Verlangsamt um ${Math.round((1 - e.slow.factor) * 100)} %`);
    if (e.bleed) lines.push(`🩸 Verursacht Blutung (${num(e.bleed.dps)}/s)`);
    if (def.collector) lines.push(`🧲 Sammelt ${def.collector.types.map((t) => TYPE_NAMES[t]).join(', ')} ein`);
    if (def.itemFind) lines.push(`🔍 +${Math.round(def.itemFind.chance * 100)} % Item-Drops, +${Math.round(def.itemFind.rarity * 100)} % bessere Seltenheit`);
    const p = def.passive || {};
    if (p.damageMult) lines.push(`✨ Passiv: +${Math.round(p.damageMult * 100)} % Schaden`);
    if (p.moveSpeedMult) lines.push(`✨ Passiv: +${Math.round(p.moveSpeedMult * 100)} % Bewegungsgeschwindigkeit`);
    if (p.critChanceAdd) lines.push(`✨ Passiv: +${Math.round(p.critChanceAdd * 100)} % Krit-Chance`);
    if (p.armorAdd) lines.push(`✨ Passiv: +${p.armorAdd} Rüstung`);
    if (p.glueglueMult) lines.push(`✨ Passiv: +${Math.round(p.glueglueMult * 100)} % Glüglü aus Münzen`);
    if (p.hpRegen) lines.push(`✨ Passiv: heilt ${num(p.hpRegen * 100)} % Leben pro Sekunde`);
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
          text: `Kostet ${def.unlock.price.toLocaleString('de-DE')} Glüglü.`,
          confirmLabel: 'Kaufen',
          danger: false,
        });
        if (!ok) return;
        if (cs.buy(id)) G.toast(`${def.name} ist jetzt dein Begleiter!`, 'success');
      } else if (action === 'activate') {
        cs.setActive(id);
        G.toast(`${def.name} begleitet dich jetzt.`, 'success');
      } else if (action === 'dismiss') {
        cs.setActive(null);
      }
      if (this.onChanged) this.onChanged();
      this.render();
    }

    render() {
      const cs = this.companions;
      this.goldEl.textContent = `${this.progression.glueglue.toLocaleString('de-DE')} Glüglü`;
      const parts = [];
      for (const def of G.companionData.companions) {
        const owned = cs.isOwned(def.id);
        const active = cs.activeId === def.id;
        let button;
        if (active) button = `<button type="button" data-action="dismiss" data-id="${def.id}">Aktiv – wegschicken</button>`;
        else if (owned) button = `<button type="button" class="comp-activate" data-action="activate" data-id="${def.id}">Aktivieren</button>`;
        else if (def.unlock.type === 'shop') {
          const err = cs.buyError(def.id);
          button = `<button type="button" class="shop-buy ${err ? 'poor' : ''}" data-action="buy" data-id="${def.id}" ${err ? `disabled title="${esc(err)}"` : ''}><span class="coin-sm"></span> ${def.unlock.price.toLocaleString('de-DE')} Glüglü</button>`;
        } else button = '<button type="button" disabled>Gesperrt</button>';
        parts.push(
          `<div class="comp-card ${owned ? '' : 'locked'} ${active ? 'active' : ''}" style="--comp-color:${def.visual.glow}">` +
            `<canvas class="comp-preview" width="200" height="140" data-preview="${def.id}"></canvas>` +
            `<h2>${def.icon} ${esc(def.name)}${active ? ' <span class="world-here">Aktiv</span>' : ''}</h2>` +
            `<div class="comp-role">${esc(def.role)}</div>` +
            `<p class="muted">${esc(def.description)}</p>` +
            `<ul class="comp-abilities">${abilityLines(def).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` +
            `<div class="comp-unlock ${owned ? 'done' : ''}">${owned ? '✔ Freigeschaltet' : `🔒 ${esc(cs.unlockText(def))}`}</div>` +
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
