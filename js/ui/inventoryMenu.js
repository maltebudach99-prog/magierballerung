// Inventar-Menü (Taste I): Ausrüstung, Raster mit Filter/Sortierung, Vergleich, Tooltips,
// Verkauf, Aufräumen. Für 200+ Items ausgelegt: Raster wird als ein HTML-String aufgebaut,
// alle Klicks/Tooltips laufen über Event-Delegation (keine Listener pro Item).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function num(n) {
    return String(Math.round(n * 10) / 10).replace('.', ',');
  }

  function fmtStat(key, value, signed = true) {
    const def = G.itemData.stats[key];
    const sign = signed && value > 0 ? '+' : value < 0 ? '−' : '';
    return `${sign}${num(Math.abs(value))}${def.percent ? ' %' : ''}`;
  }

  // Tooltip-/Detail-Inhalt eines Items inkl. Vergleich mit dem ausgerüsteten
  function itemInfoHtml(item, inv, playerClassId) {
    const d = G.itemData;
    const rarity = d.rarities[item.rarity];
    const equippedSlot = inv.slotOf(item.id);
    const cmp = equippedSlot ? null : inv.comparisonTarget(item);
    const keys = new Set(Object.keys(item.stats));
    if (cmp) for (const k of Object.keys(cmp.stats)) keys.add(k);

    let html = `<div class="tt-name r-text-${item.rarity}">${esc(inv.displayName ? inv.displayName(item) : item.name)}</div>`;
    html += `<div class="tt-sub">${G.t('inv.ttSub', { rarity: rarity.name, type: d.typeNames[item.type], ilvl: item.ilvl })}</div>`;
    if (equippedSlot) html += `<div class="tt-equipped">${G.t('inv.ttEquipped', { slot: d.slots[equippedSlot].name })}</div>`;
    if (item.classId) {
      const ok = item.classId === playerClassId;
      html += `<div class="${ok ? 'tt-class' : 'tt-bad'}">${G.t('inv.ttClassOnly', { name: esc(G.classes[item.classId].name) })}</div>`;
    }
    html += '<ul class="tt-stats">';
    for (const k of d.statOrder) {
      if (!keys.has(k)) continue;
      const v = item.stats[k] || 0;
      const def = d.stats[k];
      let diff = '';
      if (cmp) {
        const delta = v - (cmp.stats[k] || 0);
        if (Math.abs(delta) >= 0.05) diff = ` <span class="${delta > 0 ? 'up' : 'down'}">(${fmtStat(k, delta)})</span>`;
      }
      const inactive = def.classes && !def.classes.includes(playerClassId) ? ` class="inactive" title="${G.t('inv.ttInactive')}"` : '';
      html += v > 0 ? `<li${inactive}>${fmtStat(k, v)} ${def.name}${diff}</li>` : `<li class="missing">${def.name}${diff}</li>`;
    }
    html += '</ul>';
    if (item.passive) {
      const p = d.passives[item.passive];
      html += `<div class="tt-passive"><strong>✦ ${esc(p.name)}</strong><br>${esc(p.text)}</div>`;
      const u = d.uniques[item.uniqueId];
      if (u) html += `<div class="tt-flavor">„${esc(u.flavor)}“</div>`;
    }
    const scoreDiff = cmp ? item.score - cmp.score : null;
    html += `<div class="tt-foot"><span>${G.t('inv.ttScore', { score: item.score })}${scoreDiff !== null && scoreDiff !== 0 ? ` <span class="${scoreDiff > 0 ? 'up' : 'down'}">(${scoreDiff > 0 ? '+' : '−'}${Math.abs(scoreDiff)})</span>` : ''}</span><span class="tt-gold">${G.t('common.glueglue', { amount: inv.sellValue(item) })}</span></div>`;
    if (cmp) html += `<div class="tt-cmp">${G.t('inv.ttCompare')} <span class="r-text-${cmp.rarity}">${esc(inv.displayName ? inv.displayName(cmp) : cmp.name)}</span></div>`;
    else if (!equippedSlot) html += `<div class="tt-cmp">${G.t('inv.ttEmptySlot')}</div>`;
    if (item.locked) html += `<div class="tt-cmp">${G.t('inv.ttLocked')}</div>`;
    return html;
  }

  class InventoryMenu {
    constructor({ inventory, player, progression, loop, input, canOpen, onChanged }) {
      this.inv = inventory;
      this.player = player;
      this.progression = progression;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onChanged = onChanged;
      this.isOpen = false;
      this.filter = { rarity: 'all', type: 'all', duplicatesOnly: false };
      this.sort = 'score';
      this.selectedId = null;
      this.cleanupMode = false;
      this.marked = new Set();

      const $ = (id) => document.getElementById(id);
      this.root = $('inventory');
      this.equipEl = $('inv-equip');
      this.totalsEl = $('inv-totals');
      this.gridEl = $('inv-grid');
      this.detailEl = $('inv-detail');
      this.countEl = $('inv-count');
      this.tooltip = $('inv-tooltip');
      this.cleanupBar = $('inv-cleanup-bar');
      this.cleanupInfo = $('inv-cleanup-info');

      this._bindEvents($);
    }

    _bindEvents($) {
      $('inventory-button').addEventListener('click', () => this.toggle());
      $('inv-close').addEventListener('click', () => this.close());

      // Tasten in der Erfassungsphase (vor Pausenmenü/Fähigkeiten)
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'KeyI') {
          if (this.isOpen || (!this.loop.paused && this.canOpen())) this.toggle();
          e.preventDefault();
        } else if (e.code === 'Escape' && this.isOpen && !G.confirmDialog.isOpen()) {
          if (this.cleanupMode) this._exitCleanup();
          else this.close();
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      }, true);

      // Filter & Sortierung
      $('inv-rarity-filter').addEventListener('click', (e) => {
        const b = e.target.closest('[data-rarity]');
        if (!b) return;
        this.filter.rarity = b.dataset.rarity;
        for (const c of $('inv-rarity-filter').children) c.classList.toggle('active', c === b);
        this._renderGrid();
      });
      $('inv-type-filter').addEventListener('change', (e) => {
        this.filter.type = e.target.value;
        this._renderGrid();
      });
      $('inv-sort').addEventListener('change', (e) => {
        this.sort = e.target.value;
        this._renderGrid();
      });
      $('inv-dup-only').addEventListener('change', (e) => {
        this.filter.duplicatesOnly = e.target.checked;
        this._renderGrid();
      });
      $('inv-cleanup').addEventListener('click', () => (this.cleanupMode ? this._exitCleanup() : this._enterCleanup()));
      $('inv-cleanup-sell').addEventListener('click', () => this._sellMarked());
      $('inv-cleanup-cancel').addEventListener('click', () => this._exitCleanup());

      // Raster: Klick = auswählen (bzw. markieren), Doppelklick/Rechtsklick = an-/ablegen
      this.gridEl.addEventListener('click', (e) => {
        const id = this._idFrom(e);
        if (!id) return;
        if (this.cleanupMode) this._toggleMark(id);
        else this._select(id);
      });
      this.gridEl.addEventListener('dblclick', (e) => {
        const id = this._idFrom(e);
        if (id && !this.cleanupMode) this._quickToggle(id);
      });
      this.gridEl.addEventListener('contextmenu', (e) => {
        const id = this._idFrom(e);
        if (!id) return;
        e.preventDefault();
        if (!this.cleanupMode) this._quickToggle(id);
      });

      // Ausrüstungsplätze
      this.equipEl.addEventListener('click', (e) => {
        const id = this._idFrom(e);
        if (id) this._select(id);
      });
      this.equipEl.addEventListener('contextmenu', (e) => {
        const slot = e.target.closest('[data-slot]');
        if (!slot) return;
        e.preventDefault();
        if (this.inv.unequip(slot.dataset.slot)) this._changed();
      });

      // Detail-Aktionen
      this.detailEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-action]');
        if (b) this._action(b.dataset.action);
      });

      // Tooltips (ein gemeinsames Element)
      const over = (e) => {
        const id = this._idFrom(e);
        if (id) this._showTooltip(id, e);
        else this.tooltip.classList.add('hidden');
        if (e.currentTarget === this.gridEl) this._setHover(id); // Vorschau: so sähe die Figur damit aus
      };
      this.gridEl.addEventListener('mouseover', over);
      this.equipEl.addEventListener('mouseover', over);
      const move = (e) => this._positionTooltip(e);
      this.gridEl.addEventListener('mousemove', move);
      this.equipEl.addEventListener('mousemove', move);
      const leave = () => this.tooltip.classList.add('hidden');
      this.gridEl.addEventListener('mouseleave', () => {
        leave();
        this._setHover(null);
      });
      this.equipEl.addEventListener('mouseleave', leave);
    }

    _idFrom(e) {
      const el = e.target.closest('[data-id]');
      return el ? el.dataset.id : null;
    }

    toggle() {
      if (this.isOpen) this.close();
      else this.open();
    }

    open() {
      if (this.isOpen || !this.canOpen()) return;
      this.isOpen = true;
      this.hoverId = null;
      this.root.classList.remove('hidden'); // vor render(): Vorschau braucht die echte Größe
      this.render();
      this.input.clear();
      this.loop.setPaused(true, 'inventory');
      requestAnimationFrame(() => this._animateDoll());
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this._exitCleanup(true);
      this.tooltip.classList.add('hidden');
      this.root.classList.add('hidden');
      this.inv.clearNewFlags();
      this.loop.setPaused(false, 'inventory');
    }

    _changed() {
      this.player.refreshBonuses(false);
      if (this.onChanged) this.onChanged();
      if (this.selectedId && !this.inv.get(this.selectedId)) this.selectedId = null;
      this.render();
    }

    render() {
      this.invalidateTooltip();
      this._renderEquip();
      this._renderTotals();
      this._renderGrid();
      this._renderDetail();
    }

    _slotHtml(slot) {
      const d = G.itemData;
      const item = this.inv.equippedItem(slot);
      const s = d.slots[slot];
      if (item) {
        const tm = this.inv.transmog && this.inv.transmog[slot] && this.inv.appearanceItem(slot) !== item ? '<span class="transmog-badge" title="Transmog aktiv">✧</span>' : '';
        return `<div class="eq-slot filled r-${item.rarity}${item.id === this.selectedId ? ' selected' : ''}" data-slot="${slot}" data-id="${item.id}">` +
          `<span class="eq-icon">${item.icon}</span><span class="eq-label">${s.name}${tm}</span></div>`;
      }
      return `<div class="eq-slot empty" data-slot="${slot}"><span class="eq-icon ghost">${s.icon}</span><span class="eq-label">${s.name}</span></div>`;
    }

    // Ausrüstung: Slots links und rechts, große Charaktervorschau in der Mitte
    _renderEquip() {
      const left = ['helmet', 'armor', 'weapon', 'boots'].map((s) => this._slotHtml(s)).join('');
      const right = ['amulet', 'ring1', 'ring2'].map((s) => this._slotHtml(s)).join('');
      this.equipEl.classList.add('has-doll');
      this.equipEl.innerHTML =
        `<div class="inv-doll"><div class="inv-doll-col">${left}</div>` +
        `<canvas class="inv-doll-canvas" aria-label="Charaktervorschau"></canvas>` +
        `<div class="inv-doll-col">${right}</div><div class="inv-doll-caption"></div></div>`;
      this.dollCanvas = this.equipEl.querySelector('canvas');
      this.dollCaption = this.equipEl.querySelector('.inv-doll-caption');
      this._lookPreview = undefined; // neu bauen
      this._renderDoll();
    }

    // Aussehen für die Vorschau: Ausrüstung (inkl. Transmog), bei Hover mit dem Item an seinem Platz
    _previewLook() {
      const inv = this.inv;
      const classId = this.player.classId;
      if (!classId || !G.equipmentLook) return null;
      const hover = this.hoverId ? inv.get(this.hoverId) : null;
      const hoverSlot = hover && !inv.isEquipped(hover.id) && !inv.equipError(hover, inv.targetSlotFor(hover)) ? inv.targetSlotFor(hover) : null;
      return G.equipmentLook.build(classId, (slot) => (slot === hoverSlot ? hover : inv.appearanceItem(slot)));
    }

    _renderDoll() {
      const canvas = this.dollCanvas;
      if (!canvas || !this.player.classDef) return;
      if (this._lookPreview === undefined) {
        this._lookPreview = this._previewLook();
        const hover = this.hoverId ? this.inv.get(this.hoverId) : null;
        const info = G.equipmentLook ? G.equipmentLook.setInfo(this._lookPreview) : null;
        let cap = hover && !this.inv.isEquipped(hover.id) ? G.t('inv.preview', { name: `<span class="r-text-${hover.rarity}">${esc(hover.name)}</span>` }) : '';
        if (info && info.count >= 2) cap += `${cap ? ' · ' : ''}<span class="${info.full ? 'set-full' : ''}">${G.t('inv.set', { name: esc(info.name), count: info.count })}${info.full ? G.t('inv.setAura') : ''}</span>`;
        this.dollCaption.innerHTML = cap;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 130;
      const h = canvas.clientHeight || 266;
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const r = this.player.radius;
      const look = this._lookPreview;
      const wings = look && look.pieces.armor && look.pieces.armor.rank === 3;
      const scale = Math.min(w / ((wings ? 5.4 : 4.4) * r), h / (6 * r));
      const t = performance.now() / 1000;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (w / 2) * dpr, (h * 0.55) * dpr);
      // Blick nach oben, Waffe leicht zur Seite gedreht
      const aim = -Math.PI / 2;
      if (look) {
        G.equipmentLook.draw(ctx, look, this.player.classDef, 0, 0, r, aim, aim, -1, { time: t, walk: 0, res: dpr * scale });
      } else {
        G.classVisuals.draw(ctx, this.player.classDef, 0, 0, r, aim, aim, -1);
      }
    }

    // Leichte Animation der Vorschau, solange das Inventar offen ist (nur Canvas, kein DOM)
    _animateDoll() {
      if (!this.isOpen) return;
      this._renderDoll();
      requestAnimationFrame(() => this._animateDoll());
    }

    _setHover(id) {
      if (this.hoverId === id) return;
      this.hoverId = id;
      this._lookPreview = undefined;
      this._renderDoll();
    }

    _renderTotals() {
      const d = G.itemData;
      const t = this.inv.totals();
      let html = '';
      for (const k of d.statOrder) {
        if (t[k] > 0) html += `<div class="tot-row"><span>${d.stats[k].name}</span><span>${fmtStat(k, t[k])}</span></div>`;
      }
      if (!html) html = `<div class="muted">${G.t('inv.noEquipment')}</div>`;
      for (const p of t.passives) html += `<div class="tot-passive">✦ ${esc(d.passives[p].name)}</div>`;
      this.totalsEl.innerHTML = html;
    }

    _renderGrid() {
      const inv = this.inv;
      const list = inv.view(this.filter, this.sort);
      const parts = [];
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        const equipped = inv.isEquipped(it.id);
        const dup = inv.duplicateCount(it.id);
        const cmp = inv.compareToEquipped(it);
        let cls = `inv-item r-${it.rarity}`;
        if (equipped) cls += ' equipped';
        if (it.id === this.selectedId) cls += ' selected';
        if (this.cleanupMode && this.marked.has(it.id)) cls += ' marked';
        if (this.cleanupMode && !this._markable(it)) cls += ' unmarkable';
        let badges = '';
        if (equipped) badges += '<span class="b-eq">E</span>';
        if (dup > 1) badges += `<span class="b-dup" title="${dup} gleiche Items">${dup}×</span>`;
        if (it.locked) badges += '<span class="b-lock">🔒</span>';
        if (it.isNew) badges += '<span class="b-new">NEU</span>';
        if (it.upgrade > 0) badges += `<span class="b-upg">+${it.upgrade}</span>`;
        if (cmp > 0) badges += '<span class="b-up">▲</span>';
        else if (cmp < 0) badges += '<span class="b-down">▼</span>';
        parts.push(`<div class="${cls}" data-id="${it.id}"><span class="ii-icon">${it.icon}</span><span class="ii-lvl">${it.ilvl}</span>${badges}</div>`);
      }
      this.gridEl.innerHTML = parts.length ? parts.join('') : `<div class="inv-empty">${G.t('inv.emptyFilter')}</div>`;
      this.countEl.textContent = `${inv.count} / ${G.itemData.capacity}${list.length !== inv.count ? ` · ${list.length} angezeigt` : ''}`;
      this.countEl.classList.toggle('full', inv.isFull());
      if (this.cleanupMode) this._renderCleanupInfo();
    }

    _renderDetail() {
      const item = this.selectedId ? this.inv.get(this.selectedId) : null;
      if (!item) {
        this.detailEl.innerHTML = `<div class="muted">${G.t('inv.detailHint')}</div>`;
        return;
      }
      const inv = this.inv;
      const slot = inv.slotOf(item.id);
      const error = item.type === 'ring' ? inv.equipError(item, 'ring1') : inv.equipError(item, item.type);
      let actions = '';
      if (slot) {
        actions += `<button type="button" data-action="unequip">${G.t('inv.unequip')}</button>`;
      } else if (item.type === 'ring') {
        actions += `<button type="button" data-action="equip-ring1" ${error ? 'disabled' : ''}>${G.t('inv.asRing', { n: 1 })}</button>`;
        actions += `<button type="button" data-action="equip-ring2" ${error ? 'disabled' : ''}>${G.t('inv.asRing', { n: 2 })}</button>`;
      } else {
        actions += `<button type="button" data-action="equip" ${error ? 'disabled' : ''}>${G.t('shop.equip')}</button>`;
      }
      actions += `<button type="button" data-action="sell" ${slot || item.locked ? 'disabled' : ''}>${G.t('shop.sell', { amount: inv.sellValue(item) })}</button>`;
      actions += `<button type="button" data-action="lock">${item.locked ? G.t('inv.unlock') : G.t('inv.lock')}</button>`;
      // Transmog: Aussehen dieses Items auf dem passenden Platz zeigen (Werte bleiben vom angelegten Item)
      if (inv.setTransmog) {
        const tSlot = item.type === 'ring' ? (slot || 'ring1') : item.type;
        if (slot && inv.transmog[slot]) actions += `<button type="button" data-action="transmog-reset">${G.t('inv.transmogReset')}</button>`;
        else if (!slot && inv.equippedItem(tSlot) && inv.canTransmog(item, tSlot)) {
          actions += `<button type="button" data-action="transmog" title="${G.t('inv.transmogHint')}">${inv.transmog[tSlot] === item.id ? G.t('inv.transmogActive') : G.t('inv.transmog')}</button>`;
        }
      }
      this.detailEl.innerHTML = `<div class="detail-info r-box-${item.rarity}">${itemInfoHtml(item, inv, this.player.classId)}</div><div class="detail-actions">${actions}${error && !slot ? `<span class="tt-bad">${esc(error)}</span>` : ''}</div>`;
    }

    _select(id) {
      this.selectedId = id;
      const item = this.inv.get(id);
      if (item) item.isNew = false;
      this.invalidateTooltip();
      this._renderEquip();
      this._renderGrid();
      this._renderDetail();
    }

    _quickToggle(id) {
      const slot = this.inv.slotOf(id);
      if (slot) {
        this.inv.unequip(slot);
      } else {
        const item = this.inv.get(id);
        const err = this.inv.equipError(item, this.inv.targetSlotFor(item));
        if (err) {
          G.toast(err, 'error');
          return;
        }
        this.inv.equip(id);
      }
      this.selectedId = id;
      this._changed();
    }

    async _action(action) {
      const inv = this.inv;
      const item = inv.get(this.selectedId);
      if (!item) return;
      switch (action) {
        case 'equip':
          inv.equip(item.id);
          break;
        case 'equip-ring1':
          inv.equip(item.id, 'ring1');
          break;
        case 'equip-ring2':
          inv.equip(item.id, 'ring2');
          break;
        case 'unequip':
          inv.unequip(inv.slotOf(item.id));
          break;
        case 'lock':
          inv.toggleLock(item.id);
          break;
        case 'transmog': {
          const tSlot = item.type === 'ring' ? 'ring1' : item.type;
          if (inv.transmog[tSlot] === item.id) inv.setTransmog(tSlot, null);
          else if (inv.setTransmog(tSlot, item.id)) G.toast(G.t('inv.transmogDone', { name: item.name }), 'success');
          break;
        }
        case 'transmog-reset':
          inv.setTransmog(inv.slotOf(item.id), null);
          break;
        case 'sell': {
          let confirmed = false;
          if (inv.isProtected(item)) {
            confirmed = await G.confirmDialog({
              title: item.rarity === 'mimo' ? G.t('sell.mimoTitle') : G.t('sell.legendaryTitle'),
              text: item.rarity === 'mimo' ? G.t('sell.mimoText', { name: item.name }) : G.t('sell.legendaryText', { name: item.name }),
              confirmLabel: G.t('sell.confirm', { amount: inv.sellValue(item) }),
            });
            if (!confirmed) return;
          }
          const gold = inv.sellOne(item.id, confirmed);
          if (gold > 0) {
            this.progression.addGlueglue(gold);
            G.toast(G.t('sell.done', { name: item.name, amount: gold }), 'success');
          }
          break;
        }
      }
      this._changed();
    }

    // ---------- Aufräumen ----------

    // Nur Normal/Episch, nicht ausgerüstet, nicht gesperrt – Legendär/MIMO NIE
    _markable(item) {
      return !this.inv.isProtected(item) && !this.inv.isEquipped(item.id) && !item.locked;
    }

    _enterCleanup() {
      this.cleanupMode = true;
      this.marked = new Set(this.inv.cleanupCandidates());
      document.getElementById('inv-cleanup').classList.add('active');
      this.cleanupBar.classList.remove('hidden');
      this._renderGrid();
    }

    _exitCleanup(silent) {
      this.cleanupMode = false;
      this.marked.clear();
      document.getElementById('inv-cleanup').classList.remove('active');
      this.cleanupBar.classList.add('hidden');
      if (!silent) this._renderGrid();
    }

    _toggleMark(id) {
      const item = this.inv.get(id);
      if (!item || !this._markable(item)) {
        if (item && this.inv.isProtected(item)) G.toast(G.t('inv.cannotMark'), 'info');
        return;
      }
      if (this.marked.has(id)) this.marked.delete(id);
      else this.marked.add(id);
      this._renderGrid();
    }

    _renderCleanupInfo() {
      let total = 0;
      for (const id of this.marked) {
        const it = this.inv.get(id);
        if (it) total += this.inv.sellValue(it);
      }
      this.cleanupInfo.textContent = G.t('inv.cleanupInfo', { count: this.marked.size, total });
      document.getElementById('inv-cleanup-sell').disabled = this.marked.size === 0;
    }

    async _sellMarked() {
      const ids = [...this.marked];
      if (ids.length === 0) return;
      let total = 0;
      for (const id of ids) total += this.inv.sellValue(this.inv.get(id));
      const ok = await G.confirmDialog({
        title: G.t('inv.cleanupTitle', { count: ids.length }),
        text: G.t('inv.cleanupText', { total }),
        confirmLabel: G.t('inv.cleanupConfirm'),
      });
      if (!ok) return;
      const gold = this.inv.sellMany(ids);
      this.progression.addGlueglue(gold);
      G.toast(G.t('inv.cleanupDone', { count: ids.length, amount: gold }), 'success');
      this._exitCleanup(true);
      this._changed();
    }

    // ---------- Tooltip ----------

    _showTooltip(id, e) {
      const item = this.inv.get(id);
      if (!item) return;
      if (this.tooltip.dataset.id !== id) {
        this.tooltip.innerHTML = itemInfoHtml(item, this.inv, this.player.classId);
        this.tooltip.className = `inv-tooltip r-box-${item.rarity}`;
        this.tooltip.dataset.id = id;
      }
      this.tooltip.classList.remove('hidden');
      this._positionTooltip(e);
    }

    _positionTooltip(e) {
      if (this.tooltip.classList.contains('hidden')) return;
      const w = this.tooltip.offsetWidth;
      const h = this.tooltip.offsetHeight;
      let x = e.clientX + 16;
      let y = e.clientY + 16;
      if (x + w > window.innerWidth - 8) x = e.clientX - w - 16;
      if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);
      this.tooltip.style.transform = `translate(${x}px, ${y}px)`;
    }

    // Tooltip-Cache verwerfen (Inhalte haben sich geändert)
    invalidateTooltip() {
      this.tooltip.dataset.id = '';
    }
  }

  G.InventoryMenu = InventoryMenu;
  G.itemText = Object.freeze({ itemInfoHtml, fmtStat });
})();
