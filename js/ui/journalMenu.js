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
    if (d > 0) return G.t('time.daysHours', { count: d, hours: h });
    if (h > 0) return G.t('time.hoursMinutes', { hours: h, minutes: m });
    return G.t('time.minutes', { minutes: m });
  }

  function playTime(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return G.t('time.hoursMinutes', { hours: h, minutes: m });
  }

  // Belohnung als kurze Chips (für Karten und Benachrichtigungen)
  function rewardParts(r) {
    const parts = [];
    if (r.glueglue) parts.push(G.t('reward.glueglue', { amount: num(r.glueglue) }));
    if (r.xp) parts.push(G.t('reward.xp', { amount: num(r.xp) }));
    if (r.item) parts.push(r.item.rarity === 'legendary' ? G.t('reward.itemLegendary') : r.item.rarity === 'mimo' ? G.t('reward.itemMimo') : G.t('reward.itemEpic'));
    if (r.title) parts.push(G.t('reward.title', { title: G.questData.titles[r.title] }));
    return parts;
  }

  function rewardChips(r) {
    return rewardParts(r).map((p) => `<span class="q-chip">${esc(p)}</span>`).join('');
  }

  function progressBar(progress, target, done, metric) {
    const frac = Math.min(1, progress / target);
    const fmt = (v) => (metric === 'playTime' ? G.t('time.minutes', { minutes: Math.floor(v / 60) }) : num(v));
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
      G.toast(G.t('journal.nameSaved', { name: this.stats.playerName }), 'success');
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
        `<div class="q-head"><strong>${esc(d.name)}</strong>${info.done ? `<span class="q-done">${G.t('journal.done')}</span>` : ''}</div>` +
        `<div class="q-text">${esc(d.text)}</div>` +
        progressBar(info.progress, info.target, info.done, d.metric) +
        `<div class="q-rewards">${rewardChips(d.reward)}</div></div>`;
    }

    _renderQuests() {
      const q = this.quests;
      const daily = q.daily.quests.map((x) => this._questCard(q.periodProgress(x))).join('');
      const weekly = q.weekly.quests.map((x) => this._questCard(q.periodProgress(x), 'weekly')).join('');
      return `<section class="j-section"><h2>${G.t('journal.daily')} <span class="j-reset">${G.t('journal.newQuestsIn', { time: duration(q.timeUntilDailyReset()) })}</span></h2><div class="q-grid">${daily}</div></section>` +
        `<section class="j-section"><h2>${G.t('journal.weekly')} <span class="j-reset">${G.t('journal.newQuestsIn', { time: duration(q.timeUntilWeeklyReset()) })}</span></h2><div class="q-grid">${weekly}</div></section>` +
        `<p class="muted small">${G.t('journal.rewardNote')}</p>`;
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
        `<div class="q-text">${esc(d.text)}</div><div class="q-locked">${G.t('journal.requiresPrestige', { level: d.requiresPrestige })}</div>` +
        `<div class="q-rewards">${rewardChips(d.reward)}</div></div>`).join('');
      return `<section class="j-section"><h2>${G.t('journal.challenges')} <span class="j-reset">${G.t('journal.challengesDone', { done, total: list.length })}</span></h2>` +
        `<div class="q-grid">${list.map((x) => this._questCard(x, 'challenge')).join('')}${locked}</div></section>`;
    }

    _renderSecrets() {
      const q = this.quests;
      const all = G.questData.secrets;
      const unlocked = all.filter((s) => q.secretsDone[s.id]);
      const lockedCount = all.length - unlocked.length;
      let html = `<section class="j-section"><h2>${G.t('journal.secrets')} <span class="j-reset">${G.t('journal.secretsFound', { found: unlocked.length, total: all.length })}</span></h2><div class="q-grid">`;
      for (const s of unlocked) {
        html += `<div class="q-card secret done"><div class="q-head"><strong>🏆 ${esc(s.name)}</strong><span class="q-done">${esc(new Date(q.secretsDone[s.id]).toLocaleDateString('de-DE'))}</span></div>` +
          `<div class="q-text">${esc(s.text)}</div><div class="q-rewards">${rewardChips(s.reward)}</div></div>`;
      }
      // Gesperrte Erfolge verraten weder Namen noch Bedingung
      for (let i = 0; i < lockedCount; i++) {
        html += `<div class="q-card secret locked"><div class="q-head"><strong>❓ ???</strong></div><div class="q-text">${G.t('journal.secretHidden')}</div></div>`;
      }
      return `${html}</div></section>`;
    }

    _renderProfile() {
      const s = this.stats;
      const titles = this.quests.unlockedTitles();
      const all = Object.keys(G.questData.titles).length;
      const current = s.selectedTitle && G.questData.titles[s.selectedTitle] ? G.questData.titles[s.selectedTitle] : '';
      let html = `<section class="j-section"><h2>${G.t('journal.profile')}</h2>` +
        `<div class="profile-preview"><div class="pp-name">${esc(s.playerName)}</div><div class="pp-title">${esc(current || '–')}</div></div>` +
        `<label class="profile-name">${G.t('journal.name')} <input id="journal-name" type="text" maxlength="20" value="${esc(s.playerName)}"></label>` +
        `<button type="button" id="journal-name-save">${G.t('journal.save')}</button></section>` +
        `<section class="j-section"><h2>${G.t('journal.titles')} <span class="j-reset">${G.t('journal.titlesUnlocked', { count: titles.length, total: all })}</span></h2><div class="title-list">` +
        `<button type="button" class="title-btn ${s.selectedTitle === null ? 'active' : ''}" data-title="">${G.t('journal.noTitle')}</button>`;
      for (const id of titles) {
        html += `<button type="button" class="title-btn ${s.selectedTitle === id ? 'active' : ''}" data-title="${id}">${esc(G.questData.titles[id])}</button>`;
      }
      return `${html}</div><p class="muted small">${G.t('journal.titlesNote')}</p></section>`;
    }

    _renderStats() {
      const s = this.stats;
      const r = s.itemsByRarity;
      const tiles = [
        [G.t('stats.highestLevel'), num(Math.max(s.highestLevel, this.progression.level)), '⭐'],
        [G.t('stats.highestWave'), num(s.highestWave), '🌊'],
        [G.t('stats.monsters'), num(s.monstersKilled), '⚔️', G.t('stats.monstersSub', { elites: num(s.elitesKilled) })],
        [G.t('stats.bosses'), num(s.bossesKilled + s.minibossesKilled), '👑', G.t('stats.bossesSub', { bosses: num(s.bossesKilled), minibosses: num(s.minibossesKilled) })],
        [G.t('stats.items'), num(s.itemsFound), '🎒', G.t('stats.itemsSub', { normal: num(r.normal), epic: num(r.epic), legendary: num(r.legendary) })],
        [G.t('stats.chests'), num(s.chestsOpened), '🧰'],
        [G.t('stats.glueglue'), num(s.glueglueEarned), '🪙'],
        [G.t('stats.mimo'), num(r.mimo), '✦'],
        [G.t('stats.playTime'), playTime(this.playStats.playTime), '⏱️'],
        [G.t('stats.prestige'), num(s.prestige), '🔱', G.t('stats.prestigeLocked')],
        [G.t('stats.waves'), num(s.wavesCompleted), '✅'],
        [G.t('stats.abilities'), num(s.abilitiesUsed), '✨'],
        [G.t('stats.deaths'), num(s.deaths), '💀'],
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
          `<td>${run.prestige ? `<span class="lb-prestige" title="${G.t('leaderboard.prestige', { level: run.prestige })}">🔱${run.prestige}</span> ` : ''}${esc(cls.name)}${title ? `<span class="lb-title">${esc(title)}</span>` : ''}</td><td class="num">${run.wave}</td>` +
          `<td>${run.world && G.worldData ? esc(G.worldData.byId[run.world].name) : '–'}</td><td class="num">${run.level}</td>` +
          `<td>${esc(new Date(run.date).toLocaleDateString('de-DE'))}</td></tr>`;
      });
      const curRank = cur ? lb.rankOf(cur.id) : 0;
      const note = cur && curRank > top.length ? `<p class="muted small">${G.t('leaderboard.current', { rank: curRank, wave: cur.wave, level: cur.level })}</p>` : '';
      return `<section class="j-section"><h2>${G.t('leaderboard.title')} <span class="j-reset">${G.t('leaderboard.subtitle')}</span></h2>` +
        (top.length ? `<table class="lb-table"><thead><tr><th>${G.t('leaderboard.colRank')}</th><th>${G.t('leaderboard.colClass')}</th><th>${G.t('leaderboard.colWave')}</th><th>${G.t('leaderboard.colWorld')}</th><th>${G.t('leaderboard.colLevel')}</th><th>${G.t('leaderboard.colDate')}</th></tr></thead><tbody>${rows}</tbody></table>` : `<p class="muted">${G.t('leaderboard.empty')}</p>`) +
        `${note}<p class="muted small">${G.t('leaderboard.note')}</p></section>`;
    }
  }

  G.JournalMenu = JournalMenu;
  G.questText = Object.freeze({ rewardParts, duration });
})();
