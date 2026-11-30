// Fähigkeitenbaum-Menü (Taste K): Punkte verteilen, Fähigkeiten auf Plätze 1–4 legen.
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
    if (def.type === 'summon' && s.mode === 'raise') lines.push(`Bis zu ${s.maxMinions} Diener · ${fmt(s.duration)} s`);
    if (def.type === 'summon' && s.mode === 'conjure') lines.push(`${s.count} Verbündete · ${fmt(s.duration)} s`);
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

  class SkillTreeMenu {
    constructor({ skillTree, loop, input, canOpen, onChanged }) {
      this.tree = skillTree;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onChanged = onChanged;
      this.root = document.getElementById('skill-tree');
      this.content = document.getElementById('skill-content');
      this.isOpen = false;

      document.getElementById('skills-button').addEventListener('click', () => this.toggle());
      // Erfassungsphase: K und Esc hier behandeln, bevor das Pausenmenü reagiert
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.code === 'KeyK') {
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
      if (!t.classId) return;

      const head = el('div', 'skill-head');
      head.append(
        el('h1', null, `Fähigkeiten – ${G.classes[t.classId].name}`),
        el('p', 'skill-points', `Freie Punkte: ${t.availablePoints()} · Stufe ${t.level()} (1 Punkt pro Stufe)`)
      );
      const respec = el('button', 'small-button', 'Punkte zurücksetzen');
      respec.type = 'button';
      respec.disabled = t.spentPoints() === 0;
      respec.addEventListener('click', async () => {
        const ok = await G.confirmDialog({
          title: 'Fähigkeitspunkte zurücksetzen?',
          text: 'Alle verteilten Punkte werden zurückerstattet und die Plätze geleert.',
          confirmLabel: 'Zurücksetzen',
        });
        if (ok) {
          t.respec();
          this._changed();
        }
      });
      head.appendChild(respec);
      c.appendChild(head);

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
      bCard.appendChild(this._milestones(basic.milestones, t.basicRank));
      const bBtn = el('button', null, t.basicRank >= G.abilityData.BASIC_MAX_RANK ? 'Maximal' : 'Verbessern (1 Punkt)');
      bBtn.type = 'button';
      bBtn.disabled = !t.canUpgradeBasic();
      bBtn.addEventListener('click', () => {
        if (t.upgradeBasic()) this._changed();
      });
      bCard.appendChild(bBtn);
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
        for (const def of t.abilities()) grid.appendChild(this._abilityCard(def));
        c.appendChild(grid);
      }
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
      if (rank > 0 && rank < def.maxRank) {
        const next = rank + 1;
        const extra = def.milestones[next] ? ` + ${def.milestones[next].text}` : '';
        card.appendChild(el('p', 'skill-next', `Nächster Rang: ${perRankText(def.perRank)}${extra}`));
      }
      card.appendChild(this._milestones(def.milestones, rank));

      const actions = el('div', 'skill-actions');
      const learn = el('button', null, rank === 0 ? 'Lernen (1 Punkt)' : rank >= def.maxRank ? 'Maximal' : 'Verbessern (1 Punkt)');
      learn.type = 'button';
      learn.disabled = !t.canLearn(def.id);
      learn.addEventListener('click', () => {
        if (t.learn(def.id)) this._changed();
      });
      actions.appendChild(learn);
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
  G.skillText = Object.freeze({ summarize, perRankText });
})();
