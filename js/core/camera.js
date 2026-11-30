// Kamera, die einem Ziel weich folgt und an den Weltrand begrenzt ist.
// x/y sind die Welt-Koordinaten der linken oberen Bildschirmecke.
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  class Camera {
    constructor({ followSharpness }) {
      this.x = 0;
      this.y = 0;
      this.prevX = 0;
      this.prevY = 0;
      this.renderX = 0;
      this.renderY = 0;
      this.viewWidth = 0;
      this.viewHeight = 0;
      this.boundsWidth = Infinity;
      this.boundsHeight = Infinity;
      this.followSharpness = followSharpness;
      this.target = null;
      // Bildschirmwackeln: nur Anzeige-Versatz (shakeX/Y), beeinflusst weder Logik noch Zielen
      this.shakeEnabled = true;
      this.trauma = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this._shakeTime = 0;
    }

    // amount 0..1 (0,2 = leichter Treffer, 0,6 = Bossangriff); addiert sich bis max. 1
    shake(amount) {
      if (!this.shakeEnabled) return;
      this.trauma = Math.min(1, this.trauma + amount);
    }

    updateShake(dt) {
      if (this.trauma <= 0) {
        this.shakeX = this.shakeY = 0;
        return;
      }
      this._shakeTime += dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
      const k = this.trauma * this.trauma * 14; // max. 14 px
      const t = this._shakeTime * 40;
      this.shakeX = Math.round((Math.sin(t * 1.1) + Math.sin(t * 2.3) * 0.5) * k * 0.67);
      this.shakeY = Math.round((Math.cos(t * 1.3) + Math.sin(t * 1.9) * 0.5) * k * 0.67);
    }

    setViewport(width, height) {
      this.viewWidth = width;
      this.viewHeight = height;
      this._clamp();
      this._syncRenderPosition();
    }

    setBounds(width, height) {
      this.boundsWidth = width;
      this.boundsHeight = height;
      this._clamp();
      this._syncRenderPosition();
    }

    follow(target) {
      this.target = target;
    }

    // Sofort auf das Ziel springen (nach Laden, Import, Teleport).
    snapToTarget() {
      if (!this.target) return;
      this.x = this.target.x - this.viewWidth / 2;
      this.y = this.target.y - this.viewHeight / 2;
      this._clamp();
      this.prevX = this.x;
      this.prevY = this.y;
      this._syncRenderPosition();
    }

    // Nach Sprüngen (Laden, Größenänderung) sofort gültige Render-Position setzen, damit
    // screenToWorld nicht bis zum nächsten gezeichneten Frame mit alten Werten rechnet.
    _syncRenderPosition() {
      this.prevX = this.x;
      this.prevY = this.y;
      this.renderX = Math.round(this.x);
      this.renderY = Math.round(this.y);
    }

    update(dt) {
      this.prevX = this.x;
      this.prevY = this.y;
      this.updateShake(dt);
      if (!this.target) return;
      const targetX = this.target.x - this.viewWidth / 2;
      const targetY = this.target.y - this.viewHeight / 2;
      // Bildraten-unabhängige Glättung
      const t = 1 - Math.exp(-this.followSharpness * dt);
      this.x += (targetX - this.x) * t;
      this.y += (targetY - this.y) * t;
      this._clamp();
    }

    // Interpolierte Position für den aktuellen Frame (ohne neue Objekte zu erzeugen).
    computeRenderPosition(alpha) {
      this.renderX = Math.round(this.prevX + (this.x - this.prevX) * alpha);
      this.renderY = Math.round(this.prevY + (this.y - this.prevY) * alpha);
    }

    // Bildschirm → Welt. Nutzt die zuletzt GEZEICHNETE Kameraposition, damit der Punkt
    // exakt dem entspricht, was unter dem Mauszeiger zu sehen ist. Schreibt in "out".
    screenToWorld(screenX, screenY, out) {
      out.x = screenX + this.renderX;
      out.y = screenY + this.renderY;
      return out;
    }

    _clamp() {
      this.x = clampAxis(this.x, this.viewWidth, this.boundsWidth);
      this.y = clampAxis(this.y, this.viewHeight, this.boundsHeight);
    }
  }

  function clampAxis(pos, view, bounds) {
    if (!isFinite(bounds)) return pos;
    if (view >= bounds) return (bounds - view) / 2; // Welt kleiner als Bildschirm: zentrieren
    if (pos < 0) return 0;
    if (pos > bounds - view) return bounds - view;
    return pos;
  }

  G.Camera = Camera;
})();
