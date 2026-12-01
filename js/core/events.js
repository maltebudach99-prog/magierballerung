// Einfacher Ereignis-Bus: Systeme melden, was passiert ist; Statistik, Quests und Rangliste hören zu.
// Ereignisse: enemyKilled, waveStarted, waveCompleted, levelUp, chestOpened, itemFound,
//             glueglueGained, abilityUsed, playerDamaged, itemsSold, passiveTriggered, defeat, tick,
//             worldSwitched, prestige, runEndRequested, runEnded, masteryChanged, masteryReward (Meisterschaft, 0.3)
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class EventBus {
    constructor() {
      this.handlers = new Map();
    }

    on(name, fn) {
      if (!this.handlers.has(name)) this.handlers.set(name, []);
      this.handlers.get(name).push(fn);
    }

    emit(name, payload) {
      const list = this.handlers.get(name);
      if (!list) return;
      for (let i = 0; i < list.length; i++) list[i](payload || {});
    }
  }

  G.EventBus = EventBus;
})();
