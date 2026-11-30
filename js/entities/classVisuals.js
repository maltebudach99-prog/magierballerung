// Aussehen und Angriffsanimationen der Klassen (Draufsicht).
// Gezeichnet wird in lokalen Koordinaten: +x zeigt in Blickrichtung, +y ist die rechte Hand.
// progress: 0 = Angriff gerade ausgelöst … 1 = Animation fertig; -1 = keine Animation.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const TAU = Math.PI * 2;

  function circle(ctx, x, y, r, fill, stroke, lineWidth) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lineWidth || 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function easeOut(t) {
    return 1 - (1 - t) * (1 - t);
  }

  // ---------- Magier: Robe, Spitzhut, Stab mit leuchtender Kugel ----------
  function drawMage(ctx, def, r, progress) {
    const c = def.colors;
    const casting = progress >= 0;

    // Stab in der rechten Hand, beim Zaubern nach vorne gestoßen
    const thrust = casting ? 6 * (1 - easeOut(progress)) : 0;
    const handY = r * 0.75;
    const tipX = r + 12 + thrust;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#5a3a1e';
    ctx.beginPath();
    ctx.moveTo(-6 + thrust, handY);
    ctx.lineTo(tipX, handY);
    ctx.stroke();

    // Körper (Robe)
    circle(ctx, 0, 0, r, c.body, c.outline, 3);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.trim;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, -0.9, 0.9);
    ctx.stroke();

    // Hut: Krempe, Kegel, nach hinten fallende Spitze
    circle(ctx, 0, 0, r * 0.72, c.outline, null);
    circle(ctx, -1, 0, r * 0.48, c.body, c.trim, 1.5);
    circle(ctx, -r * 0.28, 0, 2.5, c.accent, null);

    // Kugel am Stab; leuchtet beim Zaubern auf
    const glow = casting ? 1 - progress : 0;
    circle(ctx, tipX, handY, 9 + 10 * glow, `rgba(127, 227, 255, ${0.18 + 0.4 * glow})`, null);
    circle(ctx, tipX, handY, 4 + 2 * glow, c.accent, '#ffffff', 1);
    if (casting && progress < 0.5) {
      circle(ctx, tipX, handY, 6 + 30 * progress, null, `rgba(255, 255, 255, ${1 - progress * 2})`, 2);
    }
  }

  // ---------- Krieger: Rüstung, Helm mit Federbusch, Schild, Schwert ----------
  function drawWarrior(ctx, def, r, progress, swingOffset) {
    const c = def.colors;
    const attack = def.attack;
    const swinging = progress >= 0;
    const halfArc = (attack.arcDegrees * Math.PI) / 360;

    // Schlagbogen (Wirkungsbereich) – relativ zur Angriffsrichtung
    let swordAngle = 0.9; // Ruhestellung: Schwert schräg nach vorne rechts
    if (swinging) {
      const t = easeOut(Math.min(1, progress * 1.4));
      const start = swingOffset - halfArc;
      swordAngle = start + 2 * halfArc * t;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, attack.range, start, swordAngle);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 245, 220, ${0.32 * (1 - progress)})`;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - progress)})`;
      ctx.beginPath();
      ctx.arc(0, 0, attack.range, start, swordAngle);
      ctx.stroke();
    }

    // Schwert
    ctx.save();
    ctx.rotate(swordAngle);
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#e8edf2';
    ctx.strokeStyle = '#59636d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 0.6, -3);
    ctx.lineTo(r + 30, -2);
    ctx.lineTo(r + 36, 0);
    ctx.lineTo(r + 30, 2);
    ctx.lineTo(r * 0.6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c9a227'; // Parierstange
    ctx.fillRect(r * 0.6 - 2, -7, 4, 14);
    ctx.restore();

    // Körper (Plattenrüstung)
    circle(ctx, 0, 0, r, c.body, c.outline, 3);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.8);
    ctx.lineTo(-r * 0.5, r * 0.8);
    ctx.stroke();

    // Schild in der linken Hand
    ctx.save();
    ctx.translate(r * 0.45, -r * 0.85);
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 12, 0, 0, TAU);
    ctx.fillStyle = c.accent;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.trim;
    ctx.stroke();
    ctx.restore();

    // Helm mit Federbusch
    circle(ctx, 0, 0, r * 0.55, c.trim, c.outline, 2);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.lineTo(r * 0.15, 0);
    ctx.stroke();
    ctx.fillStyle = c.outline; // Visierschlitz
    ctx.fillRect(r * 0.3, -4, 3, 8);
  }

  // ---------- Waldläufer: Kapuze, Köcher, Bogen ----------
  function drawRanger(ctx, def, r, progress) {
    const c = def.colors;

    // Köcher auf dem Rücken
    ctx.save();
    ctx.translate(-r * 0.7, -r * 0.45);
    ctx.rotate(-0.5);
    ctx.fillStyle = c.accent;
    ctx.fillRect(-4, -9, 8, 18);
    ctx.fillStyle = '#e9e2cf';
    ctx.fillRect(-3, -12, 2, 4);
    ctx.fillRect(1, -12, 2, 4);
    ctx.restore();

    // Körper
    circle(ctx, 0, 0, r, c.body, c.outline, 3);

    // Kapuze (nach hinten versetzt)
    circle(ctx, -r * 0.18, 0, r * 0.62, c.outline, c.trim, 1.5);
    circle(ctx, r * 0.12, 0, r * 0.3, '#e0b48a', null); // Gesicht

    // Bogen: nach dem Schuss Rückstoß, Sehne wird danach wieder gespannt
    const shooting = progress >= 0;
    const recoil = shooting ? 4 * (1 - easeOut(progress)) : 0;
    const draw = shooting ? progress : 1; // 0 = Sehne entspannt, 1 = voll gespannt
    const bowCx = r - 4 - recoil;
    const bowR = 15;
    const tipAngle = 1.15;
    const tipX = bowCx + bowR * Math.cos(tipAngle);
    const tipY = bowR * Math.sin(tipAngle);
    const pullX = tipX - 9 * draw;

    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#f2efe6';
    ctx.beginPath();
    ctx.moveTo(tipX, -tipY);
    ctx.lineTo(pullX, 0);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = c.accent;
    ctx.beginPath();
    ctx.arc(bowCx, 0, bowR, -tipAngle, tipAngle);
    ctx.stroke();

    // Eingelegter Pfeil, sobald die Sehne wieder gespannt wird
    if (draw > 0.45) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#d8c39a';
      ctx.beginPath();
      ctx.moveTo(pullX, 0);
      ctx.lineTo(bowCx + bowR + 6, 0);
      ctx.stroke();
      ctx.fillStyle = '#b8c0c8';
      ctx.beginPath();
      ctx.moveTo(bowCx + bowR + 10, 0);
      ctx.lineTo(bowCx + bowR + 4, -3);
      ctx.lineTo(bowCx + bowR + 4, 3);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---------- Nekromant: dunkle Kapuzenrobe, leuchtende Augen, Schattenklinge ----------
  function necroBlade(ctx, def, r, progress) {
    const c = def.colors;
    const casting = progress >= 0;
    const thrust = casting ? 9 * (1 - easeOut(progress)) : 0;
    const hx = r * 0.55 + thrust;
    const hy = r * 0.78;
    // gebogene Klinge aus Schatten
    ctx.beginPath();
    ctx.moveTo(hx, hy - 2.5);
    ctx.quadraticCurveTo(hx + 16, hy - 9, hx + 26, hy - 2);
    ctx.quadraticCurveTo(hx + 14, hy + 1, hx, hy + 2.5);
    ctx.closePath();
    ctx.fillStyle = '#2a1450';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = c.accent;
    ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.fillRect(hx - 3, hy - 4, 3, 8);
    if (casting && progress < 0.6) {
      circle(ctx, hx + 22, hy - 3, 5 + 14 * progress, `rgba(143, 107, 255, ${0.6 * (1 - progress / 0.6)})`, null);
    }
  }

  function necroHood(ctx, def, r) {
    const c = def.colors;
    circle(ctx, -r * 0.1, 0, r * 0.66, '#0b0814', c.trim, 1.5);
    circle(ctx, r * 0.08, 0, r * 0.36, '#05030a', null); // dunkles Gesicht
    const glow = c.glow || c.accent;
    for (const side of [-1, 1]) {
      circle(ctx, r * 0.26, side * r * 0.14, 3.2, 'rgba(111, 211, 255, 0.35)', null);
      circle(ctx, r * 0.26, side * r * 0.14, 1.5, glow, null);
    }
  }

  function drawNecromancer(ctx, def, r, progress) {
    const c = def.colors;
    // Schattenschleier hinter der Robe
    for (let k = 0; k < 3; k++) circle(ctx, -r * (0.9 + k * 0.18), (k - 1) * r * 0.45, r * (0.32 - k * 0.05), 'rgba(40, 20, 70, 0.55)', null);
    circle(ctx, 0, 0, r, c.body, c.outline, 3);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.trim;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, -1.1, 1.1);
    ctx.stroke();
    necroHood(ctx, def, r);
    necroBlade(ctx, def, r, progress);
  }

  // ---------- Bestienzähmer: Fellumhang, Wolfspelz-Kapuze, Peitsche ----------
  // Schwung der Peitsche (wie beim Krieger, aber schmal und lang); gibt den Winkel zurück
  function whipSwing(ctx, def, progress, swingOffset, color) {
    if (progress < 0) return 0.6;
    const halfArc = (def.attack.arcDegrees * Math.PI) / 360;
    const t = easeOut(Math.min(1, progress * 1.4));
    const start = swingOffset - halfArc;
    const a = start + 2 * halfArc * t;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, def.attack.range, start, a);
    ctx.closePath();
    ctx.fillStyle = color ? color.replace('ALPHA', String(0.28 * (1 - progress))) : `rgba(217, 179, 140, ${0.28 * (1 - progress)})`;
    ctx.fill();
    return a;
  }

  function whipLash(ctx, def, r, angle, progress, lashColor) {
    ctx.save();
    ctx.rotate(angle);
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3a2414';
    ctx.beginPath();
    ctx.moveTo(r * 0.4, 0);
    ctx.lineTo(r + 4, 0); // Griff
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = lashColor || def.colors.trim;
    ctx.beginPath();
    ctx.moveTo(r + 4, 0);
    if (progress >= 0) {
      const len = def.attack.range - r;
      const wave = Math.sin(progress * Math.PI) * 10;
      ctx.quadraticCurveTo(r + len * 0.5, wave, r + len, 0); // ausgestreckt
    } else {
      // aufgerollt an der Seite
      ctx.arc(r + 9, 3, 5, Math.PI, Math.PI * 3);
    }
    ctx.stroke();
    ctx.restore();
  }

  function beastHead(ctx, def, r) {
    const c = def.colors;
    // Wolfspelz mit Ohren und Schnauze nach vorne
    ctx.fillStyle = '#7a6a5a';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.05, side * r * 0.36);
      ctx.lineTo(-r * 0.42, side * r * 0.72);
      ctx.lineTo(-r * 0.45, side * r * 0.28);
      ctx.closePath();
      ctx.fill();
    }
    circle(ctx, -r * 0.1, 0, r * 0.6, '#8a7a6a', c.outline, 1.5);
    circle(ctx, r * 0.16, 0, r * 0.3, '#e0b48a', null); // Gesicht
    ctx.fillStyle = '#6a5a4a';
    ctx.beginPath();
    ctx.ellipse(r * 0.28, 0, r * 0.2, r * 0.32, 0, -Math.PI / 2, Math.PI / 2, true); // Pelzrand über der Stirn
    ctx.fill();
  }

  function furCloak(ctx, def, r) {
    for (let k = 0; k < 5; k++) {
      const a = Math.PI - 0.9 + k * 0.45;
      circle(ctx, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.34, k % 2 ? '#a08a6a' : '#8a7458', null);
    }
  }

  function drawBeastmaster(ctx, def, r, progress, swingOffset) {
    const c = def.colors;
    const angle = whipSwing(ctx, def, progress, swingOffset);
    furCloak(ctx, def, r);
    circle(ctx, 0, 0, r, c.body, c.outline, 3);
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.7);
    ctx.lineTo(r * 0.6, r * 0.7); // Gurt
    ctx.stroke();
    beastHead(ctx, def, r);
    whipLash(ctx, def, r, angle, progress);
  }

  const DRAWERS = { mage: drawMage, warrior: drawWarrior, ranger: drawRanger, necromancer: drawNecromancer, beastmaster: drawBeastmaster };

  // Zeichnet eine Klasse an (x, y). attackAngle wird für Animationen gebraucht, die in
  // Angriffsrichtung bleiben sollen, auch wenn der Spieler die Maus weiterbewegt.
  function draw(ctx, def, x, y, r, aimAngle, attackAngle, progress) {
    const drawer = DRAWERS[def.id];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(aimAngle);
    drawer(ctx, def, r, progress, normalizeAngle(attackAngle - aimAngle));
    ctx.restore();
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }

  G.classVisuals = Object.freeze({ draw, normalizeAngle, parts: Object.freeze({ necroHood, necroBlade, beastHead, furCloak, whipSwing, whipLash }) });
})();
