(function () {
  'use strict';

  const STORAGE_KEY = 'prism_pulse_save_v1';
  const levels = window.PRISM_LEVELS;
  const shapes = window.PRISM_SHAPES;
  const palettes = window.PRISM_PALETTES;

  // Load saved progress
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      best: {},
      coins: {},
      shapeId: shapes[0].id,
      paletteId: palettes[0].id,
      muted: false,
      selectedLevel: 0
    };
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  const save = loadSave();

  // DOM references
  const canvas = document.getElementById('game-canvas');
  const menuOverlay = document.getElementById('menu-overlay');
  const customizeOverlay = document.getElementById('customize-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const victoryOverlay = document.getElementById('victory-overlay');
  const hud = document.getElementById('hud');
  const hudAttempt = document.getElementById('hud-attempt');
  const hudPracticeBadge = document.getElementById('hud-practice-badge');
  const hudPracticeControls = document.getElementById('hud-practice-controls');
  const hudFill = document.getElementById('hud-progress-fill');
  const hudGlow = document.getElementById('hud-progress-glow');
  const hudPercent = document.getElementById('hud-percent');
  const levelCardsEl = document.getElementById('level-cards');
  const totalCoinsEl = document.getElementById('total-coins');
  const previewCanvas = document.getElementById('preview-canvas');
  const previewCtx = previewCanvas.getContext('2d');

  // Engine & Audio
  const sound = new window.SoundEngine();
  sound.setMuted(!!save.muted);

  const engine = new window.GameEngine(canvas, sound, {
    onAttempt(num) {
      hudAttempt.textContent = `LẦN ${num}`;
    },
    onProgress(pct) {
      const p = Math.floor(pct);
      hudFill.style.width = `${pct.toFixed(1)}%`;
      hudGlow.style.left = `${pct.toFixed(1)}%`;
      hudPercent.textContent = `${p}%`;
    },
    onDeath(pct) {
      const lvl = levels[save.selectedLevel];
      if (!engine.practiceMode && lvl) {
        const prev = save.best[lvl.id] || 0;
        if (Math.floor(pct) > prev) {
          save.best[lvl.id] = Math.floor(pct);
          persistSave();
        }
      }
    },
    onVictory(info) {
      const lvl = levels[save.selectedLevel];
      if (lvl) {
        if (!info.practice) {
          save.best[lvl.id] = 100;
        }
        const existing = new Set(save.coins[lvl.id] || []);
        info.coins.forEach(c => existing.add(c));
        save.coins[lvl.id] = Array.from(existing);
        persistSave();
      }
      showVictory(info);
    }
  });

  engine.setCustomization(save.shapeId, save.paletteId);
  engine.previewLevel(levels[save.selectedLevel] || levels[0]);

  // Mute button visual sync
  function syncMuteUI() {
    document.getElementById('btn-mute-menu').classList.toggle('muted', !!save.muted);
    document.getElementById('btn-mute-hud').classList.toggle('muted', !!save.muted);
  }
  syncMuteUI();

  function toggleMute() {
    sound.init();
    save.muted = !save.muted;
    sound.setMuted(save.muted);
    syncMuteUI();
    persistSave();
  }

  // Render level cards in main menu
  function renderLevelCards() {
    levelCardsEl.innerHTML = '';
    let total = 0;
    levels.forEach((lvl, idx) => {
      const best = save.best[lvl.id] || 0;
      const gotCoins = save.coins[lvl.id] || [];
      total += gotCoins.length;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card' + (idx === save.selectedLevel ? ' selected' : '');
      card.style.setProperty('--card-accent', lvl.diffColor);
      card.style.setProperty('--card-accent-2', lvl.accent2);
      card.innerHTML = `
        <div class="lc-top">
          <span class="lc-diff">${lvl.difficulty}</span>
          <span class="lc-bpm">${lvl.bpm} BPM</span>
        </div>
        <div class="lc-name">${lvl.name}</div>
        <div class="lc-progress-row">
          <div class="lc-bar"><div class="lc-bar-fill" style="width:${best}%"></div></div>
          <span class="lc-pct">${best}%</span>
        </div>
        <div class="lc-coins">
          ${[0, 1, 2].map(c => `<span class="lc-coin ${gotCoins.includes(c) ? 'collected' : ''}"></span>`).join('')}
        </div>
      `;
      card.addEventListener('click', () => {
        sound.init();
        sound.playJump();
        save.selectedLevel = idx;
        persistSave();
        renderLevelCards();
        engine.previewLevel(lvl);
      });
      levelCardsEl.appendChild(card);
    });
    totalCoinsEl.textContent = String(total);
  }

  // Customize modal rendering
  let previewAngle = 0;
  function renderCustomizeOptions() {
    const shapeGrid = document.getElementById('shape-grid');
    const colorGrid = document.getElementById('color-grid');
    shapeGrid.innerHTML = '';
    colorGrid.innerHTML = '';

    const activePal = palettes.find(p => p.id === save.paletteId) || palettes[0];

    shapes.forEach(sh => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shape-item' + (sh.id === save.shapeId ? ' selected' : '');
      btn.title = sh.name;
      const mini = document.createElement('canvas');
      mini.width = 48;
      mini.height = 48;
      const mctx = mini.getContext('2d');
      mctx.translate(24, 24);
      window.PRISM_DRAW_CUBE(mctx, 32, sh.id, activePal);
      btn.appendChild(mini);
      btn.addEventListener('click', () => {
        sound.init();
        sound.playOrb();
        save.shapeId = sh.id;
        engine.setCustomization(save.shapeId, save.paletteId);
        persistSave();
        renderCustomizeOptions();
      });
      shapeGrid.appendChild(btn);
    });

    palettes.forEach(pal => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch' + (pal.id === save.paletteId ? ' selected' : '');
      btn.style.background = `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})`;
      btn.addEventListener('click', () => {
        sound.init();
        sound.playOrb();
        save.paletteId = pal.id;
        engine.setCustomization(save.shapeId, save.paletteId);
        persistSave();
        renderCustomizeOptions();
      });
      colorGrid.appendChild(btn);
    });
  }

  function renderPreviewCube(dt) {
    if (!customizeOverlay.classList.contains('active')) return;
    previewAngle += dt * 1.1;
    const activePal = palettes.find(p => p.id === save.paletteId) || palettes[0];
    previewCtx.clearRect(0, 0, 160, 160);
    previewCtx.save();
    previewCtx.translate(80, 80);
    previewCtx.rotate(previewAngle);
    previewCtx.shadowColor = activePal.glow;
    previewCtx.shadowBlur = 24;
    window.PRISM_DRAW_CUBE(previewCtx, 74, save.shapeId, activePal);
    previewCtx.restore();
  }

  // Screen transitions
  function showMenu() {
    engine.pause();
    sound.stopMusic();
    renderLevelCards();
    menuOverlay.classList.add('active');
    pauseOverlay.classList.remove('active');
    victoryOverlay.classList.remove('active');
    customizeOverlay.classList.remove('active');
    hud.classList.add('hidden');
    engine.previewLevel(levels[save.selectedLevel] || levels[0]);
  }

  function startLevel(practice) {
    sound.init();
    const lvl = levels[save.selectedLevel] || levels[0];
    menuOverlay.classList.remove('active');
    pauseOverlay.classList.remove('active');
    victoryOverlay.classList.remove('active');
    customizeOverlay.classList.remove('active');
    hud.classList.remove('hidden');
    hudAttempt.textContent = 'LẦN 1';
    hudFill.style.width = '0%';
    hudGlow.style.left = '0%';
    hudPercent.textContent = '0%';
    hudPracticeBadge.classList.toggle('hidden', !practice);
    hudPracticeControls.classList.toggle('hidden', !practice);
    engine.loadLevel(lvl, practice);
  }

  function togglePause() {
    if (engine.mode === 'playing') {
      engine.pause();
      const lvl = levels[save.selectedLevel];
      document.getElementById('pause-level-name').textContent = lvl ? lvl.name : '';
      document.getElementById('pause-percent').textContent = `${Math.floor(engine.getProgress())}%`;
      document.getElementById('btn-toggle-practice').textContent =
        engine.practiceMode ? 'Tắt Luyện tập' : 'Bật Luyện tập';
      pauseOverlay.classList.add('active');
    } else if (engine.mode === 'paused') {
      pauseOverlay.classList.remove('active');
      engine.resume();
    }
  }

  function showVictory(info) {
    const lvl = levels[save.selectedLevel];
    document.getElementById('victory-level-name').textContent = lvl ? lvl.name : '';
    document.getElementById('vic-attempts').textContent = String(info.attempts);
    document.getElementById('vic-mode').textContent = info.practice ? 'LUYỆN TẬP' : 'THƯỜNG';

    const coinsWrap = document.getElementById('victory-coins');
    coinsWrap.innerHTML = [0, 1, 2].map(c => {
      const got = info.coins.includes(c);
      return `<div class="v-coin ${got ? 'collected' : ''}" style="animation-delay:${c * 0.14}s"></div>`;
    }).join('');

    const nextBtn = document.getElementById('btn-next-level');
    nextBtn.style.display = save.selectedLevel < levels.length - 1 ? 'inline-flex' : 'none';
    hud.classList.add('hidden');
    victoryOverlay.classList.add('active');
  }

  // Button listeners
  document.getElementById('btn-play').addEventListener('click', () => startLevel(false));
  document.getElementById('btn-practice-start').addEventListener('click', () => startLevel(true));
  document.getElementById('btn-mute-menu').addEventListener('click', toggleMute);
  document.getElementById('btn-mute-hud').addEventListener('click', toggleMute);
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-restart').addEventListener('click', () => {
    pauseOverlay.classList.remove('active');
    engine.restartFull();
  });
  document.getElementById('btn-toggle-practice').addEventListener('click', () => {
    const next = !engine.practiceMode;
    engine.togglePractice(next);
    hudPracticeBadge.classList.toggle('hidden', !next);
    hudPracticeControls.classList.toggle('hidden', !next);
    pauseOverlay.classList.remove('active');
    engine.resume();
  });
  document.getElementById('btn-to-menu').addEventListener('click', showMenu);
  document.getElementById('btn-vic-menu').addEventListener('click', showMenu);
  document.getElementById('btn-replay').addEventListener('click', () => startLevel(engine.practiceMode));
  document.getElementById('btn-next-level').addEventListener('click', () => {
    if (save.selectedLevel < levels.length - 1) {
      save.selectedLevel += 1;
      persistSave();
      startLevel(false);
    }
  });

  document.getElementById('btn-customize').addEventListener('click', () => {
    sound.init();
    renderCustomizeOptions();
    customizeOverlay.classList.add('active');
  });
  document.getElementById('btn-close-customize').addEventListener('click', () => {
    customizeOverlay.classList.remove('active');
  });

  document.getElementById('btn-cp-add').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    engine.addCheckpoint();
  });
  document.getElementById('btn-cp-del').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    engine.removeCheckpoint();
  });

  // Gameplay Keyboard Inputs
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
      if (engine.mode === 'playing' || engine.mode === 'dead') {
        e.preventDefault();
        if (!e.repeat) {
          sound.init();
          engine.pressInput();
        }
      }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (customizeOverlay.classList.contains('active')) {
        customizeOverlay.classList.remove('active');
      } else if (engine.mode === 'playing' || engine.mode === 'paused') {
        togglePause();
      }
    } else if (e.code === 'KeyR' && (engine.mode === 'playing' || engine.mode === 'dead')) {
      engine.attempt += 1;
      engine.resetRun(false);
    } else if (e.code === 'KeyZ' && engine.mode === 'playing' && engine.practiceMode) {
      engine.addCheckpoint();
    } else if (e.code === 'KeyX' && engine.mode === 'playing' && engine.practiceMode) {
      engine.removeCheckpoint();
    } else if (e.code === 'KeyM') {
      toggleMute();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
      engine.releaseInput();
    }
  });

  // Pointer / Touch controls directly on canvas
  canvas.addEventListener('pointerdown', (e) => {
    if (engine.mode === 'playing' || engine.mode === 'dead') {
      e.preventDefault();
      sound.init();
      engine.pressInput();
    }
  });
  window.addEventListener('pointerup', () => engine.releaseInput());
  window.addEventListener('pointercancel', () => engine.releaseInput());

  // Responsive resize
  window.addEventListener('resize', () => engine.resize());

  // Initial render
  renderLevelCards();

  // Main animation loop
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    engine.update(dt);
    engine.render();
    renderPreviewCube(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
