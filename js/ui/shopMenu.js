// Glüglü-Shop (Taste B): Kistenkarten mit Chancen in Prozent, Glücksbonus, Öffnungsanimation
// (Wackeln → Leuchten in Seltenheitsfarbe → Aufspringen; MIMO mit Kosmos-Effekt) und Ergebnis
// mit Ausrüsten / Behalten / Verkaufen. Animation per CSS + Timer (Spiel ist pausiert).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function pct(v) {
    if (v <= 0) return '0 %';
    const digits = v < 1 ? 2 : 1;
    return `${v.toFixed(digits).replace('.', ',')} %`;
  }

  function gold(n) {
    return n.toLocaleString('de-DE');
  }

  function chestHtml(chest, extraClass) {
    return `<div class="chest ${chest.design} ${extraClass || ''}"><div class="chest-lid"><span class="chest-deco">${chest.deco}</span></div><div class="chest-body"><div class="chest-lock"></div></div></div>`;
  }

  // Ablauf je Seltenheit (ms): Farbwechsel des Leuchtens und Zeitpunkt des Öffnens
  const TIMELINES = {
    normal: { steps: [[200, 'glow-normal']], open: 1400 },
    epic: { steps: [[200, 'glow-normal'], [900, 'glow-epic']], open: 2000 },
    legendary: { steps: [[200, 'glow-normal'], [900, 'glow-epic'], [1700, 'glow-legendary', 'hard']], open: 2700 },
    mimo: { steps: [[200, 'glow-normal'], [900, 'glow-epic'], [1700, 'glow-legendary', 'hard'], [2500, 'glow-mimo', 'cosmic']], open: 3700 },
  };
  const PARTICLES = { normal: 14, epic: 26, legendary: 40, mimo: 70 };

  class ShopMenu {
    constructor({ shop, inventory, player, progression, loop, input, canOpen, onChanged }) {
      this.shop = shop;
      this.inv = inventory;
      this.player = player;
      this.progression = progression;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onChanged = onChanged;
      this.isOpen = false;
      this.speed = 1;          // < 1 = schneller (Tests)
      this.timers = [];
      this.animating = false;
      this.result = null;

      const $ = (id) => document.getElementById(id);
      this.root = $('shop');
      this.chestsEl = $('shop-chests');
      this.goldEl = $('shop-gold');
      this.luckValueEl = $('shop-luck-value');
      this.luckFillEl = $('shop-luck-fill');
      this.stage = $('shop-stage');
      this.stageChest = $('stage-chest-wrap');
      this.stageParticles = $('stage-particles');
      this.stageResult = $('stage-result');

      $('shop-button').addEventListener('click', () => this.toggle());
      $('shop-close').addEventListener('click', () => this.close());
      this.chestsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-open]');
        if (b && !b.disabled) this.startOpening(b.dataset.open);
      });
      this.stage.addEventListener('click', (e) => {
        if (this.animating) this._finishNow();
        else if (!e.target.closest('.stage-result')) this._closeStage();
      });
      this.stageResult.addEventListener('click', (e) => {
        e.stopPropagation(); // sonst würde "Noch eine" die neue Animation sofort überspringen
        const b = e.target.closest('[data-action]');
        if (b && !b.disabled) this._action(b.dataset.action);
      });

      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'KeyB') {
          if (this.isOpen && !this.stageOpen()) this.close();
          else if (!this.isOpen && !this.loop.paused && this.canOpen()) this.open();
          e.preventDefault();
        } else if (e.code === 'Escape' && this.isOpen && !G.confirmDialog.isOpen()) {
          if (this.animating) this._finishNow();
          else if (this.stageOpen()) this._closeStage();
          else this.close();
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      }, true);
    }

    stageOpen() {
      return !this.stage.classList.contains('hidden');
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
      this.loop.setPaused(true, 'shop');
    }

    close() {
      if (!this.isOpen) return;
      if (this.animating) this._finishNow();
      this._closeStage();
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'shop');
    }

    // ---------- Übersicht ----------

    render() {
      const shop = this.shop;
      const d = G.chestData;
      const rd = G.itemData.rarities;
      this.goldEl.textContent = G.t('common.glueglue', { amount: gold(this.progression.glueglue) });
      this.luckValueEl.textContent = `+${Math.round(shop.luck * 100)} %`;
      this.luckFillEl.style.width = `${(shop.luck / d.luck.max) * 100}%`;

      const parts = [];
      for (const chest of d.chests) {
        const chances = shop.effectiveChances(chest.id);
        const error = shop.buyError(chest.id);
        let rows = '';
        for (const r of G.itemData.rarityOrder) {
          const base = chest.chances[r];
          const v = chances[r];
          const boosted = shop.luck > 0 && v > base + 0.005;
          rows += `<div class="chance-row ${base === 0 ? 'zero' : ''}"><span class="chance-name r-text-${r}">${rd[r].name}</span>` +
            `<span class="chance-bar"><span class="chance-fill r-fill-${r}" style="width:${Math.min(100, v)}%"></span></span>` +
            `<span class="chance-val">${pct(v)}${boosted ? ' <span class="up" title="durch Glücksbonus erhöht">▲</span>' : ''}</span></div>`;
        }
        const affordable = this.progression.glueglue >= chest.price;
        parts.push(
          `<div class="shop-card ${chest.design}-card">` +
            `<div class="shop-card-chest">${chestHtml(chest)}</div>` +
            `<h2>${chest.name}</h2>` +
            `<p class="muted">${chest.description}</p>` +
            `<div class="chance-list">${rows}</div>` +
            `<div class="shop-card-foot"><span class="muted">${G.t('shop.chestInfo', { level: shop.itemLevelFor(chest.id), count: shop.opened[chest.id] || 0 })}</span></div>` +
            `<button type="button" class="shop-buy ${affordable ? '' : 'poor'}" data-open="${chest.id}" ${error ? `disabled title="${error}"` : ''}>` +
            `<span class="coin-sm"></span> ${G.t('common.glueglue', { amount: gold(chest.price) })}</button>` +
            (error && error !== G.t('error.noGlueglue') ? `<div class="shop-error">${error}</div>` : '') +
          '</div>'
        );
      }
      this.chestsEl.innerHTML = parts.join('');
    }

    // ---------- Öffnen ----------

    startOpening(chestId) {
      if (this.animating) return;
      const result = this.shop.open(chestId);
      if (!result) {
        G.toast(this.shop.buyError(chestId) || G.t('shop.buyFailed'), 'error');
        return;
      }
      this.result = result;
      if (this.onChanged) this.onChanged(); // sofort speichern – das Item ist bereits im Inventar
      this.render();
      this._playAnimation(result);
    }

    _playAnimation(result) {
      const rarity = result.item.rarity;
      const tl = TIMELINES[rarity];
      const s = this.speed;
      this.animating = true;
      this.stage.className = 'shop-stage phase-shake';
      this.stageChest.innerHTML = chestHtml(result.chest, 'chest-big');
      this.stageParticles.innerHTML = '';
      this.stageResult.classList.add('hidden');
      this.stageResult.innerHTML = '';

      if (G.sfx) G.sfx('chestShake');
      for (const [t, glow, extra] of tl.steps) {
        this._later(t * s, () => {
          this.stage.classList.remove('glow-normal', 'glow-epic', 'glow-legendary');
          this.stage.classList.add(glow);
          if (extra === 'hard') this.stage.classList.add('phase-hard');
          if (extra === 'cosmic') this.stage.classList.add('phase-hard', 'cosmic');
          if (G.sfx) G.sfx('chestShake', extra ? 1.4 : 1);
        });
      }
      this._later(tl.open * s, () => {
        this._burst(rarity);
        if (G.sfx) {
          G.sfx('chestOpen');
          if (rarity !== 'normal') G.sfx('drop_' + rarity);
        }
      });
      this._later((tl.open + 750) * s, () => this._showResult());
    }

    _later(ms, fn) {
      this.timers.push(setTimeout(fn, ms));
    }

    _burst(rarity) {
      this.stage.classList.remove('phase-shake', 'phase-hard');
      this.stage.classList.add('is-open', `burst-${rarity}`);
      const n = PARTICLES[rarity];
      const parts = [];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 120 + Math.random() * (rarity === 'mimo' ? 420 : 260);
        const hue = Math.floor(Math.random() * 360);
        const char = rarity === 'mimo' ? (i % 3 === 0 ? '✦' : '★') : rarity === 'legendary' ? '✦' : '•';
        parts.push(`<span class="particle p-${rarity}" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--hue:${hue};--delay:${Math.random() * 0.15}s">${char}</span>`);
      }
      this.stageParticles.innerHTML = parts.join('');
    }

    _finishNow() {
      for (const t of this.timers) clearTimeout(t);
      this.timers.length = 0;
      if (!this.result) return;
      const r = this.result.item.rarity;
      this.stage.className = `shop-stage glow-${r}${r === 'mimo' ? ' cosmic' : ''}`;
      this._burst(r);
      this._showResult();
    }

    _showResult() {
      this.animating = false;
      const res = this.result;
      if (!res) return;
      const item = this.inv.get(res.item.id);
      if (!item) return;
      const err = this.inv.equipError(item, this.inv.targetSlotFor(item));
      const sell = this.inv.sellValue(item);
      let luckText = '';
      if (res.luckAfter > res.luckBefore) luckText = G.t('shop.luckUp', { percent: Math.round(res.luckAfter * 100) });
      else if (res.luckBefore > 0) luckText = G.t('shop.luckUsed', { percent: Math.round(res.luckBefore * 100) });
      const again = this.shop.buyError(res.chest.id) === null;
      this.stageResult.innerHTML =
        `<div class="result-title">${G.t('shop.youGet')}</div>` +
        `<div class="result-card r-box-${item.rarity}"><div class="result-icon">${item.icon}</div>${G.itemText.itemInfoHtml(item, this.inv, this.player.classId)}</div>` +
        (luckText ? `<div class="result-luck">${luckText}</div>` : '') +
        `<div class="result-actions">` +
          `<button type="button" data-action="equip" ${err ? `disabled title="${err}"` : ''}>${G.t('shop.equip')}</button>` +
          `<button type="button" data-action="keep">${G.t('shop.keep')}</button>` +
          `<button type="button" data-action="sell">${G.t('shop.sell', { amount: gold(sell) })}</button>` +
          `<button type="button" data-action="again" class="again" ${again ? '' : 'disabled'}>${G.t('shop.again', { price: gold(res.chest.price) })}</button>` +
        `</div>`;
      this.stageResult.classList.remove('hidden');
    }

    async _action(action) {
      const res = this.result;
      if (!res) return;
      const item = this.inv.get(res.item.id);
      if (action === 'equip' && item) {
        this.inv.equip(item.id);
        this.player.refreshBonuses(false);
        G.toast(G.t('shop.equipped', { name: item.name }), 'success');
      } else if (action === 'sell' && item) {
        let confirmed = false;
        if (this.inv.isProtected(item)) {
          confirmed = await G.confirmDialog({
            title: item.rarity === 'mimo' ? G.t('sell.mimoTitle') : G.t('sell.legendaryTitle'),
            text: G.t('sell.valuableText', { name: item.name }),
            confirmLabel: G.t('sell.confirm', { amount: gold(this.inv.sellValue(item)) }),
          });
          if (!confirmed) return;
        }
        const g = this.inv.sellOne(item.id, confirmed);
        if (g > 0) {
          this.progression.addGlueglue(g);
          G.toast(G.t('sell.done', { name: item.name, amount: gold(g) }), 'success');
        }
      }
      if (this.onChanged) this.onChanged();
      const chestId = res.chest.id;
      this._closeStage();
      this.render();
      if (action === 'again') this.startOpening(chestId);
    }

    _closeStage() {
      for (const t of this.timers) clearTimeout(t);
      this.timers.length = 0;
      this.animating = false;
      this.result = null;
      this.stage.className = 'shop-stage hidden';
      this.stageParticles.innerHTML = '';
      this.stageResult.innerHTML = '';
    }
  }

  G.ShopMenu = ShopMenu;
  G.shopText = Object.freeze({ pct, gold });
})();
