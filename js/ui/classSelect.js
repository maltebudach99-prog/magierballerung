// Klassenauswahl beim Spielstart. Karten werden einmalig aus G.classes erzeugt.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function dps(def) {
    const a = def.attack;
    const s = def.stats;
    return (a.damage / a.cooldown) * (1 + s.critChance * (s.critMultiplier - 1));
  }

  function range(def) {
    return def.attack.type === 'melee' ? def.attack.range : def.attack.projectile.range;
  }

  // Werte für die Balken; Maximum wird aus allen Klassen ermittelt.
  const STAT_ROWS = [
    { label: () => G.t('classSelect.statHp'), value: (d) => d.stats.maxHp, format: (v) => String(v) },
    { label: () => G.t('classSelect.statArmor'), value: (d) => d.stats.armor, format: (v) => String(v) },
    { label: () => G.t('classSelect.statSpeed'), value: (d) => d.stats.speed, format: (v) => String(v) },
    { label: () => G.t('classSelect.statDps'), value: dps, format: (v) => String(Math.round(v)) },
    { label: () => G.t('classSelect.statAttackSpeed'), value: (d) => 1 / d.attack.cooldown, format: (v) => v.toFixed(1).replace('.', ',') },
    { label: () => G.t('classSelect.statCrit'), value: (d) => d.stats.critChance, format: (v) => `${Math.round(v * 100)} %` },
    { label: () => G.t('classSelect.statRange'), value: range, format: (v) => String(v) },
  ];

  class ClassSelect {
    constructor({ onSelect }) {
      this.root = document.getElementById('class-select');
      this.onSelect = onSelect;
      this._buildCards();
    }

    _buildCards() {
      const container = document.getElementById('class-cards');
      const defs = G.classOrder.map((id) => G.classes[id]);
      const maxima = STAT_ROWS.map((row) => Math.max(...defs.map(row.value)));

      for (const def of defs) {
        const card = document.createElement('div');
        card.className = 'class-card';
        card.style.setProperty('--class-color', def.colors.trim);

        const preview = document.createElement('canvas');
        preview.className = 'class-preview';
        preview.width = 160;
        preview.height = 120;
        const pctx = preview.getContext('2d');
        pctx.scale(2, 2);
        G.classVisuals.draw(pctx, def, 30, 32, 16, -0.5, -0.5, -1);

        const title = document.createElement('h2');
        title.textContent = def.name;

        const desc = document.createElement('p');
        desc.className = 'muted';
        desc.textContent = def.description;

        const traits = document.createElement('ul');
        traits.className = 'class-traits';
        for (const trait of def.traits) {
          const li = document.createElement('li');
          li.textContent = trait;
          traits.appendChild(li);
        }

        const stats = document.createElement('div');
        stats.className = 'class-stats';
        STAT_ROWS.forEach((row, i) => {
          const v = row.value(def);
          const label = document.createElement('span');
          label.textContent = row.label();
          const track = document.createElement('span');
          track.className = 'stat-track';
          const fill = document.createElement('span');
          fill.className = 'stat-fill';
          fill.style.width = `${Math.round((v / maxima[i]) * 100)}%`;
          track.appendChild(fill);
          const num = document.createElement('span');
          num.className = 'stat-num';
          num.textContent = row.format(v);
          stats.append(label, track, num);
        });

        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = G.t('classSelect.choose', { name: def.name });
        button.addEventListener('click', () => this.onSelect(def.id));

        card.append(preview, title, desc, traits, stats, button);
        container.appendChild(card);
      }
    }

    open() {
      this.root.classList.remove('hidden');
    }

    close() {
      this.root.classList.add('hidden');
    }
  }

  G.ClassSelect = ClassSelect;
})();
