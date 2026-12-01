// Effekte, Elemente, Ausrüstungs-Aussehen, Klänge und Einstellungen (reine Daten).
// Logik: js/systems/particles.js, js/systems/audio.js, js/systems/settings.js, js/entities/equipmentLook.js
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // Partikel-Vorlagen. shape: circle | square | shard | star | smoke | line
  const particles = {
    ember: { shape: 'square', life: [0.4, 0.9], speed: [20, 70], size: [1.5, 3.5], gravity: -60, drag: 1.5, colors: ['#ff7a1a', '#ffb020', '#ff4a1a'], glow: true },
    smoke: { shape: 'smoke', life: [0.6, 1.2], speed: [8, 25], size: [5, 9], grow: 14, gravity: -18, drag: 1, colors: ['rgba(60, 60, 60, 0.35)', 'rgba(40, 30, 30, 0.3)'] },
    shadowSmoke: { shape: 'smoke', life: [0.6, 1.1], speed: [8, 22], size: [4, 8], grow: 12, gravity: -15, drag: 1, colors: ['rgba(90, 40, 140, 0.35)', 'rgba(30, 10, 50, 0.4)'] },
    shard: { shape: 'shard', life: [0.35, 0.7], speed: [80, 190], size: [3, 6], gravity: 120, drag: 2.5, colors: ['#bfe9ff', '#ffffff', '#9fe0ff'] },
    frost: { shape: 'smoke', life: [0.7, 1.3], speed: [6, 20], size: [6, 10], grow: 10, gravity: -6, drag: 1, colors: ['rgba(190, 230, 255, 0.28)', 'rgba(220, 245, 255, 0.22)'] },
    spark: { shape: 'line', life: [0.18, 0.4], speed: [120, 260], size: [4, 8], gravity: 0, drag: 4, colors: ['#fff3c4', '#ffffff', '#ffd23f'], glow: true },
    lightning: { shape: 'line', life: [0.12, 0.25], speed: [150, 300], size: [6, 10], gravity: 0, drag: 5, colors: ['#e8f6ff', '#9fd8ff'], glow: true },
    dust: { shape: 'smoke', life: [0.35, 0.6], speed: [6, 18], size: [2.5, 4.5], grow: 6, gravity: -4, drag: 2, colors: ['rgba(200, 190, 160, 0.3)'] },
    debris: { shape: 'square', life: [0.4, 0.8], speed: [60, 170], size: [2, 4.5], gravity: 160, drag: 2, colors: null },
    star: { shape: 'star', life: [0.6, 1.3], speed: [10, 50], size: [2.5, 4.5], gravity: 30, drag: 1, colors: ['#ffffff', '#fff3a0'], glow: true },
    rainbow: { shape: 'star', life: [0.6, 1.2], speed: [15, 60], size: [2.5, 4], gravity: 10, drag: 1.2, colors: 'rainbow', glow: true },
    rune: { shape: 'circle', life: [0.6, 1.1], speed: [6, 18], size: [1.5, 2.5], gravity: -30, drag: 1, colors: ['#ffd23f', '#ffe58a'], glow: true },
    leaf: { shape: 'square', life: [0.5, 0.9], speed: [20, 60], size: [2, 3.5], gravity: 40, drag: 1.5, colors: ['#7bd36a', '#a6f36b'], glow: false },
    aura: { shape: 'circle', life: [0.6, 1], speed: [6, 16], size: [1.5, 3], gravity: -40, drag: 1, colors: null, glow: true },
    spawn: { shape: 'circle', life: [0.3, 0.6], speed: [40, 110], size: [2, 3.5], gravity: 0, drag: 3, colors: ['#9b59ff', '#c58bff', '#3a1f60'], glow: true },
    soul: { shape: 'circle', life: [0.5, 1.0], speed: [10, 40], size: [1.5, 3], gravity: -50, drag: 1.5, colors: ['#8f6bff', '#6fd3ff', '#5b2a9e'], glow: true },
    confetti: { shape: 'square', life: [0.8, 1.4], speed: [80, 200], size: [2.5, 4], gravity: 220, drag: 1.5, colors: ['#ffd23f', '#5ee08a', '#ff7ad9', '#7fe3ff', '#ff7a1a'] },
  };

  // Elemente: Farbe für Angriffe/Zauber + Partikel für Spuren und Einschläge
  const elements = {
    physical: { color: '#d8c39a', glow: '#fff3c4', trail: null, impact: 'spark' },
    nature: { color: '#7bd36a', glow: '#a6f36b', trail: 'leaf', impact: 'leaf' },
    fire: { color: '#ff7a1a', glow: '#ffb020', trail: 'ember', impact: 'ember', smoke: 'smoke' },
    ice: { color: '#9fe0ff', glow: '#e8f6ff', trail: 'frost', impact: 'shard' },
    lightning: { color: '#9fd8ff', glow: '#e8f6ff', trail: 'spark', impact: 'lightning' },
    shadow: { color: '#9b59ff', glow: '#c58bff', trail: 'shadowSmoke', impact: 'shadowSmoke' },
    crystal: { color: '#7fe3ff', glow: '#ffffff', trail: 'spark', impact: 'shard' },
    arcane: { color: '#7fe3ff', glow: '#c58bff', trail: null, impact: 'spark' },
    poison: { color: '#7ddc3a', glow: '#b6ff3a', trail: null, impact: 'leaf' },
    rainbow: { color: 'rainbow', glow: '#ff7ad9', trail: 'rainbow', impact: 'rainbow' },
  };

  // Element jeder Fähigkeit (Farbe/Partikel bei Flug und Einschlag)
  const abilityElements = {
    fireball: 'fire', chainLightning: 'lightning', iceNova: 'ice', meteor: 'fire', arcaneBeam: 'arcane',
    shadowOrb: 'shadow', fireRain: 'fire', blackHole: 'shadow',
    heavySlash: 'physical', doubleStrike: 'physical', whirlwind: 'physical', leapStrike: 'physical',
    shieldWall: 'arcane', berserk: 'fire', earthquake: 'physical', execute: 'shadow',
    multiShot: 'physical', explosiveArrow: 'fire', poisonArrow: 'poison', arrowRain: 'physical',
    piercingArrow: 'arcane', shadowRoll: 'shadow', preciseShot: 'crystal', frostArrow: 'ice',
    shadowCall: 'shadow', shadowStep: 'shadow', shadowScythe: 'shadow', rulersHand: 'arcane',
    soulSpear: 'shadow', shadowLegion: 'shadow', curseField: 'shadow', shadowMonarch: 'shadow',
    sicEm: 'physical', thornWhip: 'nature', spearThrow: 'physical', ferocity: 'physical',
    packCall: 'nature', warHorn: 'physical', snareNet: 'nature', wildBond: 'nature',
    phaseJump: 'arcane', winterStorm: 'ice', sacrifice: 'shadow', beastForm: 'nature', // durch Talente freigeschaltet
  };

  // Aussehen der Ausrüstung je Welt (Herkunft des Items) – Farben und Element
  const worldLooks = {
    none: { metal: '#8a96a3', cloth: null, leather: '#7a5a3a', glow: '#c9d1d9', element: 'physical', fx: null },
    forest: { metal: '#6f8f4a', cloth: '#3c6b35', leather: '#5a4a2a', glow: '#a6f36b', element: 'nature', fx: 'leaf' },
    volcano: { metal: '#5a2a1a', cloth: '#8a2a14', leather: '#4a1a10', glow: '#ff7a1a', element: 'fire', fx: 'ember' },
    ice: { metal: '#a8c8e8', cloth: '#5a7fa8', leather: '#7a95b0', glow: '#9fe0ff', element: 'ice', fx: 'frost' },
    shadow: { metal: '#2a2236', cloth: '#3a1f50', leather: '#241a30', glow: '#b98bff', element: 'shadow', fx: 'shadowSmoke' },
    crystal: { metal: '#5ec8ff', cloth: '#2a4a7a', leather: '#2a3a5a', glow: '#7fe3ff', element: 'crystal', fx: 'spark' },
    mimo: { metal: '#2a1050', cloth: '#1a0a33', leather: '#1a0a33', glow: '#ff7ad9', element: 'rainbow', fx: 'rainbow' },
  };

  // Seltenheit: Zierfarbe, Schimmer, Partikel
  const rarityLooks = {
    normal: { trim: null, shimmer: 0, particles: null },
    epic: { trim: '#b072ff', shimmer: 0.35, particles: null },
    legendary: { trim: '#ffd23f', shimmer: 0.6, particles: 'rune' },
    mimo: { trim: 'rainbow', shimmer: 1, particles: 'rainbow' },
  };

  // Klänge (per Web Audio erzeugt). type: Oszillator; f: Frequenz Start → Ende; d: Dauer; noise: Rauschanteil
  const sounds = {
    attack_mage: { group: 'sfx', type: 'sine', f: [880, 330], d: 0.16, v: 0.25, noise: 0.15, minGap: 0.05 },
    attack_warrior: { group: 'sfx', type: 'noise', f: [1800, 400], d: 0.14, v: 0.3, minGap: 0.05 },
    attack_ranger: { group: 'sfx', type: 'triangle', f: [520, 360], d: 0.1, v: 0.25, minGap: 0.05 },
    hit: { group: 'sfx', type: 'noise', f: [2500, 900], d: 0.05, v: 0.18, minGap: 0.035 },
    crit: { group: 'sfx', type: 'square', f: [660, 220], d: 0.09, v: 0.18, noise: 0.3, minGap: 0.05 },
    enemyDeath: { group: 'sfx', type: 'sine', f: [300, 80], d: 0.18, v: 0.25, noise: 0.2, minGap: 0.04 },
    playerHurt: { group: 'sfx', type: 'sawtooth', f: [180, 70], d: 0.16, v: 0.25, minGap: 0.12 },
    explosion: { group: 'sfx', type: 'noise', f: [600, 60], d: 0.35, v: 0.35, minGap: 0.08 },
    coin: { group: 'sfx', notes: [1320, 1760], d: 0.06, type: 'square', v: 0.12, minGap: 0.05 },
    pickup: { group: 'sfx', notes: [880, 1175], d: 0.06, type: 'sine', v: 0.15, minGap: 0.05 },
    drop_epic: { group: 'sfx', notes: [660, 990], d: 0.09, type: 'triangle', v: 0.2, minGap: 0.1 },
    drop_legendary: { group: 'sfx', notes: [523, 659, 784, 1047], d: 0.1, type: 'triangle', v: 0.25, minGap: 0.2 },
    drop_mimo: { group: 'sfx', notes: [784, 988, 1175, 1568, 1976, 2349], d: 0.09, type: 'sine', v: 0.28, minGap: 0.3 },
    levelUp: { group: 'sfx', notes: [523, 659, 784, 1047, 1319], d: 0.1, type: 'triangle', v: 0.3, minGap: 0.3 },
    quest: { group: 'ui', notes: [784, 988, 1319], d: 0.12, type: 'triangle', v: 0.25, minGap: 0.3 },
    chestShake: { group: 'ui', type: 'noise', f: [900, 500], d: 0.05, v: 0.15, minGap: 0.08 },
    chestOpen: { group: 'ui', notes: [392, 523, 784], d: 0.11, type: 'sawtooth', v: 0.2, noise: 0.2, minGap: 0.3 },
    bossAppear: { group: 'sfx', type: 'sawtooth', f: [90, 40], d: 0.9, v: 0.35, noise: 0.3, minGap: 1 },
    dash: { group: 'sfx', type: 'noise', f: [1200, 3000], d: 0.15, v: 0.2, minGap: 0.1 },
    menuOpen: { group: 'ui', type: 'sine', f: [520, 780], d: 0.08, v: 0.15, minGap: 0.08 },
    menuClick: { group: 'ui', type: 'triangle', f: [700, 600], d: 0.04, v: 0.12, minGap: 0.03 },
    error: { group: 'ui', type: 'square', f: [220, 160], d: 0.12, v: 0.15, minGap: 0.15 },
  };

  // Effektqualität: Partikel-Limit und -Dichte, Wetter-Anteil
  const quality = {
    low: { name: 'Niedrig', particleLimit: 150, density: 0.35, weather: 0.4 },
    medium: { name: 'Mittel', particleLimit: 450, density: 0.7, weather: 0.75 },
    high: { name: 'Hoch', particleLimit: 1000, density: 1, weather: 1 },
  };

  const settingsDefaults = {
    masterVolume: 0.7,
    sfxVolume: 0.8,
    uiVolume: 0.6,
    quality: 'high',
    damageNumbers: true,
    screenShake: true,
  };

  function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    }
    return obj;
  }

  G.effectData = deepFreeze({ particles, elements, abilityElements, worldLooks, rarityLooks, sounds, quality, settingsDefaults });
})();
