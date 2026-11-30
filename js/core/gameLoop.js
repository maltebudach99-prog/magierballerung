// Game Loop mit festem Logik-Zeitschritt und interpolierter Darstellung.
//
// update(dt) läuft immer mit exakt 1/tickRate Sekunden – unabhängig von der Bildrate.
// render(alpha) läuft einmal pro Bildschirm-Frame; alpha (0..1) gibt an, wie weit wir
// zwischen dem letzten und dem nächsten Logik-Schritt sind (für flüssige Bewegung).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class GameLoop {
    constructor({ update, render, tickRate, maxFrameTime }) {
      this.update = update;
      this.render = render;
      this.step = 1 / tickRate;
      this.maxFrameTime = maxFrameTime;

      this.running = false;
      this.paused = false;
      this.pauseReasons = new Set();
      this.accumulator = 0;
      this.lastTime = 0;
      this.rafId = 0;

      // Statistik (für Debug-Anzeige)
      this.fps = 0;
      this._fpsFrames = 0;
      this._fpsTime = 0;

      this._frame = this._frame.bind(this);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.accumulator = 0;
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this._frame);
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.rafId);
    }

    // Mehrere Gründe können gleichzeitig pausieren (z. B. Menü + Klassenauswahl).
    // Das Spiel läuft erst weiter, wenn kein Grund mehr übrig ist.
    setPaused(paused, reason = 'default') {
      if (paused) this.pauseReasons.add(reason);
      else this.pauseReasons.delete(reason);
      const nowPaused = this.pauseReasons.size > 0;
      if (nowPaused !== this.paused) {
        this.paused = nowPaused;
        this.accumulator = 0;
      }
    }

    _frame(now) {
      if (!this.running) return;

      let frameTime = (now - this.lastTime) / 1000;
      this.lastTime = now;
      if (frameTime < 0) frameTime = 0;
      if (frameTime > this.maxFrameTime) frameTime = this.maxFrameTime;

      this._fpsFrames++;
      this._fpsTime += frameTime;
      if (this._fpsTime >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsTime);
        this._fpsFrames = 0;
        this._fpsTime = 0;
      }

      if (!this.paused) {
        this.accumulator += frameTime;
        while (this.accumulator >= this.step) {
          this.update(this.step);
          this.accumulator -= this.step;
        }
      }

      this.render(this.paused ? 1 : this.accumulator / this.step, frameTime);
      this.rafId = requestAnimationFrame(this._frame);
    }
  }

  G.GameLoop = GameLoop;
})();
