// Crafting-Menü (Taste H): Materialien, Items verbessern, Rezepte (Herstellen & Kombinieren).
// Unentdeckte Rezepte zeigen weder Namen noch Zutaten.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function gold(n) {
    return n.toLocaleString('de-DE');
  }

  // Wo ein Material fällt (aus den Drop-Tabellen abgeleitet)
  function materialSources(id) {
    const d = G.craftingData.drops;
    const parts = [];
    const cats = new Set();
    for (const e of d.universal) if (e.material === id) e.categories.forEach((c) => cats.add(c));
    if (cats.size) parts.push(`Überall (${[...cats].map((c) => G.enemyCategories[c]).join(', ')})`);
    for (const w of Object.keys(d.byWorld)) {
      if (d.byWorld[w].some((e) => e.material === id) && G.worldData) parts.push(G.worldData.byId[w].name);
    }
    for (const b of Object.keys(d.byBoss)) if (d.byBoss[b].some((e) => e.material === id)) parts.push(G.enemies[b].name);
    if (G.craftingData.recipes.some((r) => r.type === 'material' && r.result.material === id)) parts.push('Herstellbar');
    return parts.join(' · ');
  }

  const TYPE_NAMES = { weapon: 'Waffe', helmet: 'Helm', armor: 'Rüstung', boots: 'Schuhe', amulet: 'Amulett', ring: 'Ring' };

  function resultText(r) {
    const res = r.result;
    if (r.type === 'material') {
      const m = G.craftingData.materials[res.material];
      return `${res.count}× ${m.icon} ${m.name}`;
    }
    const rarity = G.itemData.rarities[res.rarity].name;
    if (res.uniqueId) return `MIMO-Unikat „${G.itemData.uniques[res.uniqueId].name}“`;
    if (res.rarity === 'mimo') return 'Zufälliges MIMO-Unikat für deine Klasse';
    return `${rarity}es Item: ${TYPE_NAMES[res.itemType]}`; // Normales / Episches / Legendäres
  }

  class CraftingMenu {
    constructor({ crafting, inventory, player, progression, loop, input, canOpen, onChanged }) {
      this.crafting = crafting;
      this.inv = inventory;
      this.player = player;
      this.progression = progression;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onChanged = onChanged;
      this.isOpen = false;
      this.tab = 'recipes';
      this.selectedId = null;

      const $ = (id) => document.getElementById(id);
      this.root = $('crafting');
      this.content = $('crafting-content');
      this.tabsEl = $('crafting-tabs');
      this.goldEl = $('crafting-gold');

      $('crafting-button').addEventListener('click', () => this.toggle());
      $('crafting-close').addEventListener('click', () => this.close());
      this.tabsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        this.tab = b.dataset.tab;
        this.render();
      });
      this.content.addEventListener('click', (e) => {
        const sel = e.target.closest('[data-select]');
        if (sel) {
          this.selectedId = sel.dataset.select;
          this.render();
          return;
        }
        const b = e.target.closest('[data-action]');
        if (b && !b.disabled) this._action(b.dataset.action, b.dataset.id);
      });
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'KeyH') {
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

    open(tab) {
      if (this.isOpen || !this.canOpen()) return;
      if (tab) this.tab = tab;
      this.isOpen = true;
      this.render();
      this.root.classList.remove('hidden');
      this.input.clear();
      this.loop.setPaused(true, 'crafting');
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'crafting');
    }

    _action(action, id) {
      const c = this.crafting;
      if (action === 'upgrade') {
        const item = this.inv.get(id);
        if (item && c.upgrade(item)) {
          this.player.refreshBonuses(false);
          G.toast(`${this.inv.displayName(item)} verbessert!`, 'success');
        }
      } else if (action === 'craft') {
        const res = c.craft(id);
        if (res && res.item) G.toast(`Hergestellt: ${res.item.name}`, 'success');
        else if (res) G.toast(`Hergestellt: ${res.count}× ${G.craftingData.materials[res.material].name}`, 'success');
      }
      if (this.onChanged) this.onChanged();
      this.render();
    }

    render() {
      for (const b of this.tabsEl.querySelectorAll('[data-tab]')) b.classList.toggle('active', b.dataset.tab === this.tab);
      this.goldEl.textContent = `${gold(this.progression.glueglue)} Glüglü`;
      const r = { materials: () => this._materials(), upgrade: () => this._upgrade(), recipes: () => this._recipes() };
      this.content.innerHTML = (r[this.tab] || r.recipes)();
    }

    _costHtml(cost) {
      const c = this.crafting;
      let html = '<ul class="cost-list">';
      if (cost.glueglue) {
        const ok = this.progression.glueglue >= cost.glueglue;
        html += `<li class="${ok ? 'ok' : 'lack'}"><span class="coin-sm"></span> ${gold(cost.glueglue)} Glüglü</li>`;
      }
      for (const id of Object.keys(cost.materials || {})) {
        const m = G.craftingData.materials[id];
        const need = cost.materials[id];
        const have = c.count(id);
        html += `<li class="${have >= need ? 'ok' : 'lack'}">${m.icon} ${esc(m.name)} <strong>${have} / ${need}</strong></li>`;
      }
      return `${html}</ul>`;
    }

    _materials() {
      const c = this.crafting;
      const cards = G.craftingData.materialOrder.map((id) => {
        const m = G.craftingData.materials[id];
        const n = c.count(id);
        return `<div class="mat-card tier-${m.tier} ${n ? '' : 'empty'}"><span class="mat-icon">${m.icon}</span>` +
          `<div class="mat-info"><strong class="r-text-${m.tier}">${esc(m.name)}</strong><span class="mat-count">× ${n}</span>` +
          `<span class="muted">${esc(m.text)}</span><span class="mat-src">${esc(materialSources(id))}</span></div></div>`;
      }).join('');
      return `<section class="j-section"><h2>Materialien <span class="j-reset">Legendäre und MIMO-Materialien gehen nie verloren</span></h2><div class="mat-grid">${cards}</div></section>`;
    }

    _upgrade() {
      const inv = this.inv;
      const items = inv.items.slice().sort((a, b) => (inv.isEquipped(b.id) - inv.isEquipped(a.id)) || (b.upgrade - a.upgrade) || (b.score - a.score));
      if (!items.length) return '<p class="muted">Noch keine Items im Inventar.</p>';
      if (!this.selectedId || !inv.get(this.selectedId)) this.selectedId = items[0].id;
      const list = items.map((it) =>
        `<div class="upg-row ${it.id === this.selectedId ? 'selected' : ''}" data-select="${it.id}"><span class="upg-icon">${it.icon}</span>` +
        `<span class="r-text-${it.rarity}">${esc(inv.displayName(it))}</span>${inv.isEquipped(it.id) ? '<span class="b-eq-inline">E</span>' : ''}</div>`).join('');
      const item = inv.get(this.selectedId);
      const c = this.crafting;
      const cost = c.upgradeCost(item);
      let detail = `<h3 class="r-text-${item.rarity}">${esc(inv.displayName(item))}</h3><div class="upg-level">Stufe <strong>+${item.upgrade}</strong> / +${G.craftingData.upgrade.maxLevel}</div>`;
      detail += '<div class="upg-bar">' + Array.from({ length: G.craftingData.upgrade.maxLevel }, (_, i) => `<span class="${i < item.upgrade ? 'on' : ''}"></span>`).join('') + '</div>';
      if (cost) {
        const next = G.itemMath.upgradedStats(item.baseStats, cost.level, G.itemData);
        detail += '<table class="upg-stats"><tr><th>Wert</th><th>Jetzt</th><th>+' + cost.level + '</th></tr>';
        for (const k of G.itemData.statOrder) {
          if (item.stats[k] === undefined) continue;
          detail += `<tr><td>${G.itemData.stats[k].name}</td><td>${G.itemText.fmtStat(k, item.stats[k])}</td><td class="up">${G.itemText.fmtStat(k, next[k])}</td></tr>`;
        }
        detail += '</table><h4>Kosten</h4>' + this._costHtml(cost);
        const err = c.upgradeError(item);
        detail += `<button type="button" class="craft-btn" data-action="upgrade" data-id="${item.id}" ${err ? `disabled title="${esc(err)}"` : ''}>Verbessern auf +${cost.level}</button>`;
        if (err) detail += `<div class="craft-err">${esc(err)}</div>`;
      } else {
        detail += '<p class="up">Höchststufe erreicht – dieses Item ist voll verbessert.</p>';
      }
      return `<div class="upg-layout"><div class="upg-list">${list}</div><div class="upg-detail">${detail}<p class="muted small">Jede Stufe erhöht alle Werte des Items um ${Math.round(G.craftingData.upgrade.statBonusPerLevel * 100)} %.</p></div></div>`;
    }

    _recipeCard(r) {
      const err = this.crafting.craftError(r);
      return `<div class="recipe-card ${r.result.rarity ? `res-${r.result.rarity}` : 'res-material'}"><div class="recipe-head"><span class="recipe-icon">${r.icon}</span><strong>${esc(r.name)}</strong></div>` +
        `<div class="recipe-result">→ ${esc(resultText(r))}</div>${r.text ? `<div class="muted">${esc(r.text)}</div>` : ''}` +
        this._costHtml(r.cost) +
        `<button type="button" class="craft-btn" data-action="craft" data-id="${r.id}" ${err ? `disabled title="${esc(err)}"` : ''}>${r.type === 'item' ? 'Herstellen' : 'Kombinieren'}</button></div>`;
    }

    _recipes() {
      const c = this.crafting;
      const all = G.craftingData.recipes;
      const known = all.filter((r) => c.isDiscovered(r.id));
      const section = (type, title) => {
        const list = all.filter((r) => r.type === type);
        const cards = list.filter((r) => c.isDiscovered(r.id)).map((r) => this._recipeCard(r));
        const hidden = list.length - cards.length;
        for (let i = 0; i < hidden; i++) {
          cards.push('<div class="recipe-card hidden-recipe"><div class="recipe-head"><span class="recipe-icon">❓</span><strong>Unentdecktes Rezept</strong></div><div class="muted">Wird durch einen besonderen Fund entdeckt.</div></div>');
        }
        return `<section class="j-section"><h2>${title}</h2><div class="recipe-grid">${cards.join('')}</div></section>`;
      };
      return `<p class="muted">${known.length} von ${all.length} Rezepten entdeckt.</p>` + section('item', 'Items herstellen') + section('material', 'Materialien kombinieren');
    }
  }

  G.CraftingMenu = CraftingMenu;
  G.craftingText = Object.freeze({ resultText, materialSources });
})();
