// Projektil (Zauber, Pfeil). Instanzen werden nur über den Pool im CombatSystem erzeugt.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  class Projectile {
    constructor() {
      this.kind = '';
      this.x = 0;
      this.y = 0;
      this.prevX = 0;
      this.prevY = 0;
      this.dirX = 1;
      this.dirY = 0;
      this.speed = 0;
      this.radius = 0;
      this.range = 0;
      this.travelled = 0;
      this.splashRadius = 0;
      this.damage = 0;
      this.damageType = '';
      this.critChance = 0;
      this.critMultiplier = 1;
      this.pierce = 0;          // 0 = verschwindet beim ersten Treffer, -1 = unbegrenzt
      this.hitList = [];        // bereits getroffene Ziele (für durchbohrende Geschosse)
      this.effects = null;
      this.source = null;
      this.abilityId = null;
      this.allyKind = '';
      this.homing = 0;
      this.trail = null;
      this.trailDist = 0;
      this.onImpact = null;
      this.splash = false;
      this.guaranteedCrit = false;
      this.extraCritMult = 0;
      this.executeThreshold = 0;
      this.executeMultiplier = 1;
    }

    // Setzt alle Felder neu (Wiederverwendung aus dem Pool). dirX/dirY müssen normiert sein.
    // spec: { kind, speed, radius, range, splashRadius, pierce?, effects? }
    // stats: { critChance, critMultiplier, guaranteedCrit?, extraCritMult?, effects? }
    launch(spec, x, y, dirX, dirY, damage, damageType, stats) {
      this.noProc = !!stats.noProc; // z. B. Begleiter: lösen keine Item-Effekte aus
      this.source = stats.source || null; // basic | ability | talent (für Talente)
      this.abilityId = stats.abilityId || null;
      this.allyKind = stats.allyKind || '';
      // Talente: zielsuchend (Drehrate rad/s), Bodenspur, Wirkung beim Aufprall, Explosion zählt als „splash“
      this.homing = spec.homing || 0;
      this.trail = spec.trail || null;
      this.trailDist = 0;
      this.onImpact = spec.onImpact || null;
      this.splash = (spec.splashRadius || 0) > 0 || !!stats.splash;
      // Element (Farbe, Spur- und Einschlagpartikel): Fähigkeit oder angelegte Waffe
      this.element = stats.element || spec.element || null;
      this.trailTimer = 0;
      this.pierce = spec.pierce || 0;
      this.hitList.length = 0;
      this.effects = spec.effects || stats.effects || null;
      this.guaranteedCrit = !!(spec.guaranteedCrit || stats.guaranteedCrit);
      this.extraCritMult = spec.extraCritMult || 0;
      this.executeThreshold = spec.executeThreshold || 0;
      this.executeMultiplier = spec.executeMultiplier || 1;
      this.kind = spec.kind;
      this.x = this.prevX = x;
      this.y = this.prevY = y;
      this.dirX = dirX;
      this.dirY = dirY;
      this.speed = spec.speed;
      this.radius = spec.radius;
      this.range = spec.range;
      this.splashRadius = spec.splashRadius || 0;
      this.travelled = 0;
      this.damage = damage;
      this.damageType = damageType;
      this.critChance = stats.critChance;
      this.critMultiplier = stats.critMultiplier;
    }

    // Gibt false zurück, wenn die Reichweite erschöpft ist.
    update(dt) {
      this.prevX = this.x;
      this.prevY = this.y;
      const step = this.speed * dt;
      this.x += this.dirX * step;
      this.y += this.dirY * step;
      this.travelled += step;
      return this.travelled < this.range;
    }

    render(ctx, alpha) {
      const x = this.prevX + (this.x - this.prevX) * alpha;
      const y = this.prevY + (this.y - this.prevY) * alpha;
      const orb = ORB_KINDS[this.kind];
      const tint = this.element && this.element !== 'physical' && (this.kind === 'magicBolt' || this.kind === 'arrow') ? elementStyle(this.element) : null;
      if (tint) {
        // Normalangriff übernimmt das Element der Waffe (z. B. Feuerstab → Feuerball-Spur)
        if (this.kind === 'magicBolt') renderOrb(ctx, this, x, y, tint.orb);
        else renderArrow(ctx, this, x, y, tint.arrow);
      } else if (this.kind === 'magicBolt') renderMagicBolt(ctx, this, x, y);
      else if (orb) renderOrb(ctx, this, x, y, orb);
      else renderArrow(ctx, this, x, y, ARROW_KINDS[this.kind] || ARROW_KINDS.arrow);
    }
  }

  // Farben je Element (zwischengespeichert; Regenbogen wechselt die Farbe über die Zeit)
  const _styleCache = {};
  const HUE_SOLID = [];
  const HUE_SOFT = [];
  for (let i = 0; i < 36; i++) {
    HUE_SOLID.push(`hsl(${i * 10}, 100%, 65%)`);
    HUE_SOFT.push(`hsla(${i * 10}, 100%, 65%, 0.45)`);
  }
  const _rainbow = { orb: { glow: '', core: '', center: '#ffffff', trail: '' }, arrow: { shaft: '#ffffff', head: '', glow: '', width: 3 } };
  function elementStyle(id) {
    if (id === 'rainbow') {
      const i = Math.floor(performance.now() / 40) % 36;
      _rainbow.orb.core = _rainbow.arrow.head = HUE_SOLID[i];
      _rainbow.orb.glow = _rainbow.arrow.glow = HUE_SOFT[i];
      _rainbow.orb.trail = HUE_SOFT[(i + 6) % 36];
      return _rainbow;
    }
    let s = _styleCache[id];
    if (!s) {
      const el = G.effectData && G.effectData.elements[id];
      if (!el) return null;
      const ha = G.enemyVisuals.hexAlpha;
      s = _styleCache[id] = {
        orb: { glow: ha(el.color, 0.35), core: el.color, center: el.glow, trail: ha(el.color, 0.4) },
        arrow: { shaft: '#d8c39a', head: el.color, glow: ha(el.color, 0.5), width: 2.5 },
      };
    }
    return s;
  }

  // Farben der Fähigkeits-Geschosse
  const ORB_KINDS = {
    fireball: { glow: 'rgba(255, 120, 30, 0.35)', core: '#ff7a1a', center: '#fff3a0', trail: 'rgba(255, 90, 20, 0.4)' },
    shadowOrb: { glow: 'rgba(110, 50, 200, 0.35)', core: '#4a1f8a', center: '#c58bff', trail: 'rgba(80, 30, 150, 0.35)' },
    shadowBolt: { glow: 'rgba(143, 107, 255, 0.3)', core: '#2a1450', center: '#6fd3ff', trail: 'rgba(91, 42, 158, 0.4)' },
    shadowBlade: { glow: 'rgba(143, 107, 255, 0.35)', core: '#5b2a9e', center: '#d8ccff', trail: 'rgba(20, 16, 31, 0.55)' },
    soulSpear: { glow: 'rgba(111, 211, 255, 0.35)', core: '#3a1f80', center: '#6fd3ff', trail: 'rgba(143, 107, 255, 0.45)' },
  };
  const ARROW_KINDS = {
    arrow: { shaft: '#d8c39a', head: '#c4ccd4', glow: null, width: 2 },
    explosiveArrow: { shaft: '#d8c39a', head: '#ff5a2a', glow: 'rgba(255, 120, 40, 0.5)', width: 2.5 },
    poisonArrow: { shaft: '#8fbf6a', head: '#7ddc3a', glow: 'rgba(125, 220, 58, 0.45)', width: 2.5 },
    piercingArrow: { shaft: '#ffffff', head: '#ffffff', glow: 'rgba(255, 255, 255, 0.5)', width: 4 },
    preciseArrow: { shaft: '#ffe58a', head: '#ffd23f', glow: 'rgba(255, 210, 63, 0.55)', width: 3 },
    frostArrow: { shaft: '#bfe9ff', head: '#9fe0ff', glow: 'rgba(159, 224, 255, 0.55)', width: 2.5 },
    spear: { shaft: '#8b5a2b', head: '#d8dee6', glow: null, width: 3.5 },
    bladeWave: { shaft: '#dfe5ea', head: '#ffffff', glow: 'rgba(223, 229, 234, 0.6)', width: 7 }, // Talent „Klingenwelle“
  };

  function renderOrb(ctx, p, x, y, c) {
    ctx.lineCap = 'round';
    ctx.lineWidth = p.radius * 1.3;
    ctx.strokeStyle = c.trail;
    ctx.beginPath();
    ctx.moveTo(x - p.dirX * p.radius * 2.5, y - p.dirY * p.radius * 2.5);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = c.glow;
    ctx.beginPath();
    ctx.arc(x, y, p.radius * 1.7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c.core;
    ctx.beginPath();
    ctx.arc(x, y, p.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c.center;
    ctx.beginPath();
    ctx.arc(x, y, p.radius * 0.45, 0, TAU);
    ctx.fill();
  }

  function renderMagicBolt(ctx, p, x, y) {
    // Schweif
    ctx.lineCap = 'round';
    ctx.lineWidth = p.radius * 1.2;
    ctx.strokeStyle = 'rgba(127, 227, 255, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x - p.dirX * 26, y - p.dirY * 26);
    ctx.lineTo(x, y);
    ctx.stroke();
    // Leuchten + Kern
    ctx.fillStyle = 'rgba(160, 120, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, p.radius * 1.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7fe3ff';
    ctx.beginPath();
    ctx.arc(x, y, p.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, p.radius * 0.45, 0, TAU);
    ctx.fill();
  }

  function renderArrow(ctx, p, x, y, style) {
    const tailX = x - p.dirX * 20;
    const tailY = y - p.dirY * 20;
    if (style.glow) {
      ctx.fillStyle = style.glow;
      ctx.beginPath();
      ctx.arc(x, y, 7 + p.radius * 0.5, 0, TAU);
      ctx.fill();
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = style.width;
    ctx.strokeStyle = style.shaft;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(x, y);
    ctx.stroke();
    // Spitze
    const nx = -p.dirY;
    const ny = p.dirX;
    ctx.fillStyle = style.head;
    ctx.beginPath();
    ctx.moveTo(x + p.dirX * 6, y + p.dirY * 6);
    ctx.lineTo(x + nx * 3, y + ny * 3);
    ctx.lineTo(x - nx * 3, y - ny * 3);
    ctx.closePath();
    ctx.fill();
    // Befiederung
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX - p.dirX * 4 + nx * 4, tailY - p.dirY * 4 + ny * 4);
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX - p.dirX * 4 - nx * 4, tailY - p.dirY * 4 - ny * 4);
    ctx.stroke();
  }

  G.Projectile = Projectile;
})();
