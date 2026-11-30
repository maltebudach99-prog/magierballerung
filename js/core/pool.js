// Object Pool: verwendet Objekte wieder, statt im Game Loop ständig neue zu erzeugen.
//
// Benutzung (rückwärts iterieren, damit releaseAt sicher ist):
//   for (let i = pool.active.length - 1; i >= 0; i--) {
//     const obj = pool.active[i];
//     if (fertig) pool.releaseAt(i);
//   }
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class Pool {
    constructor(factory, initialSize, maxSize) {
      this.factory = factory;
      this.maxSize = maxSize;
      this.free = [];
      this.active = [];
      for (let i = 0; i < initialSize; i++) this.free.push(factory());
    }

    // Liefert ein freies Objekt oder null, wenn das Limit erreicht ist.
    acquire() {
      let obj = this.free.pop();
      if (!obj) {
        if (this.active.length >= this.maxSize) return null;
        obj = this.factory();
      }
      this.active.push(obj);
      return obj;
    }

    releaseAt(index) {
      const obj = this.active[index];
      const last = this.active.pop();
      if (index < this.active.length) this.active[index] = last;
      this.free.push(obj);
    }

    releaseAll() {
      while (this.active.length > 0) this.free.push(this.active.pop());
    }
  }

  G.Pool = Pool;
})();
