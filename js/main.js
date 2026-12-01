// Einstiegspunkt: verbindet alle Systeme und startet das Spiel.
(function () {
  'use strict';
  const G = window.G;
  const cfg = G.config;
  G.i18n.apply(document); // feste Texte aus index.html über G.t (data-i18n)

  // ----- Canvas -----
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });
  let pixelRatio = 1;
  let viewWidth = 0;
  let viewHeight = 0;

  // ----- Systeme -----
  const input = new G.Input(canvas);
  const world = new G.World(cfg.world);
  const player = new G.Player(cfg.player, world.width, world.height);
  const camera = new G.Camera(cfg.camera);
  const playStats = new G.PlayStats();
  const progression = new G.Progression(G.progressionData);
  const upgrades = new G.UpgradeSystem(G.upgradeData);
  const skillTree = new G.SkillTree({ data: G.abilityData, progression });
  // Talente (Patch 0.2): Punkte aus Stufe + Welt-Endbossen, verändern Spielerwerte und Fähigkeiten
  const talents = new G.TalentSystem({ data: G.talentData, progression, classProvider: () => player.classId });
  skillTree.mods = talents;
  const combat = new G.CombatSystem(cfg.combat, world);
  const waveHud = new G.WaveHud();
  const levelUpFx = new G.LevelUpFx();
  camera.setBounds(world.width, world.height);
  camera.follow(player);

  // Einstellungen, Klang, Partikel (Effekte sind reine Anzeige – Spiel-Logik bleibt unverändert)
  const settings = new G.SettingsSystem({ data: G.effectData });
  const audio = new G.AudioSystem({ data: G.effectData, settings });
  const particles = new G.ParticleSystem({ data: G.effectData });
  G.sfx = (id, vol) => audio.play(id, vol); // für UI-Module (Menüs, Kisten, Quests)
  combat.particles = particles;
  combat.audio = audio;
  combat.camera = camera;
  player.particles = particles;
  player.bonusSource = progression;
  player.upgrades = upgrades;
  player.skillTree = skillTree;
  player.talents = talents;
  combat.setPlayer(player);

  // Ereignis-Bus, Statistik, Rangliste (Quests weiter unten, sie brauchen Inventar & Shop)
  const events = new G.EventBus();
  const stats = new G.StatsSystem({ data: G.questData, playTimeSource: () => playStats.playTime });
  stats.bind(events);
  // Klassen-Meisterschaft (Patch 0.3): Läufe werten, Saisons, Marken – nur über den EventBus angebunden
  const mastery = new G.MasterySystem({ data: G.masteryData, classProvider: () => player.classId });
  mastery.bind(events);
  player.mastery = mastery;
  talents.pageLock = (i) => mastery.pageUnlocked(i); // 3. Talentseite aus dem Marken-Laden
  const leaderboard = new G.Leaderboard({ size: G.questData.leaderboardSize });
  const updateRun = () => leaderboard.update(waves.wave, progression.level, stats.selectedTitle, worlds.currentId);

  // Arenen: aktuelle Welt, Aussehen, Wetter
  const worlds = new G.WorldSystem({ data: G.worldData });
  const weather = new G.WeatherSystem();
  function applyWorldTheme() {
    const theme = worlds.current().theme;
    world.setTheme(theme);
    weather.setTheme(theme, viewWidth, viewHeight);
  }
  progression.onGain = (amount) => events.emit('glueglueGained', { amount });

  // Items
  const itemGen = new G.ItemGenerator(G.itemData);
  const inventory = new G.Inventory({ data: G.itemData });
  inventory.classIdProvider = () => player.classId;
  // Herkunftswelt der Items (bestimmt ihr Aussehen am Charakter)
  itemGen.worldProvider = () => worlds.currentId;
  inventory.worldProvider = () => worlds.currentId;
  player.equipment = inventory;
  player.onPassive = (text, id) => {
    combat.showText(player.x, player.y - player.radius - 18, text, 'item-mimo');
    events.emit('passiveTriggered', { id });
  };
  player.onDamaged = (amount) => {
    if (amount >= 0.5) combat.showText(player.x, player.y - player.radius - 8, String(Math.round(amount)), 'player');
    if (amount >= 0.5) {
      audio.play('playerHurt');
      // starke Treffer (z. B. Bossangriffe) lassen den Bildschirm wackeln
      if (player.maxHp > 0 && amount >= player.maxHp * 0.08) camera.shake(Math.min(0.5, (amount / player.maxHp) * 2));
    }
    events.emit('playerDamaged', { amount, maxHp: player.maxHp });
  };
  inventory.onItemAdded = (item) => events.emit('itemFound', { item });
  inventory.onBulkSold = (count) => events.emit('itemsSold', { count });

  const pickups = new G.PickupSystem({
    data: G.pickupData,
    player,
    progression,
    showText: (x, y, text, style) => combat.showText(x, y, text, style),
    inventory,
    itemData: G.itemData,
    onItemSpawn(item) {
      if (item.rarity === 'mimo') waveHud.showBanner(G.t('banner.mimoFound'), item.name, '#ff7ad9');
      else if (item.rarity === 'legendary') waveHud.showBanner(G.t('banner.legendaryFound'), item.name, '#ffb020');
      // Wertvolle Funde sofort sichern
      if (G.itemData.rarities[item.rarity].protected) saveManager.save('loot');
    },
  });
  // Legendär/MIMO, die noch am Boden liegen, werden mitgespeichert (gehen nie verloren)
  inventory.extraItemsProvider = () => pickups.protectedGroundItems();
  pickups.particles = particles;
  pickups.audio = audio;

  // Crafting & Prestige
  const prestige = new G.PrestigeSystem({ data: G.prestigeData });
  player.prestige = prestige;
  progression.xpMultProvider = () => prestige.xpMult();
  const crafting = new G.CraftingSystem({
    data: G.craftingData,
    itemData: G.itemData,
    generator: itemGen,
    inventory,
    progression,
    player,
    levelSource: () => Math.max(progression.level, waves.wave),
  });
  crafting.materialMultProvider = () => prestige.materialMult();
  crafting.extraMaterialsProvider = () => pickups.protectedGroundMaterials();
  pickups.onMaterial = (id, n) => crafting.addMaterial(id, n);
  crafting.onMaterial = (id, n) => events.emit('materialFound', { id, count: n });
  crafting.onDiscover = (r) => {
    waveHud.showBanner(G.t('banner.recipe'), G.t('banner.recipeSub', { icon: r.icon, name: r.name }), '#ffb36b');
    saveManager.save('recipe');
  };
  crafting.onCrafted = (r, res) => {
    events.emit('itemCrafted', { recipe: r.id });
    if (res.item && res.item.rarity === 'mimo') waveHud.showBanner(G.t('banner.mimoCrafted'), res.item.name, '#ff7ad9');
  };
  crafting.onUpgraded = (item) => events.emit('itemUpgraded', { level: item.upgrade });

  const enemySystem = new G.EnemySystem({
    world,
    player,
    progression,
    pickups,
    showText: (x, y, text, style) => combat.showText(x, y, text, style),
    itemDropper: itemGen,
    callbacks: {
      onKilled(e) {
        // Selbst gesprengte Gegner und mit dem Boss verschwundene Diener zählen nicht
        if (!e.noReward) events.emit('enemyKilled', { id: e.def.id, category: e.def.category, summoned: e.summoned });
        summons.onEnemyKilled(e); // Schattenseele (nur Nekromant)
        talentFx.onEnemyDeath(e); // Talente: z. B. brennende Gegner explodieren
      },
      onBossEnrage(e) {
        waveHud.showBanner(G.t('banner.bossEnraged', { name: e.def.name }), G.t('banner.bossEnragedSub'), '#ff5a3a');
        camera.shake(0.5);
        audio.play('bossAppear', 0.7);
      },
      onBossSpawn(e) {
        waveHud.showBossIntro(e.def.name, G.t('banner.bossIntro', { world: worlds.current().name }));
      },
      onBossDefeated(e) {
        player.refreshBonuses(true); // Trophäe erhöht Leben → voll heilen
        const t = G.progressionData.bossTrophy;
        waveHud.showBanner(
          G.t('banner.bossDefeated', { name: e.def.name }),
          G.t('banner.bossDefeatedSub', { hp: Math.round(t.hpBonus * 100), damage: Math.round(t.damageBonus * 100) }),
          '#ffd23f'
        );
        // Erstsieg über den Boss dieser Welt: Sonderbelohnung der Welt
        if (worlds.registerBossKill(e.def.id)) {
          const fb = worlds.current().rewards.firstBoss;
          progression.addGlueglue(fb.glueglue);
          if (player.classId) {
            const item = itemGen.generate({ rarity: fb.item, ilvl: waves.scaling.itemLevel, classId: player.classId });
            pickups.spawnItem(item, e.x, e.y, 60);
          }
          waveHud.showBanner(
            G.t('banner.firstWin', { world: worlds.current().name }),
            G.t('banner.firstWinSub', { glueglue: fb.glueglue.toLocaleString('de-DE') }),
            '#5ee08a'
          );
        }
        // Erster Sieg über einen Welt-Endboss: +1 Talentpunkt (bleibt auch nach Prestige)
        if (G.talentData.points.bossIds.includes(e.def.id) && progression.bossKills[e.def.id] === 1) {
          waveHud.showBanner(G.t('banner.bossTalent'), G.t('banner.bossTalentSub', { name: e.def.name }), '#ffd23f');
          saveManager.save('talents');
        }
        companions.checkUnlocks(companionUnlockContext());
        crafting.checkDiscoveries({ bossKills: progression.bossKills, worldId: worlds.currentId });
      },
    },
  });
  combat.addTargetGroup(enemySystem.enemies);
  enemySystem.particles = particles;
  enemySystem.audio = audio;
  enemySystem.camera = camera;
  enemySystem.materialDropper = (def) => crafting.rollMaterialDrops(def, worlds.currentId);

  // Begleiter
  const companions = new G.CompanionSystem({ data: G.companionData, player, combat, enemySystem, pickups, progression, world });
  player.companion = companions;
  pickups.goldMultProvider = () => companions.glueglueMult() * prestige.glueglueMult();
  enemySystem.dropBonusProvider = () => companions.dropBonus();
  companions.onUnlock = (def) => {
    waveHud.showBanner(G.t('banner.companion'), G.t('banner.companionSub', { icon: def.icon, name: def.name }), def.visual.glow);
    saveManager.save('companion');
  };
  // Beschworene Verbündete: Klassenbestie, Schattendiener, gerufene Wesen (js/systems/summons.js)
  const summons = new G.SummonSystem({ data: G.summonData, player, combat, enemySystem });
  summons.particles = particles;
  enemySystem.allies = summons; // Gegner greifen auch Bestie, Diener und gerufene Wesen an (Patch 0.3)
  player.allies = summons;      // Talente „Treuer Gefährte“/„Seelenbund“

  const companionUnlockContext = () => ({
    bossKills: progression.bossKills,
    challengesDone: quests.challengesDone,
    secretsDone: quests.secretsDone,
  });

  const abilities = new G.AbilitySystem({ player, combat, enemySystem, world, skillTree, data: G.abilityData });
  abilities.onMessage = (text) => combat.showText(player.x, player.y - player.radius - 14, text, 'info');
  abilities.onCast = (id) => events.emit('abilityUsed', { id });
  abilities.particles = particles;
  abilities.audio = audio;
  abilities.camera = camera;
  abilities.summons = summons;

  // Kampfwirkung der Talente (Auslöser, Stapel, bedingter Schaden)
  const talentFx = new G.TalentEffectSystem({ talents, player, combat, abilities, enemySystem, summons });
  talentFx.onText = (text) => combat.showText(player.x, player.y - player.radius - 18, text, 'info');
  combat.talentFx = talentFx;
  combat.onTrail = (trail, x, y) => talentFx.spawnZone(trail.zone, x, y);
  combat.onImpact = (imp) => talentFx.onImpact(imp);
  player.talentFx = talentFx;
  abilities.talentFx = talentFx;
  summons.talentFx = talentFx;

  // Einstellungen anwenden (beim Start, nach dem Laden und bei jeder Änderung)
  function applySettings() {
    const q = settings.qualityPreset();
    particles.setQuality(q);
    weather.setDensity(q.weather);
    combat.damageNumbers.enabled = settings.get('damageNumbers');
    camera.shakeEnabled = settings.get('screenShake');
    if (!camera.shakeEnabled) camera.trauma = 0;
    audio.applyVolume();
  }
  settings.onChange(applySettings);

  // Fähigkeiten: 1–4 oder Q/E/R/F (nur während das Spiel läuft)
  const CAST_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyQ: 0, KeyE: 1, KeyR: 2, KeyF: 3 };
  window.addEventListener('keydown', (e) => {
    const slot = CAST_KEYS[e.code];
    if (slot === undefined || e.repeat || loop.paused) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    abilities.queueCast(slot);
  });

  // Übungspuppen neben dem Startpunkt
  for (const pos of G.trainingGround.positions) {
    combat.addTarget(new G.TrainingDummy(world.width / 2 + pos.dx, world.height / 2 + pos.dy, G.trainingGround.dummy));
  }

  // Mausposition in Weltkoordinaten (wiederverwendetes Objekt, keine Allokation pro Tick)
  const aim = { x: 0, y: 0 };

  function resize() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, cfg.render.maxPixelRatio);
    viewWidth = window.innerWidth;
    viewHeight = window.innerHeight;
    canvas.width = Math.round(viewWidth * pixelRatio);
    canvas.height = Math.round(viewHeight * pixelRatio);
    canvas.style.width = viewWidth + 'px';
    canvas.style.height = viewHeight + 'px';
    camera.setViewport(viewWidth, viewHeight);
    weather.resize(viewWidth, viewHeight);
    player.renderScale = pixelRatio; // Ausrüstungs-Cache in Bildschirmauflösung
  }
  window.addEventListener('resize', resize);
  resize();

  // ----- Debug-Anzeige (F3) -----
  let showDebug = false;
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F3') {
      e.preventDefault();
      showDebug = !showDebug;
    }
  });

  function renderDebug() {
    const y = 64;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(8, y, 230, 134);
    ctx.fillStyle = '#e6edf3';
    ctx.font = '13px monospace';
    ctx.fillText(`FPS: ${loop.fps}`, 16, y + 6);
    ctx.fillText(`Spieler: ${Math.round(player.x)}, ${Math.round(player.y)}`, 16, y + 24);
    ctx.fillText(`Kamera: ${camera.renderX}, ${camera.renderY}`, 16, y + 42);
    ctx.fillText(`Maus (Welt): ${Math.round(aim.x)}, ${Math.round(aim.y)}`, 16, y + 60);
    ctx.fillText(`Projektile: ${combat.projectiles.active.length} / ${enemySystem.hostile.active.length}`, 16, y + 78);
    ctx.fillText(`Gegner: ${enemySystem.aliveCount()} (max ${enemySystem.maxAlive})`, 16, y + 96);
    ctx.fillText(`Partikel: ${particles.pool.active.length} / ${particles.limit}`, 16, y + 114);
  }

  // ----- Game Loop -----
  function update(dt) {
    // Maus → Welt: muss jeden Tick neu berechnet werden, weil sich die Kamera
    // auch bewegt, wenn die Maus stillsteht.
    if (input.mouse.hasPosition) {
      camera.screenToWorld(input.mouse.x, input.mouse.y, aim);
    } else {
      aim.x = player.x + Math.cos(player.aimAngle) * 100;
      aim.y = player.y + Math.sin(player.aimAngle) * 100;
    }
    player.update(dt, input, aim, combat);
    companions.update(dt);
    summons.update(dt);
    abilities.update(dt, aim);
    talentFx.update(dt);
    mastery.update(dt);
    enemySystem.update(dt);
    combat.update(dt);
    particles.update(dt);
    pickups.update(dt);
    waves.update(dt);
    waveHud.update(dt);
    levelUpFx.update(dt);
    camera.update(dt);
    playStats.update(dt);
    quests.update(dt);
    weather.update(dt, camera.renderX, camera.renderY);
  }

  function render(alpha) {
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.fillStyle = world.background || cfg.render.backgroundColor;
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    camera.computeRenderPosition(alpha);
    ctx.save();
    // Bildschirmwackeln nur als Anzeige-Versatz (Zielen nutzt weiterhin renderX/renderY)
    ctx.translate(-camera.renderX + camera.shakeX, -camera.renderY + camera.shakeY);
    world.render(ctx, camera.renderX, camera.renderY, viewWidth, viewHeight, weather.time);
    pickups.render(ctx);
    abilities.renderGround(ctx);
    talentFx.renderGround(ctx); // Talent-Auren und Fallen
    combat.renderTargets(ctx);
    enemySystem.render(ctx, alpha, camera.renderX, camera.renderY, viewWidth, viewHeight);
    summons.render(ctx, alpha);
    companions.render(ctx, alpha);
    player.render(ctx, alpha);
    if (player.classDef) {
      const title = G.titleName(stats.selectedTitle);
      const badge = mastery.badge(player.classId); // Abzeichen der Klassen-Meisterschaft vor dem Namen
      G.renderPlayerName(ctx, player.prevX + (player.x - player.prevX) * alpha, player.prevY + (player.y - player.prevY) * alpha - player.renderLift, player.radius, badge ? `${badge.icon} ${stats.playerName}` : stats.playerName, title);
    }
    abilities.renderTop(ctx);
    particles.render(ctx, camera.renderX, camera.renderY, viewWidth, viewHeight);
    combat.renderEffects(ctx, alpha);
    levelUpFx.renderWorld(ctx, player.x, player.y);
    ctx.restore();
    weather.render(ctx); // Wetter, Farbschleier und Vignette der Arena (Bildschirmkoordinaten)
    levelUpFx.renderScreen(ctx, viewWidth, viewHeight);

    // Roter Bildschirmrand bei Treffer
    if (player.hurtFlash > 0) {
      ctx.strokeStyle = `rgba(255, 40, 40, ${player.hurtFlash * 3})`;
      ctx.lineWidth = 24;
      ctx.strokeRect(0, 0, viewWidth, viewHeight);
    }

    // Schmale Bildschirme (Handy hochkant): HUD verkleinert zeichnen, damit sich nichts überlappt
    const hudScale = viewWidth < 640 ? Math.max(0.62, viewWidth / 640) : 1;
    const hudW = viewWidth / hudScale;
    const hudH = viewHeight / hudScale;
    if (hudScale !== 1) ctx.setTransform(pixelRatio * hudScale, 0, 0, pixelRatio * hudScale, 0, 0);
    G.renderHud(ctx, player, hudW, hudH, progression, prestige.level);
    G.renderAbilityBar(ctx, hudW, hudH, player, skillTree, abilities, playStats.playTime);
    G.renderTalentHud(ctx, hudW, hudH, player);
    G.renderEquipmentBar(ctx, hudW, hudH, player, inventory, playStats.playTime);
    // Questliste nur, wenn Platz ist (sonst über J / 📜 erreichbar)
    if (player.classDef && viewWidth >= 700 && viewHeight >= 520) G.renderQuestTracker(ctx, hudW, quests);
    waveHud.render(ctx, hudW, hudH, waves, enemySystem, camera, worlds.current().name, hudScale);
    if (hudScale !== 1) ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (touchControls) touchControls.render(ctx);
    if (showDebug) renderDebug();
  }

  const loop = new G.GameLoop({
    update,
    render,
    tickRate: cfg.loop.tickRate,
    maxFrameTime: cfg.loop.maxFrameTime,
  });

  // ----- Speichersystem -----
  const saveManager = new G.SaveManager({
    gameId: cfg.gameId,
    storageKey: cfg.save.storageKey,
    backupKey: cfg.save.backupKey,
    autosaveIntervalMs: cfg.save.autosaveIntervalMs,
    exportFilePrefix: cfg.save.exportFilePrefix,
    migrations: G.saveMigrations,
    gameVersion: G.VERSION,
    // Vorschau vor dem Import und Kopf der .mbsave-Datei (nur Anzeige)
    summarize: (data) => ({
      classId: data.player && G.classes[data.player.classId] ? data.player.classId : null,
      level: data.progression ? data.progression.level : 0,
      wave: data.waves ? data.waves.wave : 0,
      world: data.worlds && G.worldData.byId[data.worlds.current] ? data.worlds.current : null,
      prestige: data.prestige ? data.prestige.level || 0 : 0,
      name: data.stats && typeof data.stats.playerName === 'string' ? data.stats.playerName : '',
    }),
  });

  // ----- Wellen -----
  const defeatOverlay = document.getElementById('defeat');
  const waves = new G.WaveSystem({
    config: G.waveConfig,
    enemySystem,
    player,
    camera,
    world,
    callbacks: {
      onWaveStart(wave, info) {
        const title = G.t('wave.title', { wave });
        if (info.boss) waveHud.showBanner(title, G.t('banner.waveBoss', { name: info.boss.name }), '#ff5a3a');
        else if (info.miniboss) waveHud.showBanner(title, G.t('banner.waveMiniboss', { name: info.miniboss.name }), '#ffb07a');
        else waveHud.showBanner(title, wave === 1 ? G.t('banner.waveFirst') : G.t('banner.waveCount', { count: info.count }), '#ffffff');
        events.emit('waveStarted', { wave, world: worlds.currentId, classId: player.classId });
        talentFx.onWaveStart(); // „1× pro Welle“-Talente wieder bereit
        updateRun();
      },
      onEncircleWarning() {
        combat.showText(player.x, player.y - player.radius - 24, G.t('msg.encircle'), 'crit');
        audio.play('bossAppear', 0.4);
      },
      onWaveComplete(wave) {
        waveHud.showBanner(
          G.t('banner.waveDone', { wave }),
          G.t('banner.waveDoneSub', { percent: Math.round(G.waveConfig.waveClearHeal * 100) }),
          '#5ee08a'
        );
        events.emit('waveCompleted', { wave });
        talentFx.onWaveEnd();
        summons.healAll(G.summonData.allies.waveClearHeal); // Verbündete erholen sich zwischen den Wellen
        worlds.checkUnlocks();
        saveManager.save('wave');
      },
      onDefeat(wave) {
        events.emit('defeat', { wave });
        updateRun();
        pickups.clear();
        combat.clearTransient();
        abilities.clear();
        talentFx.clear();
        summons.clear();
        levelUpFx.clear();
        waveHud.clearBanners();
        document.getElementById('defeat-wave').textContent = G.t('defeat.text', { wave, best: waves.bestWave });
        defeatOverlay.classList.remove('hidden');
        input.clear();
        loop.setPaused(true, 'defeat');
        saveManager.save('defeat');
      },
    },
  });

  document.getElementById('defeat-retry').addEventListener('click', () => {
    defeatOverlay.classList.add('hidden');
    player.revive();
    waves.restartWave();
    input.clear();
    loop.setPaused(false, 'defeat');
    upgradeChoice.openIfPending(); // Stufenaufstieg kurz vor dem Tod nachholen
  });

  waves.worlds = worlds;
  worlds.waves = waves;
  worlds.onUnlock = (w) => {
    waveHud.showBanner(G.t('banner.worldUnlocked'), G.t('banner.worldUnlockedSub', { icon: w.icon, name: w.name }), '#7fe3ff');
  };

  // ----- Stufenaufstieg, Verbesserungen, Fähigkeitenbaum -----
  const isBlocked = () => loop.pauseReasons.has('classSelect') || loop.pauseReasons.has('defeat') || !player.classDef;
  // Nur ein Menü gleichzeitig (jedes Menü prüft seinen eigenen Zustand selbst)
  const menus = [];
  const canOpenMenu = () => !isBlocked() && !upgradeChoice.isOpen && !menus.some((m) => m.isOpen);

  const upgradeChoice = new G.UpgradeChoice({
    upgrades,
    player,
    loop,
    input,
    canOpen: () => !isBlocked(),
    onChosen(u) {
      player.refreshBonuses(false);
      waveHud.showBanner(u.name, u.text, '#ffd23f');
      saveManager.save('upgrade');
    },
  });

  // Talente umverteilen (Punkte entfernen, Seite wechseln, zurücksetzen) nur zwischen den Wellen
  talents.canRespec = () => waves.state !== 'active';
  talents.onChanged = () => {
    player.refreshBonuses(false); // Leben/Mana aus Talenten
    skillTree.sync();             // durch Talente freigeschaltete Fähigkeiten auf Plätze / wieder entfernen
    saveManager.save('talents'); // speichert den ganzen Stand (inkl. Plätze)
  };

  const skillMenu = new G.SkillTreeMenu({
    skillTree,
    talents,
    mastery,
    loop,
    input,
    canOpen: canOpenMenu,
    onChanged: () => saveManager.save('skills'),
  });

  const inventoryMenu = new G.InventoryMenu({
    inventory,
    player,
    progression,
    loop,
    input,
    canOpen: canOpenMenu,
    onChanged: () => saveManager.save('inventory'),
  });

  // ----- Glüglü-Shop -----
  const shop = new G.ShopSystem({
    data: G.chestData,
    itemData: G.itemData,
    generator: itemGen,
    inventory,
    progression,
    player,
    levelSource: () => Math.max(progression.level, waves.wave),
  });
  const shopMenu = new G.ShopMenu({
    shop,
    inventory,
    player,
    progression,
    loop,
    input,
    canOpen: canOpenMenu,
    onChanged: () => saveManager.save('shop'),
  });
  shop.onOpened = (r) => events.emit('chestOpened', { chestId: r.chest.id, rarity: r.item.rarity, luckAfter: r.luckAfter });

  // ----- Quests & Erfolge -----
  // Belohnung gutschreiben, Text für die Benachrichtigung zurückgeben
  function grantReward(reward) {
    if (reward.glueglue) progression.addGlueglue(reward.glueglue);
    if (reward.xp) progression.addXp(reward.xp);
    if (reward.item && player.classId) {
      const item = itemGen.generate({ rarity: reward.item.rarity, ilvl: Math.max(progression.level, waves.wave), classId: player.classId });
      inventory.add(item, true); // Belohnungen gehen nie verloren, auch bei vollem Inventar
    }
    return G.questText.rewardParts(reward).join(' · ');
  }

  const quests = new G.QuestSystem({
    data: G.questData,
    stats,
    grantReward,
    notify(kind, def, rewardText) {
      const sub = G.t('banner.questSub', { name: def.name, reward: rewardText });
      if (kind === 'secret') waveHud.showBanner(G.t('banner.secret'), sub, '#ffd23f');
      else if (kind === 'challenge') waveHud.showBanner(G.t('banner.challenge'), sub, '#5ee08a');
      const kindText = kind === 'daily' ? G.t('quest.kindDaily') : kind === 'weekly' ? G.t('quest.kindWeekly')
        : kind === 'challenge' ? G.t('quest.kindChallenge') : G.t('quest.kindSecret');
      G.toast(G.t('toast.questDone', { kind: kindText, name: def.name, reward: rewardText }), 'success', 4500);
      if (kind === 'challenge' || kind === 'secret') companions.checkUnlocks(companionUnlockContext());
      audio.play('quest');
      if (player.classDef) particles.burst('confetti', player.x, player.y - player.radius, 30);
      saveManager.save('quest');
    },
    context: {
      inventoryCount: () => inventory.count,
      glueglue: () => progression.glueglue,
      luckMax: G.chestData.luck.max,
    },
  });
  quests.bind(events);

  // ----- Klassen-Meisterschaft: Ergebnis eines Laufs, Belohnungen, Saison-Titel (über den EventBus) -----
  // Saison-Klassentitel gelten nur, solange die Meisterschaft sie meldet (Saisonende nimmt sie wieder weg)
  function syncMasteryTitles() {
    const active = mastery.activeTitles();
    for (const id of Object.keys(G.classes)) {
      const t = mastery.titleId(id);
      if (active.includes(t)) quests.titles[t] = true;
      else {
        delete quests.titles[t];
        if (stats.selectedTitle === t) stats.selectedTitle = null;
      }
    }
  }
  events.on('masteryChanged', () => {
    syncMasteryTitles();
    if (player.classDef) player.refreshBonuses(false); // Boni aus dem Marken-Laden wirken sofort
  });
  events.on('masteryReward', ({ reward }) => {
    G.toast(G.t('mastery.rewardToast', { reward: grantReward(reward) }), 'success', 3500);
    saveManager.save('mastery');
  });
  events.on('runEnded', (r) => {
    if (r.graded) {
      const grade = G.masteryData.grades.find((g) => g.id === r.grade);
      const text = G.t('mastery.runResult', { grade: r.grade, points: Math.round(r.points), xp: r.xp });
      G.toast(text, 'success', 6000);
      // Bei einer Niederlage räumt die Niederlage-Anzeige die Banner ab – dort reicht der Hinweis oben
      if (r.reason !== 'defeat') waveHud.showBanner(G.t('mastery.runBanner', { grade: r.grade }), text, grade.color);
      if (r.levelUps > 0) {
        G.toast(G.t('mastery.levelUp', { name: G.classes[r.classId].name, level: mastery.cls(r.classId).level }), 'success', 5000);
      }
      if (r.milestone) {
        G.toast(G.t('mastery.milestoneDone', { count: r.milestone.marks }), 'success', 5000);
        if (r.milestone.title) G.toast(G.t('mastery.titleEarned', { title: G.masteryTitleText(r.classId) }), 'success', 6000);
      }
    } else if (r.reason === 'manual') {
      G.toast(G.t('mastery.runNotGraded', { min: G.masteryData.minWaves }), 'info', 4000);
    }
    saveManager.save('mastery');
  });

  const journalMenu = new G.JournalMenu({
    quests,
    stats,
    leaderboard,
    progression,
    playStats,
    player,
    loop,
    input,
    canOpen: canOpenMenu,
    onChanged: () => {
      updateRun();
      saveManager.save('profile');
    },
  });

  // ----- Welten & Begleiter -----
  // Weltwechsel: Arena aufräumen, Fortschritt der Zielwelt laden, Welle neu starten
  function switchWorld(id) {
    if (!worlds.switchTo(id)) return false;
    events.emit('worldSwitched', { world: id }); // Meisterschaft: Weltwechsel beendet den Lauf
    enemySystem.clear();
    pickups.clear(); // Legendär/MIMO vom Boden ins Inventar
    combat.clearTransient();
    abilities.clear();
    talentFx.clear();
    summons.clear();
    waveHud.clearBanners();
    applyWorldTheme();
    player.setPosition(world.width / 2, world.height / 2);
    player.revive();
    camera.snapToTarget();
    companions.snapToPlayer();
    const w = worlds.current();
    waveHud.showBanner(`${w.icon} ${w.name}`, G.t('banner.worldSwitchSub', { wave: waves.wave, boss: G.enemies[w.boss].name }), '#ffffff');
    updateRun();
    saveManager.save('world');
    return true;
  }

  const worldMenu = new G.WorldMenu({ worlds, waves, loop, input, canOpen: canOpenMenu, onSwitch: switchWorld });
  const companionMenu = new G.CompanionMenu({
    companions,
    progression,
    loop,
    input,
    canOpen: canOpenMenu,
    onChanged: () => saveManager.save('companion'),
  });
  // ----- Crafting & Prestige -----
  const craftingMenu = new G.CraftingMenu({
    crafting,
    inventory,
    player,
    progression,
    loop,
    input,
    canOpen: canOpenMenu,
    onChanged: () => saveManager.save('crafting'),
  });

  // Prestige: Stufe zurück auf 1, ausgewählte Dinge bleiben (siehe js/data/prestige.js keeps/resets)
  function performPrestige() {
    if (!prestige.canPrestige(progression.level)) return false;
    const points = prestige.pointsFor(progression.level, stats.highestWave);
    const newTitles = prestige.advance(points);
    // Arena aufräumen (Legendär/MIMO vom Boden kommen ins Inventar, seltene Materialien in den Beutel)
    enemySystem.clear();
    pickups.clear();
    combat.clearTransient();
    abilities.clear();
    talentFx.clear();
    summons.clear();
    levelUpFx.clear();
    waveHud.clearBanners();
    // Zurücksetzen
    progression.level = 1;
    progression.xp = 0;
    progression.trophies = 0; // Boss-Siege (bossKills) bleiben für Begleiter/Rezepte gespeichert
    progression.glueglue = prestige.startGold();
    upgrades.reset();
    skillTree.resetForPrestige(); // Ränge folgen der Stufe, Bestandsschutz verfällt
    talents.resetForPrestige();   // Verteilung zurück; Bonuspunkte aus Endbossen bleiben (bossKills)
    inventory.removeUnprotectedForPrestige(); // Legendär und MIMO bleiben IMMER
    crafting.resetForPrestige();
    worlds.reset();
    waves.reset();
    // Belohnungen
    for (const t of newTitles) quests.titles[t] = true;
    events.emit('prestige', { level: prestige.level });
    // Neustart im Verzauberten Wald
    applyWorldTheme();
    player.setPosition(world.width / 2, world.height / 2);
    player.refreshBonuses(true);
    player.revive();
    camera.snapToTarget();
    companions.snapToPlayer();
    leaderboard.startRun(player.classId, undefined, prestige.level);
    updateRun();
    levelUpFx.trigger(player.x, player.y);
    waveHud.showBanner(G.t('banner.prestige', { level: prestige.level }), G.t('banner.prestigeSub', { points }), '#ffd23f');
    for (const t of newTitles) {
      waveHud.showBanner(G.t('banner.prestigeTitle'), G.t('banner.prestigeTitleSub', { title: G.titleName(t) }), '#ffd23f');
    }
    saveManager.save('prestige');
    return true;
  }

  const prestigeMenu = new G.PrestigeMenu({
    prestige,
    progression,
    highestWave: () => stats.highestWave,
    loop,
    input,
    canOpen: canOpenMenu,
    onPrestige: performPrestige,
    onChanged: () => {
      player.refreshBonuses(false);
      saveManager.save('prestige');
    },
  });
  // ----- Patchnotes -----
  const patchNotes = new G.PatchNotesSystem({ data: G.patchNotes, currentVersion: G.VERSION });
  const patchNotesMenu = new G.PatchNotesMenu({
    patchNotes,
    loop,
    input,
    canOpen: canOpenMenu,
    onSeen: () => saveManager.save('patchnotes'),
  });
  // Nach einem Update einmal automatisch zeigen (erst wenn eine Klasse gewählt ist)
  function showPatchNotesIfNew() {
    if (player.classId && patchNotes.shouldShow() && !patchNotesMenu.isOpen) patchNotesMenu.open(true);
  }
  menus.push(skillMenu, inventoryMenu, shopMenu, journalMenu, worldMenu, companionMenu, craftingMenu, prestigeMenu, patchNotesMenu);

  progression.onLevelUp = (level, gained) => {
    events.emit('levelUp', { level, gained });
    updateRun();
    player.refreshBonuses(true); // Stufenaufstieg: bessere Grundwerte und volle Heilung
    levelUpFx.trigger(player.x, player.y);
    audio.play('levelUp');
    particles.burst('star', player.x, player.y, 24);
    const d = G.progressionData.perLevel;
    const newTalentPoints = talents.pointsFromLevel(level) - talents.pointsFromLevel(level - gained);
    waveHud.showBanner(
      G.t('banner.levelUp', { level }),
      G.t('banner.levelUpSub', { hp: Math.round(d.hpBonus * 100), damage: Math.round(d.damageBonus * 100) }) +
        (newTalentPoints > 0 ? G.t('banner.levelUpTalents', { count: newTalentPoints }) : ''),
      '#ffd23f'
    );
    // Ränge steigen automatisch: neue Fähigkeiten und Rangaufstiege melden (bei mehreren Stufen auf einmal alle)
    for (let l = level - gained + 1; l <= level; l++) {
      for (const { def, rank } of skillTree.rankUpsAt(l)) {
        if (rank === 1) waveHud.showBanner(G.t('banner.newAbility'), G.t('banner.newAbilitySub', { icon: def.icon, name: def.name }), def.color);
        else {
          waveHud.showBanner(
            G.t('banner.rankUp', { icon: def.icon, name: def.name, rank }),
            def.milestones[rank] ? def.milestones[rank].text : G.t('banner.rankUpDefault'),
            def.color
          );
        }
      }
    }
    skillTree.sync(); // neue Fähigkeiten auf freie Plätze legen
    saveManager.save('skills');
    if (upgrades.onLevelUp(level)) upgradeChoice.openIfPending();
  };

  // Reihenfolge wichtig: Fortschritt, Verbesserungen und Fähigkeiten vor dem Spieler laden
  // (max. Leben und Normalangriff hängen davon ab)
  saveManager.register('meta', playStats);
  saveManager.register('progression', progression);
  saveManager.register('prestige', prestige); // vor dem Spieler: Prestige-Boni beeinflussen max. Leben
  saveManager.register('mastery', mastery);   // vor dem Spieler (Boni); übersteht Prestige und „Zurücksetzen“
  saveManager.register('upgrades', upgrades);
  saveManager.register('skills', skillTree);
  saveManager.register('talents', talents); // vor dem Spieler: Talente beeinflussen max. Leben/Mana
  saveManager.register('inventory', inventory);
  saveManager.register('shop', shop);
  saveManager.register('player', player);
  saveManager.register('worlds', worlds); // vor "waves": Fortschritt pro Welt, Welle der aktuellen Welt kommt aus "waves"
  saveManager.register('waves', waves);
  saveManager.register('stats', stats);
  saveManager.register('quests', quests);
  saveManager.register('leaderboard', leaderboard); // übersteht "Zurücksetzen" (reset() behält Einträge)
  saveManager.register('companions', companions);
  saveManager.register('crafting', crafting);
  saveManager.register('settings', settings); // übersteht "Zurücksetzen" (reset() behält die Werte)
  saveManager.register('patchnotes', patchNotes); // zuletzt gesehene Version, übersteht "Zurücksetzen"

  // ----- Klassenauswahl -----
  const classSelect = new G.ClassSelect({
    onSelect(classId) {
      skillTree.setClass(classId);
      player.setClass(classId);
      inventory.refresh();
      player.refreshBonuses(true);
      leaderboard.startRun(classId);
      updateRun();
      classSelect.close();
      input.clear();
      loop.setPaused(false, 'classSelect');
      saveManager.save('class');
      G.toast(G.t('toast.classChosen', { name: player.classDef.name }), 'success');
      showPatchNotesIfNew();
    },
  });

  // Nach jedem Laden/Import/Zurücksetzen: Welt aufräumen, Welle neu starten, Kamera springen
  saveManager.on('loaded', () => {
    enemySystem.clear();
    pickups.clear(false); // geladener Stand ist maßgeblich (Legendär/MIMO vom Boden wurden mitgespeichert)
    combat.clearTransient();
    particles.clear();
    applySettings();
    abilities.clear();
    talentFx.clear();
    summons.clear();
    levelUpFx.clear();
    waveHud.clearBanners();
    upgradeChoice.close();
    skillMenu.close();
    inventoryMenu.close();
    shopMenu.close();
    journalMenu.close();
    worldMenu.close();
    companionMenu.close();
    craftingMenu.close();
    prestigeMenu.close();
    patchNotesMenu.close(true); // ohne als gesehen zu markieren
    patchNotes.markNewPlayer(); // ganz neuer Spielstand: kein Popup für die aktuelle Version
    inventory.refresh();
    stats.prestige = prestige.level; // Prestige-System ist maßgeblich
    for (const t of prestige.earnedTitles()) quests.titles[t] = true;
    syncMasteryTitles(); // Saison-Klassentitel der Meisterschaft
    applyWorldTheme();
    defeatOverlay.classList.add('hidden');
    loop.setPaused(false, 'defeat');
    // Fähigkeitenbaum gehört zur Klasse (alter Spielstand ohne Baum → leerer Baum für diese Klasse)
    if (player.classId && skillTree.classId !== player.classId) skillTree.setClass(player.classId);
    if (!player.classId) skillTree.reset();
    skillTree.sync();    // Fähigkeiten, die mit der Stufe freigeschaltet sind, auf freie Plätze
    talents.validate();  // Verteilung passt nicht (mehr) zu den Punkten → Seite leeren
    if (player.classDef) {
      player.refreshBonuses(true);
      player.revive(); // angefangene Welle startet neu → volle Lebenspunkte
    }
    camera.snapToTarget();
    if (player.classId) {
      classSelect.close();
      loop.setPaused(false, 'classSelect');
      // Spielstand von vor der Rangliste: laufenden Durchlauf jetzt beginnen
      if (!leaderboard.current()) leaderboard.startRun(player.classId);
      stats.highestLevel = Math.max(stats.highestLevel, progression.level);
      stats.highestWave = Math.max(stats.highestWave, waves.wave);
      updateRun();
      upgradeChoice.openIfPending();
    } else {
      classSelect.open();
      loop.setPaused(true, 'classSelect');
    }
    quests.checkReset();
    quests.checkChallenges(); // bereits erfüllte Herausforderungen (z. B. nach Migration) gutschreiben
    // Begleiter, die durch bereits besiegte Bosse/Erfolge zustehen; neu erreichte Welten melden
    companions.checkUnlocks(companionUnlockContext());
    companions.snapToPlayer();
    worlds.checkUnlocks();
    crafting.checkDiscoveries({ bossKills: progression.bossKills, worldId: worlds.currentId });
    showPatchNotesIfNew();
  });
  saveManager.on('saved', ({ reason }) => {
    if (reason === 'autosave') G.toast(G.t('toast.autosaved'), 'info', 1500);
  });
  saveManager.on('error', ({ message }) => G.toast(message, 'error', 6000));

  const loadResult = saveManager.load();
  if (loadResult.status === 'loaded') G.toast(G.t('toast.loaded'), 'success');
  else if (loadResult.status === 'migrated') G.toast(G.t('toast.migrated', { version: loadResult.fromVersion }), 'success');
  else if (loadResult.status === 'new') {
    G.toast(G.t('toast.newGame'), 'info');
    saveManager.save('new');
  }

  const saveMenu = new G.SaveMenu({
    saveManager,
    loop,
    input,
    playStats,
    settings,
    canOpenSettings: () => !upgradeChoice.isOpen && !menus.some((m) => m.isOpen) && !loop.pauseReasons.has('classSelect'),
    onSettingsChanged: () => saveManager.save('settings'),
    mastery,
    onEndRun: () => events.emit('runEndRequested'),
  });

  // Touch-Steuerung (aktiv ab der ersten Berührung)
  const touchControls = new G.TouchControls({
    canvas,
    input,
    loop,
    skillTree,
    abilityData: G.abilityData,
    abilities,
    onCast: (slot) => abilities.queueCast(slot),
  });

  // Menü-Klänge und Klick-Feedback für alle Buttons (nur bei Ereignissen, nicht im Game Loop)
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('button, .chip, label.button')) audio.play('menuClick');
  }, true);
  const overlayObserver = new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target;
      if (el.classList.contains('overlay') && !el.classList.contains('hidden') && r.oldValue && r.oldValue.includes('hidden')) {
        audio.play('menuOpen');
        break;
      }
    }
  });
  for (const el of document.querySelectorAll('.overlay')) overlayObserver.observe(el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  applySettings();
  saveManager.startAutosave();
  loop.start();

  // Für Tests in der Browser-Konsole
  G.game = { loop, saveManager, player, camera, world, playStats, combat, input, enemySystem, waves, progression, pickups, abilities, skillTree, upgrades, upgradeChoice, skillMenu, levelUpFx, inventory, itemGen, inventoryMenu, shop, shopMenu, events, stats, quests, leaderboard, journalMenu, worlds, weather, companions, worldMenu, companionMenu, switchWorld, crafting, prestige, craftingMenu, prestigeMenu, performPrestige, settings, audio, particles, saveMenu, touchControls, waveHud, patchNotes, patchNotesMenu, summons, talents, talentFx, mastery };
})();
