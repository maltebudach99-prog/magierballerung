// Verbesserungen beim Stufenaufstieg: Angebot würfeln, Auswahl speichern, Boni liefern.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class UpgradeSystem {
    constructor(data) {
      this.data = data;
      this.byId = {};
      for (const u of data.list) this.byId[u.id] = u;
      this.reset();
    }

    reset() {
      this.stacks = {};      // id → Anzahl
      this.pending = 0;      // noch offene Auswahlen
      this.offer = null;     // aktuell angebotene ids (wird nicht gespeichert, neu gewürfelt)
    }

    // Beim Stufenaufstieg aufrufen. true = neue Auswahl steht an.
    onLevelUp(level) {
      if (level % this.data.offerEveryLevels === 0) {
        this.pending++;
        return true;
      }
      return false;
    }

    stackCount(id) {
      return this.stacks[id] || 0;
    }

    eligible(player) {
      return this.data.list.filter(
        (u) => this.stackCount(u.id) < u.maxStacks && (u.requires !== 'mana' || player.maxMana > 0)
      );
    }

    // 3 zufällige, verschiedene Verbesserungen
    rollOffer(player) {
      const pool = this.eligible(player).slice();
      const offer = [];
      while (offer.length < this.data.choices && pool.length > 0) {
        const i = Math.floor(Math.random() * pool.length);
        offer.push(pool[i].id);
        pool.splice(i, 1);
      }
      this.offer = offer;
      return offer;
    }

    choose(id) {
      if (!this.offer || !this.offer.includes(id)) throw new Error('Diese Verbesserung wird gerade nicht angeboten.');
      this.stacks[id] = this.stackCount(id) + 1;
      this.pending = Math.max(0, this.pending - 1);
      this.offer = null;
    }

    _sum(stat) {
      let total = 0;
      for (const id of Object.keys(this.stacks)) {
        const u = this.byId[id];
        if (u && u.stat === stat) total += u.value * this.stacks[id];
      }
      return total;
    }

    damageMult() { return 1 + this._sum('damageMult'); }
    attackSpeedMult() { return 1 + this._sum('attackSpeedMult'); }
    moveSpeedMult() { return 1 + this._sum('moveSpeedMult'); }
    manaRegenMult() { return 1 + this._sum('manaRegenMult'); }
    hpFlat() { return this._sum('hpFlat'); }
    critChanceAdd() { return this._sum('critChanceAdd'); }
    critMultAdd() { return this._sum('critMultAdd'); }
    armorAdd() { return this._sum('armorAdd'); }
    lifesteal() { return this._sum('lifesteal'); }
    // Abklingzeit: multiplikativ (5 × −8 % ≈ −34 %), damit sie nie 0 wird
    cooldownMult() { return Math.pow(1 - this.byId.cooldown.value, this.stackCount('cooldown')); }

    serialize() {
      return { stacks: Object.assign({}, this.stacks), pending: this.pending };
    }

    deserialize(d) {
      this.reset();
      if (d.stacks && typeof d.stacks === 'object') {
        for (const id of Object.keys(d.stacks)) {
          const u = this.byId[id];
          const n = d.stacks[id];
          if (u && Number.isInteger(n) && n > 0) this.stacks[id] = Math.min(n, u.maxStacks);
        }
      }
      this.pending = Number.isInteger(d.pending) && d.pending > 0 ? d.pending : 0;
    }
  }

  G.UpgradeSystem = UpgradeSystem;
})();
