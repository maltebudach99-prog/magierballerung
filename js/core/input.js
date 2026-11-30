// Tastatur-Eingabe: merkt sich gedrückte Tasten (per KeyboardEvent.code, layoutunabhängig).
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const BLOCK_DEFAULT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  function isTypingTarget(el) {
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
  }

  class Input {
    // canvas: Mausposition wird relativ zu diesem Element gemessen, Angriffe nur per Klick darauf.
    constructor(canvas) {
      this.down = new Set();
      this.axis = { x: 0, y: 0 }; // wird wiederverwendet, keine Allokation pro Frame

      // Mausposition in Bildschirm-Koordinaten (CSS-Pixel, relativ zum Canvas)
      this.mouse = { x: 0, y: 0, hasPosition: false, leftDown: false };
      // Virtueller Joystick (Touch): analoge Richtung, Länge 0..1 (js/ui/touchControls.js)
      this.virtualAxis = { x: 0, y: 0, active: false };

      window.addEventListener('keydown', (e) => {
        if (isTypingTarget(e.target)) return;
        this.down.add(e.code);
        if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
      });
      window.addEventListener('keyup', (e) => this.down.delete(e.code));
      window.addEventListener('blur', () => this.clear());

      window.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
        this.mouse.hasPosition = true;
      });
      canvas.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const rect = canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
        this.mouse.hasPosition = true;
        this.mouse.leftDown = true;
        e.preventDefault();
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.mouse.leftDown = false;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    isDown(code) {
      return this.down.has(code);
    }

    clear() {
      this.down.clear();
      this.mouse.leftDown = false;
    }

    // Bewegungsrichtung aus WASD / Pfeiltasten, auf Länge 1 normiert.
    readMoveAxis() {
      let x = 0;
      let y = 0;
      if (this.down.has('KeyA') || this.down.has('ArrowLeft')) x -= 1;
      if (this.down.has('KeyD') || this.down.has('ArrowRight')) x += 1;
      if (this.down.has('KeyW') || this.down.has('ArrowUp')) y -= 1;
      if (this.down.has('KeyS') || this.down.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      if (x === 0 && y === 0 && this.virtualAxis.active) {
        x = this.virtualAxis.x;
        y = this.virtualAxis.y;
      }
      this.axis.x = x;
      this.axis.y = y;
      return this.axis;
    }
  }

  G.Input = Input;
})();
