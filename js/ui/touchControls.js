// Touch-Steuerung für Handy/Tablet: virtueller Joystick (linke Bildschirmhälfte), Zielen und
// Dauerangriff per Finger (rechte Hälfte), Fähigkeits-Buttons unten rechts.
// Wird erst beim ersten Berühren aktiv – mit Maus/Tastatur bleibt alles wie bisher.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const STICK_RADIUS = 56;

  class TouchControls {
    constructor({ canvas, input, loop, skillTree, abilityData, abilities, onCast }) {
      this.canvas = canvas;
      this.input = input;
      this.loop = loop;
      this.skillTree = skillTree;
      this.abilityData = abilityData;
      this.abilities = abilities;
      this.onCast = onCast;
      this.enabled = false;
      this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
      this.aimId = null;
      this.buttonsRoot = document.getElementById('touch-abilities');
      this._slotKey = '';
      this._cooling = [];

      const opts = { passive: false };
      canvas.addEventListener('touchstart', (e) => this._onStart(e), opts);
      canvas.addEventListener('touchmove', (e) => this._onMove(e), opts);
      canvas.addEventListener('touchend', (e) => this._onEnd(e), opts);
      canvas.addEventListener('touchcancel', (e) => this._onEnd(e), opts);
      window.addEventListener('blur', () => this.release());
      if (this.buttonsRoot) {
        this.buttonsRoot.addEventListener('touchstart', (e) => {
          const b = e.target.closest('[data-slot]');
          if (!b) return;
          e.preventDefault();
          b.classList.add('pressed');
          if (!this.loop.paused) this.onCast(Number(b.dataset.slot));
        }, opts);
        this.buttonsRoot.addEventListener('touchend', (e) => {
          const b = e.target.closest('[data-slot]');
          if (b) b.classList.remove('pressed');
        });
        // Auch per Maus bedienbar (z. B. Tablet mit Maus)
        this.buttonsRoot.addEventListener('click', (e) => {
          const b = e.target.closest('[data-slot]');
          if (b && !this.loop.paused) this.onCast(Number(b.dataset.slot));
        });
      }
    }

    _enable() {
      if (this.enabled) return;
      this.enabled = true;
      document.body.classList.add('touch');
      if (this.buttonsRoot) this.buttonsRoot.classList.remove('hidden');
      this.refreshButtons();
      // Icons/Abklingzeiten außerhalb des Game Loops aktualisieren, DOM nur bei Änderungen
      setInterval(() => this.refreshButtons(), 250);
    }

    _pos(t) {
      const rect = this.canvas.getBoundingClientRect();
      return { x: t.clientX - rect.left, y: t.clientY - rect.top };
    }

    _onStart(e) {
      e.preventDefault(); // keine simulierten Mausklicks
      this._enable();
      if (this.loop.paused) return;
      const w = this.canvas.clientWidth;
      for (const t of e.changedTouches) {
        const p = this._pos(t);
        if (p.x < w * 0.45 && this.stick.id === null) {
          this.stick.id = t.identifier;
          this.stick.ox = this.stick.x = p.x;
          this.stick.oy = this.stick.y = p.y;
          this.input.virtualAxis.active = true;
          this.input.virtualAxis.x = 0;
          this.input.virtualAxis.y = 0;
        } else if (this.aimId === null) {
          this.aimId = t.identifier;
          this._aimAt(p);
          this.input.mouse.leftDown = true;
        }
      }
    }

    _onMove(e) {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const p = this._pos(t);
        if (t.identifier === this.stick.id) this._moveStick(p);
        else if (t.identifier === this.aimId) this._aimAt(p);
      }
    }

    _onEnd(e) {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.stick.id) this._releaseStick();
        else if (t.identifier === this.aimId) {
          this.aimId = null;
          this.input.mouse.leftDown = false;
        }
      }
    }

    _aimAt(p) {
      this.input.mouse.x = p.x;
      this.input.mouse.y = p.y;
      this.input.mouse.hasPosition = true;
    }

    _moveStick(p) {
      let dx = p.x - this.stick.ox;
      let dy = p.y - this.stick.oy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > STICK_RADIUS) {
        // Joystick wandert mit, wenn der Finger weit hinauszieht
        this.stick.ox += (dx / d) * (d - STICK_RADIUS);
        this.stick.oy += (dy / d) * (d - STICK_RADIUS);
        dx = p.x - this.stick.ox;
        dy = p.y - this.stick.oy;
      }
      this.stick.x = p.x;
      this.stick.y = p.y;
      const k = Math.min(1, Math.sqrt(dx * dx + dy * dy) / STICK_RADIUS);
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      const dead = k < 0.15 ? 0 : k; // kleine Totzone
      this.input.virtualAxis.x = (dx / len) * dead;
      this.input.virtualAxis.y = (dy / len) * dead;
    }

    _releaseStick() {
      this.stick.id = null;
      this.input.virtualAxis.active = false;
      this.input.virtualAxis.x = 0;
      this.input.virtualAxis.y = 0;
    }

    release() {
      this._releaseStick();
      this.aimId = null;
      this.input.mouse.leftDown = false;
    }

    refreshButtons() {
      if (!this.buttonsRoot || !this.enabled) return;
      const slots = this.skillTree.slots;
      const key = slots.join(',');
      if (key !== this._slotKey) {
        this._slotKey = key;
        let html = '';
        for (let i = 0; i < slots.length; i++) {
          const def = slots[i] ? this.abilityData.byId[slots[i]] : null;
          html += `<button type="button" class="touch-ability${def ? '' : ' empty'}" data-slot="${i}" aria-label="${def ? def.name : G.t('touch.emptySlot')}">${def ? def.icon : ''}<span class="hud-key">${i + 1}</span></button>`;
        }
        this.buttonsRoot.innerHTML = html;
        this._cooling = [];
      }
      const buttons = this.buttonsRoot.children;
      for (let i = 0; i < slots.length && i < buttons.length; i++) {
        const cooling = !!slots[i] && this.abilities.cooldownFor(slots[i]) > 0;
        if (this._cooling[i] !== cooling) {
          this._cooling[i] = cooling;
          buttons[i].classList.toggle('cooling', cooling);
        }
      }
    }

    // Joystick im Bildschirm zeichnen (nach dem HUD)
    render(ctx) {
      if (!this.enabled || this.stick.id === null) return;
      const s = this.stick;
      ctx.beginPath();
      ctx.arc(s.ox, s.oy, STICK_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(13, 17, 23, 0.35)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(230, 237, 243, 0.35)';
      ctx.stroke();
      let dx = s.x - s.ox;
      let dy = s.y - s.oy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > STICK_RADIUS) {
        dx = (dx / d) * STICK_RADIUS;
        dy = (dy / d) * STICK_RADIUS;
      }
      ctx.beginPath();
      ctx.arc(s.ox + dx, s.oy + dy, 24, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(230, 237, 243, 0.45)';
      ctx.fill();
    }
  }

  G.TouchControls = TouchControls;
})();
