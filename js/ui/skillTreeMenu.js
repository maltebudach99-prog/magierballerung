// Menü „Fähigkeiten und Talente“ (Taste K, Reiter mit T):
//   Fähigkeiten – Ränge steigen automatisch mit der Stufe, Fähigkeiten auf Plätze 1–4 legen
//   Talente     – Talentpunkte verteilen (3 Bäume, Seiten, Zurücksetzen); Desktop 3 Spalten, Handy Reiter je Baum
// DOM wird nur beim Öffnen und nach Änderungen neu aufgebaut, nie im Game Loop.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const SLOT_KEYS = ['1/Q', '2/E', '3/R', '4/F'];

  function fmt(n) {
    return String(Math.round(n * 10) / 10).replace('.', ',');
  }

  function pct(n) {
    return `${Math.round(n * 100)} %`;
  }

  // Lesbare Zusammenfassung der aktuellen Werte
  function summarize(def, s) {
    const lines = [];
    if (s.damage) lines.push(`Schaden ${fmt(s.damage)}${s.ticks > 1 ? ` × ${s.ticks}` : ''}${s.hits > 1 ? ` × ${s.hits}` : ''}`);
    if (s.count > 1) lines.push(`${s.count} ${def.type === 'zone' ? 'Einschläge' : 'Geschosse'}`);
    if (s.splashRadius) lines.push(`Explosion ${fmt(s.splashRadius)}`);
    if (s.radius && def.type !== 'projectile') lines.push(`Radius ${fmt(s.radius)}`);
    if (s.pierce === -1) lines.push('Durchbohrt alle');
    else if (s.pierce > 0) lines.push(`Durchbohrt ${s.pierce}`);
    if (s.jumps) lines.push(`${s.jumps} Sprünge`);
    if (s.length) lines.push(`Länge ${fmt(s.length)}`);
    if (def.type === 'leap' || def.type === 'zone' || def.type === 'chain') if (s.range) lines.push(`Reichweite ${fmt(s.range)}`);
    if (s.distance) lines.push(`Distanz ${fmt(s.distance)}`);
    if (s.duration && def.type === 'buff') lines.push(`Dauer ${fmt(s.duration)} s`);
    if (s.damageTakenMult && s.damageTakenMult < 1) lines.push(`−${pct(1 - s.damageTakenMult)} erlittener Schaden`);
    if (s.damageTakenMult && s.damageTakenMult > 1.001) lines.push(`+${pct(s.damageTakenMult - 1)} erlittener Schaden`);
    if (s.damageMult) lines.push(`+${pct(s.damageMult - 1)} Schaden`);
    if (s.attackSpeedMult) lines.push(`+${pct(s.attackSpeedMult - 1)} Angriffsgeschwindigkeit`);
    if (s.lifesteal) lines.push(`${pct(s.lifesteal)} Lebensraub`);
    if (s.healOnCast) lines.push(`Heilt ${pct(s.healOnCast)}`);
    if (s.executeThreshold) lines.push(`×${s.executeMultiplier} unter ${pct(s.executeThreshold)} Leben`);
    if (s.guaranteedCrit) lines.push('Immer kritisch');
    if (s.extraCritMult) lines.push(`+${pct(s.extraCritMult)} Krit-Schaden`);
    if (s.nextAttackCrit) lines.push('Nächster Angriff kritisch');
    if (s.pull) lines.push('Zieht Gegner an');
    if (s.finalDamage) lines.push(`Schlussexplosion ${fmt(s.finalDamage)}`);
    if (s.knockback) lines.push('Schleudert Gegner weg');
    if (def.type === 'summon' && s.mode === 'raise') lines.push(`Bis zu ${Math.floor(s.maxMinions)} Diener · ${s.duration > 1e6 ? 'dauerhaft' : fmt(s.duration) + ' s'}`);
    if (def.type === 'sacrifice') lines.push(`Sprengt alle Diener · heilt ${pct(s.healPerMinion)} je Diener`);
    if (def.type === 'summon' && s.mode === 'conjure') lines.push(`${s.count} Verbündete · ${fmt(s.duration)} s`);
    if (def.type === 'toggle') lines.push(`Ein/aus · Treffer alle ${fmt(s.interval)} s · ${fmt(s.manaPerSecond)} Mana/s`);
    if (s.charges > 1) lines.push(`${Math.floor(s.charges)} Aufladungen`);
    if (s.toAim) lines.push('Teleport zur Maus');
    if (s.power && s.power !== 1) lines.push(`Stärke der Diener ${pct(s.power)}`);
    if (s.minionDamageMult) lines.push(`Diener +${pct(s.minionDamageMult - 1)} Schaden`);
    if (s.minionSpeedMult) lines.push(`Diener +${pct(s.minionSpeedMult - 1)} Tempo`);
    if (s.beastDamageMult) lines.push(`Bestie +${pct(s.beastDamageMult - 1)} Schaden`);
    if (s.beastSpeedMult) lines.push(`Bestie +${pct(s.beastSpeedMult - 1)} Tempo`);
    if (s.bossSouls) lines.push('Bosse hinterlassen Seelen');
    const e = s.effects || {};
    if (e.burn) lines.push(`Brennen ${fmt(e.burn.dps)}/s (${fmt(e.burn.duration)} s)`);
    if (e.poison) lines.push(`Gift ${fmt(e.poison.dps)}/s (${fmt(e.poison.duration)} s)`);
    if (e.bleed) lines.push(`Blutung ${fmt(e.bleed.dps)}/s (${fmt(e.bleed.duration)} s)`);
    if (e.slow) lines.push(`Verlangsamt ${pct(1 - e.slow.factor)} (${fmt(e.slow.duration)} s)`);
    if (e.stun) lines.push(`Betäubt ${fmt(e.stun.duration)} s`);
    lines.push(`Abklingzeit ${fmt(s.cooldown)} s`);
    if (s.manaCost) lines.push(`Mana ${s.manaCost}`);
    return lines.join(' · ');
  }

  const PER_RANK_LABELS = {
    damage: (v) => `${v > 0 ? '+' : ''}${pct(v)} Schaden`,
    cooldown: (v) => `${pct(v).replace('-', '−')} Abklingzeit`,
    radius: (v) => `+${fmt(v)} Radius`,
    splashRadius: (v) => `+${fmt(v)} Explosionsradius`,
    range: (v) => `+${fmt(v)} Reichweite`,
    jumpRange: (v) => `+${fmt(v)} Sprungweite`,
    length: (v) => `+${fmt(v)} Länge`,
    distance: (v) => `+${fmt(v)} Distanz`,
    duration: (v) => `+${fmt(v)} s Dauer`,
    damageMult: (v) => `+${pct(v)} Schadensbonus`,
    count: (v) => `+${v} Einschlag`,
    maxMinions: (v) => `+${v} Diener`,
    power: (v) => `+${pct(v)} Stärke der Diener`,
    minionDamageMult: (v) => `+${pct(v)} Schaden der Diener`,
    beastDamageMult: (v) => `+${pct(v)} Schaden der Bestie`,
    knockback: (v) => `+${fmt(v)} Rückstoß`,
  };

  function perRankText(perRank) {
    return Object.keys(perRank).map((k) => (PER_RANK_LABELS[k] ? PER_RANK_LABELS[k](perRank[k]) : k)).join(', ');
  }

  function el(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // Talenttext mit aktuellem Wert ({v} = Wert pro Punkt × Punkte, mindestens 1 Punkt für die Vorschau)
  function talentText(t, points) {
    if (!t.valuePerPoint) return t.text;
    return t.text.replace('{v}', fmt(t.valuePerPoint * Math.max(1, points)));
  }

  const NARROW = 640; // ab hier ein Baum pro Reiter (Handy)

  class SkillTreeMenu {
    constructor({ skillTree, talents, loop, input, canOpen, onChanged }) {
      this.tree = skillTree;
      this.talents = talents || null;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onChanged = onChanged;
      this.root = document.getElementById('skill-tree');
      this.content = document.getElementById('skill-content');
      this.isOpen = false;
      this.tab = 'abilities'; // 'abilities' | 'talents'
      this.treeTab = 0;       // Handy: angezeigter Baum
      this.selected = null;   // gewähltes Talent (Detailfeld)
      this._narrow = false;

      document.getElementById('skills-button').addEventListener('click', () => this.toggle());
      // Erfassungsphase: K, T und Esc hier behandeln, bevor das Pausenmenü reagiert
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.code === 'KeyK') {
          if (this.isOpen || (!this.loop.paused && this.canOpen())) this.toggle();
          e.preventDefault();
        } else if (e.code === 'KeyT' && this.isOpen && this.talents && !G.confirmDialog.isOpen()) {
          this.setTab(this.tab === 'abilities' ? 'talents' : 'abilities');
          e.preventDefault();
        } else if (e.code === 'Escape' && this.isOpen && !G.confirmDialog.isOpen()) {
          this.close();
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      }, true);
      // Wechsel zwischen Handy- und Desktop-Ansicht (nur Ereignis, nicht im Game Loop)
      window.addEventListener('resize', () => {
        if (this.isOpen && (window.innerWidth < NARROW) !== this._narrow) this.render();
      });
    }

    setTab(tab) {
      this.tab = tab;
      this.selected = null;
      this.render();
    }

    toggle() {
      if (this.isOpen) this.close();
      else this.open();
    }

    open(tab) {
      if (this.isOpen || !this.canOpen()) return;
      this.isOpen = true;
      if (tab) this.tab = tab;
      // Freie Talentpunkte → direkt die Talente zeigen
      else if (this.talents && this.talents.trees().length && this.talents.availablePoints() > 0) this.tab = 'talents';
      this.render();
      this.root.classList.remove('hidden');
      this.input.clear();
      this.loop.setPaused(true, 'skills');
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'skills');
    }

    _changed() {
      if (this.onChanged) this.onChanged();
      this.render();
    }

    render() {
      const t = this.tree;
      const c = this.content;
      c.textContent = '';
      this._narrow = window.innerWidth < NARROW;
      if (!t.classId) return;

      // Kopf mit Reitern
      const head = el('div', 'skill-head');
      head.appendChild(el('h1', null, G.classes[t.classId].name));
      if (this.talents) {
        const tabs = el('div', 'skill-tabs');
        tabs.setAttribute('role', 'tablist');
        const free = this.talents.trees().length ? this.talents.availablePoints() : 0;
        for (const [id, label] of [['abilities', '✦ Fähigkeiten'], ['talents', `🌟 Talente${free > 0 ? ` (${free} frei)` : ''}`]]) {
          const b = el('button', `skill-tab${this.tab === id ? ' active' : ''}`, label);
          b.type = 'button';
          b.setAttribute('role', 'tab');
          b.setAttribute('aria-selected', String(this.tab === id));
          b.addEventListener('click', () => this.setTab(id));
          tabs.appendChild(b);
        }
        head.appendChild(tabs);
      }
      c.appendChild(head);

      if (this.talents && this.tab === 'talents') this._renderTalents(c);
      else this._renderAbilities(c);
    }

    // ---------- Reiter „Fähigkeiten“ ----------

    _renderAbilities(c) {
      const t = this.tree;
      const every = G.abilityData.RANK_EVERY_LEVELS;
      c.appendChild(el('p', 'skill-points', `Stufe ${t.level()} · Ränge steigen automatisch (alle ${every} Stufen ein Rang mehr)`));

      // Belegte Plätze
      const slots = el('div', 'skill-slots');
      t.slots.forEach((id, i) => {
        const s = el('div', 'skill-slot');
        s.append(el('span', 'slot-key', SLOT_KEYS[i]), el('span', 'slot-icon', id ? G.abilityData.byId[id].icon : '–'), el('span', 'slot-name', id ? G.abilityData.byId[id].name : 'leer'));
        if (id) {
          const rm = el('button', 'slot-remove', '×');
          rm.type = 'button';
          rm.title = 'Platz leeren';
          rm.addEventListener('click', () => {
            t.unequip(i);
            this._changed();
          });
          s.appendChild(rm);
        }
        slots.appendChild(s);
      });
      c.appendChild(slots);

      // Normalangriff
      const basic = G.abilityData.basicUpgrades[t.classId];
      const bCard = el('div', 'skill-card basic');
      bCard.style.setProperty('--skill-color', basic.color);
      bCard.append(this._cardHeader(basic.icon, `Normalangriff: ${basic.name}`, t.basicRank, G.abilityData.BASIC_MAX_RANK));
      bCard.appendChild(el('p', 'skill-desc', `Pro Rang: ${perRankText(basic.perRank)}`));
      const bNext = t.basicNextRankLevel();
      bCard.appendChild(el('p', bNext ? 'skill-next' : 'skill-stats', bNext ? `Rang ${t.basicRank + 1} ab Stufe ${bNext}` : 'Höchster Rang erreicht'));
      bCard.appendChild(this._milestones(basic.milestones, t.basicRank));
      c.appendChild(bCard);

      // Fähigkeiten – bei Klassen mit Richtungen (z. B. Armee/Schattenkrieger/Herrscher) gruppiert
      const branches = G.abilityData.branches && G.abilityData.branches[t.classId];
      if (branches) {
        for (const b of branches) {
          const list = t.abilities().filter((d) => d.branch === b.id);
          if (!list.length) continue;
          const head2 = el('div', 'skill-branch');
          head2.append(el('h2', null, `${b.icon} ${b.name}`), el('p', 'muted', b.description));
          c.appendChild(head2);
          const grid = el('div', 'skill-grid');
          for (const def of list) grid.appendChild(this._abilityCard(def));
          c.appendChild(grid);
        }
      } else {
        const grid = el('div', 'skill-grid');
        for (const def of t.abilities()) if (!def.talentOnly) grid.appendChild(this._abilityCard(def));
        c.appendChild(grid);
      }
      // Durch Talente freigeschaltete Fähigkeiten
      const granted = t.grantedAbilities();
      if (granted.length) {
        const head3 = el('div', 'skill-branch');
        head3.append(el('h2', null, '🌟 Durch Talente'), el('p', 'muted', 'Diese Fähigkeiten schaltet ein gewähltes Talent frei. Ohne das Talent verschwinden sie wieder vom Platz.'));
        c.appendChild(head3);
        const grid = el('div', 'skill-grid');
        for (const def of granted) grid.appendChild(this._abilityCard(def));
        c.appendChild(grid);
      }
    }

    // ---------- Reiter „Talente“ ----------

    _renderTalents(c) {
      const T = this.talents;
      const P = G.talentData.points;
      const trees = T.trees();
      const canRespec = T.canRespec();

      // Punkte, Seiten, Zurücksetzen
      const bar = el('div', 'talent-bar');
      bar.appendChild(el('p', 'skill-points',
        `${T.availablePoints()} Talentpunkt${T.availablePoints() === 1 ? '' : 'e'} frei · ${T.spentPoints()} / ${T.totalPoints()} verteilt`));
      bar.appendChild(el('p', 'muted small talent-sources',
        `Aus Stufen: ${T.pointsFromLevel()} / ${P.maxFromLevel} (1 pro ${P.perLevels} Stufen) · Erster Sieg über Welt-Endbosse: ${T.bossPoints()} / ${P.bossIds.length}`));
      c.appendChild(bar);
      if (!trees.length) {
        c.appendChild(el('p', 'skill-lock', 'Für diese Klasse gibt es noch keine Talentbäume. Deine Punkte bleiben gespeichert.'));
        return;
      }

      const tools = el('div', 'talent-tools');
      T.pages().forEach((p, i) => {
        const b = el('button', `slot-btn talent-page${i === T.activePageIndex() ? ' active' : ''}`, p.name);
        b.type = 'button';
        b.disabled = !canRespec && i !== T.activePageIndex();
        b.addEventListener('click', () => {
          if (T.setActivePage(i)) this._changed();
        });
        tools.appendChild(b);
      });
      const reset = el('button', 'small-button', 'Seite zurücksetzen');
      reset.type = 'button';
      reset.disabled = !canRespec || T.spentPoints() === 0;
      reset.addEventListener('click', async () => {
        const ok = await G.confirmDialog({
          title: 'Talente zurücksetzen?',
          text: 'Alle Punkte dieser Seite werden zurückerstattet.',
          confirmLabel: 'Zurücksetzen',
        });
        if (ok && T.resetPage()) {
          this.selected = null;
          this._changed();
        }
      });
      tools.appendChild(reset);
      if (!canRespec) tools.appendChild(el('span', 'muted small', 'Umverteilen und Seite wechseln nur zwischen den Wellen'));
      c.appendChild(tools);

      // Handy: ein Baum pro Reiter
      if (this._narrow) {
        if (this.treeTab >= trees.length) this.treeTab = 0;
        const tabs = el('div', 'talent-tree-tabs');
        trees.forEach((tree, i) => {
          const b = el('button', `skill-tab${i === this.treeTab ? ' active' : ''}`, `${tree.icon} ${tree.name} (${T.treePoints(tree)})`);
          b.type = 'button';
          b.addEventListener('click', () => {
            this.treeTab = i;
            this.render();
          });
          tabs.appendChild(b);
        });
        c.appendChild(tabs);
      }

      const wrap = el('div', `talent-trees${this._narrow ? ' narrow' : ''}`);
      trees.forEach((tree, i) => {
        if (!this._narrow || i === this.treeTab) wrap.appendChild(this._treeColumn(tree));
      });
      c.appendChild(wrap);

      // Detailfeld (Touch: Tippen wählt, Knöpfe ändern)
      c.appendChild(this._talentDetail());
    }

    _treeColumn(tree) {
      const T = this.talents;
      const col = el('div', 'talent-tree');
      col.style.setProperty('--skill-color', tree.color || '#ffd23f');
      const h = el('div', 'talent-tree-head');
      const maxPoints = G.talentData.tiers.reduce((n, tier) => n + (tier.kind === 'split' ? tier.points : 1), 0);
      h.append(el('strong', null, `${tree.icon} ${tree.name}`), el('span', 'talent-count', `${T.treePoints(tree)} / ${maxPoints}`));
      col.appendChild(h);
      col.appendChild(el('p', 'muted small', tree.description));
      tree.tiers.forEach((list, ti) => {
        const tier = G.talentData.tiers[ti];
        const unlocked = T.tierUnlocked(tree, ti);
        const row = el('div', `talent-tier tier-${tier.kind}${unlocked ? '' : ' locked'}`);
        const label = el('div', 'talent-tier-label', `E${ti + 1}`);
        label.title = tier.kind === 'split' ? `Bis zu ${tier.points} Punkte frei verteilbar` : tier.kind === 'keystone' ? 'Schlüsselstein: genau einer' : 'Genau eines wählen';
        row.appendChild(label);
        const items = el('div', 'talent-items');
        for (const t of list) {
          const pts = T.points(t.id);
          const cls = ['talent'];
          if (pts > 0) cls.push('picked');
          else if (T.canAdd(t.id)) cls.push('can');
          if (tier.kind === 'keystone') cls.push('keystone');
          if (this.selected === t.id) cls.push('selected');
          const b = el('button', cls.join(' '));
          b.type = 'button';
          b.append(el('span', 'talent-icon', t.icon || '•'), el('span', 'talent-name', t.name));
          if (tier.kind === 'split') b.appendChild(el('span', 'talent-pts', `${pts}/${tier.points}`));
          b.title = talentText(t, pts);
          b.addEventListener('click', () => {
            this.selected = t.id;
            this.render();
          });
          items.appendChild(b);
        }
        row.appendChild(items);
        if (!unlocked) row.appendChild(el('div', 'talent-lock muted small', `🔒 ab ${tier.requires} Punkten in ${tree.name}`));
        col.appendChild(row);
      });
      return col;
    }

    _talentDetail() {
      const T = this.talents;
      const box = el('div', 'talent-detail');
      const info = this.selected ? T.info(this.selected) : null;
      if (!info) {
        box.appendChild(el('p', 'muted', 'Tippe oder klicke auf ein Talent, um es anzusehen und Punkte zu verteilen.'));
        return box;
      }
      const t = info.talent;
      const tier = G.talentData.tiers[info.tierIndex];
      const pts = T.points(t.id);
      box.style.setProperty('--skill-color', info.tree.color || '#ffd23f');
      const head = el('div', 'skill-card-head');
      head.append(el('span', 'skill-icon', t.icon || '•'), el('strong', null, t.name));
      const kind = tier.kind === 'split' ? `${pts} / ${tier.points} Punkte (mit dem Nachbartalent geteilt)` : tier.kind === 'keystone' ? 'Schlüsselstein' : 'Wahl (genau eines)';
      head.appendChild(el('span', 'muted small', `${info.tree.name} · E${info.tierIndex + 1} · ${kind}`));
      box.appendChild(head);
      box.appendChild(el('p', 'skill-desc', talentText(t, pts)));
      if (tier.kind === 'split' && t.valuePerPoint) box.appendChild(el('p', 'skill-stats', `Pro Punkt: ${t.text.replace('{v}', fmt(t.valuePerPoint))}`));
      if (!T.tierUnlocked(info.tree, info.tierIndex)) box.appendChild(el('p', 'skill-lock', `🔒 Braucht ${tier.requires} Punkte in den Ebenen darunter.`));

      const actions = el('div', 'skill-actions');
      const btn = (label, enabled, fn) => {
        const b = el('button', null, label);
        b.type = 'button';
        b.disabled = !enabled;
        b.addEventListener('click', () => {
          if (fn()) this._changed();
        });
        actions.appendChild(b);
      };
      if (tier.kind === 'split') {
        btn('−', T.canRemove(t.id), () => T.remove(t.id));
        btn('+', T.canAdd(t.id), () => T.add(t.id));
      } else if (pts > 0) {
        btn('Gewählt – entfernen', T.canRemove(t.id), () => T.remove(t.id));
      } else if (T.canSwitchTo(t.id)) {
        btn('Stattdessen wählen', true, () => T.switchTo(t.id));
      } else {
        btn('Wählen (1 Punkt)', T.canAdd(t.id), () => T.add(t.id));
      }
      box.appendChild(actions);
      return box;
    }

    _cardHeader(icon, name, rank, max) {
      const h = el('div', 'skill-card-head');
      h.append(el('span', 'skill-icon', icon), el('strong', null, name));
      const pips = el('span', 'skill-pips');
      for (let i = 1; i <= max; i++) pips.appendChild(el('span', i <= rank ? 'pip on' : 'pip'));
      h.appendChild(pips);
      return h;
    }

    _milestones(milestones, rank) {
      const ul = el('ul', 'skill-milestones');
      for (const r of Object.keys(milestones)) {
        ul.appendChild(el('li', Number(r) <= rank ? 'done' : '', `Rang ${r}: ${milestones[r].text}`));
      }
      return ul;
    }

    _abilityCard(def) {
      const t = this.tree;
      const rank = t.rank(def.id);
      const unlocked = t.isUnlocked(def.id);
      const card = el('div', `skill-card${unlocked ? '' : ' locked'}`);
      card.style.setProperty('--skill-color', def.color);
      card.appendChild(this._cardHeader(def.icon, def.name, rank, def.maxRank));
      card.appendChild(el('p', 'skill-desc', def.description));
      if (!unlocked) {
        card.appendChild(el('p', 'skill-lock', `🔒 Freigeschaltet ab Stufe ${def.unlockLevel}`));
      }
      const stats = rank > 0 ? t.getAbilityStats(def.id) : t.previewStats(def.id, 1);
      card.appendChild(el('p', 'skill-stats', (rank > 0 ? 'Aktuell: ' : 'Rang 1: ') + summarize(def, stats)));
      const nextLevel = t.nextRankLevel(def.id);
      if (rank > 0 && nextLevel) {
        const next = rank + 1;
        const extra = def.milestones[next] ? ` + ${def.milestones[next].text}` : '';
        card.appendChild(el('p', 'skill-next', `Rang ${next} ab Stufe ${nextLevel}: ${perRankText(def.perRank)}${extra}`));
      }
      if (rank > t.autoRank(def.id)) card.appendChild(el('p', 'skill-stats', 'Rang aus deinem alten Spielstand – bleibt bis zum nächsten Prestige erhalten.'));
      card.appendChild(this._milestones(def.milestones, rank));

      const actions = el('div', 'skill-actions');
      if (rank > 0) {
        const equip = el('div', 'skill-equip');
        equip.appendChild(el('span', 'muted', 'Platz:'));
        for (let i = 0; i < t.slots.length; i++) {
          const b = el('button', t.slots[i] === def.id ? 'slot-btn active' : 'slot-btn', SLOT_KEYS[i]);
          b.type = 'button';
          b.addEventListener('click', () => {
            t.equip(def.id, i);
            this._changed();
          });
          equip.appendChild(b);
        }
        actions.appendChild(equip);
      }
      card.appendChild(actions);
      return card;
    }
  }

  G.SkillTreeMenu = SkillTreeMenu;
  G.skillText = Object.freeze({ summarize, perRankText, talentText });
})();
