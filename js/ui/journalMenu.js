// Quest- und Erfolgsmenü (Taste J): Quests, Herausforderungen, geheime Erfolge, Profil & Titel,
// Statistik, Rangliste. DOM wird nur beim Öffnen, Tab-Wechsel und nach Änderungen aufgebaut.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function num(n) {
    return Math.floor(n).toLocaleString('de-DE');
  }

  function duration(ms) {
    const min = Math.max(0, Math.floor(ms / 60000));
    const d = Math.floor(min / 1440);
    const h = Math.floor((min % 1440) / 60);
    const m = min % 60;
    if (d > 0) return `${d} ${d === 1 ? 'Tag' : 'Tagen'} ${h} Std.`;
    if (h > 0) return `${h} Std. ${m} Min.`;
    return `${m} Min.`;
  }

  function playTime(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h} Std. ${m} Min.`;
  }

  // Belohnung als kurze Chips (für Karten und Benachrichtigungen)
  function rewardParts(r) {
    const parts = [];
    if (r.glueglue) parts.push(`+${num(r.glueglue)} Glüglü`);
    if (r.xp) parts.push(`+${num(r.xp)} XP`);
    if (r.item) parts.push(`${r.item.rarity === 'legendary' ? 'Legendäres' : r.item.rarity === 'mimo' ? 'MIMO-' : 'Episches'} Item`);
    if (r.title) parts.push(`Titel „${G.questData.titles[r.title]}“`);
    return parts;
  }

  function rewardChips(r) {
    return rewardParts(r).map((p) => `<span class="q-chip">${esc(p)}</span>`).join('');
  }

  function progressBar(progress, target, done, metric) {
    const frac = Math.min(1, progress / target);
    const fmt = (v) => (metric === 'playTime' ? `${Math.floor(v / 60)} Min.` : num(v));
    return `<div class="q-progress"><div class="q-bar"><div class="q-fill ${done ? 'done' : ''}" style="width:${frac * 100}%"></div></div>` +
      `<span class="q-count">${fmt(progress)} / ${fmt(target)}</span></div>`;
  }

  class JournalMenu {
    constructor({ quests, stats, leaderboard, progression, playStats, player, loop, input, canOpen, onChanged }) {
      this.quests = quests;
      this.stats = stats;
      this.leaderboard = leaderboard;
      this.progression = progression;
      this.playStats = playStats;
      this.player = player;
      this.loop = loop;
      this.input = input;
      this.canOpen = canOpen;
      this.onChanged = onChanged;
      this.isOpen = false;
      this.tab = 'quests';

      const $ = (id) => document.getElementById(id);
      this.root = $('journal');
      this.content = $('journal-content');
      this.tabsEl = $('journal-tabs');

      $('journal-button').addEventListener('click', () => this.toggle());
      $('journal-close').addEventListener('click', () => this.close());
      this.tabsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        this.tab = b.dataset.tab;
        this.render();
      });
      this.content.addEventListener('click', (e) => {
        const t = e.target.closest('[data-title]');
        if (t) {
          this.stats.selectedTitle = t.dataset.title === '' ? null : t.dataset.title;
          if (this.onChanged) this.onChanged();
          this.render();
        }
        if (e.target.id === 'journal-name-save') this._saveName();
      });
      this.content.addEventListener('keydown', (e) => {
        if (e.target.id === 'journal-name' && e.key === 'Enter') this._saveName();
      });

      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
          if (e.code === 'Escape' && this.isOpen) e.target.blur();
          return;
        }
        if (e.code === 'KeyJ') {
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
      this.quests.checkReset();
      this.isOpen = true;
      this.render();
      this.root.classList.remove('hidden');
      this.input.clear();
      this.loop.setPaused(true, 'journal');
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.root.classList.add('hidden');
      this.loop.setPaused(false, 'journal');
    }

    _saveName() {
      const input = document.getElementById('journal-name');
      if (!input) return;
      this.stats.setName(input.value);
      if (this.onChanged) this.onChanged();
      G.toast(`Name gespeichert: ${this.stats.playerName}`, 'success');
      this.render();
    }

    render() {
      for (const b of this.tabsEl.querySelectorAll('[data-tab]')) b.classList.toggle('active', b.dataset.tab === this.tab);
      const renderers = {
        quests: () => this._renderQuests(),
        challenges: () => this._renderChallenges(),
        secrets: () => this._renderSecrets(),
        profile: () => this._renderProfile(),
        stats: () => this._renderStats(),
        leaderboard: () => this._renderLeaderboard(),
      };
      this.content.innerHTML = (renderers[this.tab] || renderers.quests)();
    }

    _questCard(info, extraClass) {
      const d = info.def;
      return `<div class="q-card ${info.done ? 'done' : ''} ${extraClass || ''}">` +
        `<div class="q-head"><strong>${esc(d.name)}</strong>${info.done ? '<span class="q-done">✔ Abgeschlossen</span>' : ''}</div>` +
        `<div class="q-text">${esc(d.text)}</div>` +
        progressBar(info.progress, info.target, info.done, d.metric) +
        `<div class="q-rewards">${rewardChips(d.reward)}</div></div>`;
    }

    _renderQuests() {
      const q = this.quests;
      const daily = q.daily.quests.map((x) => this._questCard(q.periodProgress(x))).join('');
      const weekly = q.weekly.quests.map((x) => this._questCard(q.periodProgress(x), 'weekly')).join('');
      return `<section class="j-section"><h2>Tägliche Quests <span class="j-reset">Neue Quests in ${duration(q.timeUntilDailyReset())}</span></h2><div class="q-grid">${daily}</div></section>` +
        `<section class="j-section"><h2>Wöchentliche Quests <span class="j-reset">Neue Quests in ${duration(q.timeUntilWeeklyReset())}</span></h2><div class="q-grid">${weekly}</div></section>` +
        '<p class="muted small">Belohnungen werden beim Abschluss sofort gutgeschrieben.</p>';
    }

    _renderChallenges() {
      const q = this.quests;
      const available = G.questData.challenges.filter((d) => q.isChallengeAvailable(d));
      const lockedPrestige = G.questData.challenges.filter((d) => !q.isChallengeAvailable(d));
      const list = available.map((d) => q.challengeProgress(d));
      const done = list.filter((x) => x.done).length;
      list.sort((a, b) => a.done - b.done || b.progress / b.target - a.progress / a.target);
      const locked = lockedPrestige.map((d) =>
        `<div class="q-card challenge locked-prestige"><div class="q-head"><strong>🔱 ${esc(d.name)}</strong></div>` +
        `<div class="q-text">${esc(d.text)}</div><div class="q-locked">Verfügbar ab Prestige ${d.requiresPrestige}</div>` +
        `<div class="q-rewards">${rewardChips(d.reward)}</div></div>`).join('');
      return `<section class="j-section"><h2>Herausforderungen <span class="j-reset">${done} / ${list.length} geschafft</span></h2>` +
        `<div class="q-grid">${list.map((x) => this._questCard(x, 'challenge')).join('')}${locked}</div></section>`;
    }

    _renderSecrets() {
      const q = this.quests;
      const all = G.questData.secrets;
      const unlocked = all.filter((s) => q.secretsDone[s.id]);
      const lockedCount = all.length - unlocked.length;
      let html = `<section class="j-section"><h2>Geheime Erfolge <span class="j-reset">${unlocked.length} / ${all.length} entdeckt</span></h2><div class="q-grid">`;
      for (const s of unlocked) {
        html += `<div class="q-card secret done"><div class="q-head"><strong>🏆 ${esc(s.name)}</strong><span class="q-done">${esc(new Date(q.secretsDone[s.id]).toLocaleDateString('de-DE'))}</span></div>` +
          `<div class="q-text">${esc(s.text)}</div><div class="q-rewards">${rewardChips(s.reward)}</div></div>`;
      }
      // Gesperrte Erfolge verraten weder Namen noch Bedingung
      for (let i = 0; i < lockedCount; i++) {
        html += '<div class="q-card secret locked"><div class="q-head"><strong>❓ ???</strong></div><div class="q-text">Geheimer Erfolg – wird erst nach der Freischaltung angezeigt.</div></div>';
      }
      return `${html}</div></section>`;
    }

    _renderProfile() {
      const s = this.stats;
      const titles = this.quests.unlockedTitles();
      const all = Object.keys(G.questData.titles).length;
      const current = s.selectedTitle && G.questData.titles[s.selectedTitle] ? G.questData.titles[s.selectedTitle] : '';
      let html = `<section class="j-section"><h2>Profil</h2>` +
        `<div class="profile-preview"><div class="pp-name">${esc(s.playerName)}</div><div class="pp-title">${esc(current || '–')}</div></div>` +
        `<label class="profile-name">Name <input id="journal-name" type="text" maxlength="20" value="${esc(s.playerName)}"></label>` +
        `<button type="button" id="journal-name-save">Speichern</button></section>` +
        `<section class="j-section"><h2>Titel <span class="j-reset">${titles.length} / ${all} freigeschaltet</span></h2><div class="title-list">` +
        `<button type="button" class="title-btn ${s.selectedTitle === null ? 'active' : ''}" data-title="">Kein Titel</button>`;
      for (const id of titles) {
        html += `<button type="button" class="title-btn ${s.selectedTitle === id ? 'active' : ''}" data-title="${id}">${esc(G.questData.titles[id])}</button>`;
      }
      return `${html}</div><p class="muted small">Weitere Titel gibt es für Herausforderungen und geheime Erfolge. Der gewählte Titel steht unter deinem Namen.</p></section>`;
    }

    _renderStats() {
      const s = this.stats;
      const r = s.itemsByRarity;
      const tiles = [
        ['Höchste Stufe', num(Math.max(s.highestLevel, this.progression.level)), '⭐'],
        ['Höchste Welle', num(s.highestWave), '🌊'],
        ['Getötete Monster', num(s.monstersKilled), '⚔️', `davon ${num(s.elitesKilled)} Elite`],
        ['Besiegte Bosse', num(s.bossesKilled + s.minibossesKilled), '👑', `${num(s.bossesKilled)} Endbosse · ${num(s.minibossesKilled)} Mini-Bosse`],
        ['Gefundene Items', num(s.itemsFound), '🎒', `${num(r.normal)} Normal · ${num(r.epic)} Episch · ${num(r.legendary)} Legendär`],
        ['Geöffnete Kisten', num(s.chestsOpened), '🧰'],
        ['Gesammeltes Glüglü', num(s.glueglueEarned), '🪙'],
        ['Gefundene MIMO-Items', num(r.mimo), '✦'],
        ['Spielzeit', playTime(this.playStats.playTime), '⏱️'],
        ['Prestige-Stufe', num(s.prestige), '🔱', 'Prestige ist noch nicht freigeschaltet'],
        ['Abgeschlossene Wellen', num(s.wavesCompleted), '✅'],
        ['Eingesetzte Fähigkeiten', num(s.abilitiesUsed), '✨'],
        ['Niederlagen', num(s.deaths), '💀'],
      ];
      return `<section class="j-section"><h2>Statistik</h2><div class="stat-grid">${tiles
        .map(([label, value, icon, sub]) => `<div class="stat-tile"><span class="st-icon">${icon}</span><span class="st-value">${value}</span><span class="st-label">${label}</span>${sub ? `<span class="st-sub">${esc(sub)}</span>` : ''}</div>`)
        .join('')}</div></section>`;
    }

    _renderLeaderboard() {
      const lb = this.leaderboard;
      const top = lb.top();
      const cur = lb.current();
      let rows = '';
      top.forEach((run, i) => {
        const cls = G.classes[run.classId];
        const title = run.title && G.questData.titles[run.title] ? G.questData.titles[run.title] : '';
        rows += `<tr class="${cur && run.id === cur.id ? 'current' : ''}"><td class="lb-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td>` +
          `<td>${run.prestige ? `<span class="lb-prestige" title="Prestige ${run.prestige}">🔱${run.prestige}</span> ` : ''}${esc(cls.name)}${title ? `<span class="lb-title">${esc(title)}</span>` : ''}</td><td class="num">${run.wave}</td>` +
          `<td>${run.world && G.worldData ? esc(G.worldData.byId[run.world].name) : '–'}</td><td class="num">${run.level}</td>` +
          `<td>${esc(new Date(run.date).toLocaleDateString('de-DE'))}</td></tr>`;
      });
      const curRank = cur ? lb.rankOf(cur.id) : 0;
      const note = cur && curRank > top.length ? `<p class="muted small">Aktueller Durchlauf: Platz ${curRank} (Welle ${cur.wave}, Stufe ${cur.level}).</p>` : '';
      return `<section class="j-section"><h2>Rangliste <span class="j-reset">Beste Durchläufe auf diesem Gerät</span></h2>` +
        (top.length ? `<table class="lb-table"><thead><tr><th>Platz</th><th>Klasse</th><th>Welle</th><th>Welt</th><th>Stufe</th><th>Datum</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted">Noch keine Durchläufe.</p>') +
        `${note}<p class="muted small">Ein Durchlauf reicht vom Klassenstart bis zum Zurücksetzen des Spielstands. Die Rangliste bleibt beim Zurücksetzen erhalten.</p></section>`;
    }
  }

  G.JournalMenu = JournalMenu;
  G.questText = Object.freeze({ rewardParts, duration });
})();
