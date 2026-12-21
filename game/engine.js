(function () {
  'use strict';

  const P = window.PRISM_PHYSICS;
  const THEMES = window.PRISM_THEMES;
  const SHAPES = window.PRISM_SHAPES;
  const PALETTES = window.PRISM_PALETTES;

  // Color helpers for smooth theme transitions
  function parseColor(str) {
    if (!str) return [0, 0, 0];
    if (str.startsWith('rgb')) {
      const m = str.match(/\d+/g);
      return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [0, 0, 0];
    }
    const clean = str.replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(colA, colB, t) {
    const a = parseColor(colA);
    const b = parseColor(colB);
    const r = Math.round(lerp(a[0], b[0], t));
    const g = Math.round(lerp(a[1], b[1], t));
    const bl = Math.round(lerp(a[2], b[2], t));
    return `rgb(${r},${g},${bl})`;
  }

  function drawCubeIcon(ctx, size, shapeId, palette) {
    const half = size / 2;
    const rad = size * 0.14;

    // Outer rounded square body
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-half, -half, size, size, rad);
    const grad = ctx.createLinearGradient(-half, -half, half, half);
    grad.addColorStop(0, palette.primary);
    grad.addColorStop(1, palette.secondary);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner dark inset
    const pad = size * 0.13;
    ctx.beginPath();
    ctx.roundRect(-half + pad, -half + pad, size - pad * 2, size - pad * 2, rad * 0.65);
    ctx.fillStyle = 'rgba(6, 10, 26, 0.72)';
    ctx.fill();

    // Shape-specific luminous inner motif
    ctx.fillStyle = palette.primary;
    ctx.strokeStyle = palette.glow;
    ctx.lineWidth = Math.max(1.5, size * 0.055);
    ctx.lineJoin = 'round';

    if (shapeId === 'core') {
      const r = size * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (shapeId === 'nova') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rr = i % 2 === 0 ? size * 0.28 : size * 0.12;
        const px = Math.cos(ang) * rr;
        const py = Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.075, 0, Math.PI * 2);
      ctx.fill();
    } else if (shapeId === 'cyber') {
      // Glowing cyber eyes + chevron mouth
      ctx.fillStyle = palette.glow;
      ctx.fillRect(-size * 0.24, -size * 0.16, size * 0.18, size * 0.14);
      ctx.fillRect(size * 0.06, -size * 0.16, size * 0.18, size * 0.14);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-size * 0.18, -size * 0.13, size * 0.07, size * 0.07);
      ctx.fillRect(size * 0.12, -size * 0.13, size * 0.07, size * 0.07);
      ctx.beginPath();
      ctx.moveTo(-size * 0.22, size * 0.14);
      ctx.lineTo(0, size * 0.24);
      ctx.lineTo(size * 0.22, size * 0.14);
      ctx.stroke();
    } else if (shapeId === 'hex') {
      const r = size * 0.24;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.09, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Twin Blade
      ctx.beginPath();
      ctx.moveTo(-size * 0.24, -size * 0.24);
      ctx.lineTo(size * 0.24, 0);
      ctx.lineTo(-size * 0.24, size * 0.24);
      ctx.lineTo(-size * 0.06, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(size * 0.04, 0, size * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp outer neon border & top specular sheen
    ctx.beginPath();
    ctx.roundRect(-half, -half, size, size, rad);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.5, size * 0.042);
    ctx.stroke();

    ctx.restore();
  }

  class GameEngine {
    constructor(canvas, sound, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.sound = sound;
      this.cb = callbacks || {};

      this.width = 1280;
      this.height = 720;
      this.dpr = 1;
      this.scale = 1; // px per tile
      this.floorScreenY = 540;
      this.playerScreenX = 280;

      // Customization
      this.shapeId = SHAPES[0].id;
      this.palette = PALETTES[0];

      // State
      this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'dead' | 'victory'
      this.level = null;
      this.practiceMode = false;
      this.attempt = 1;

      // Player physics state (in tile units, y=0 is floor, +y is UP)
      this.player = {
        x: 0,
        y: 0,
        vx: P.SPEED_NORMAL,
        vy: 0,
        rot: 0,
        gravity: 1, // 1 = normal (down), -1 = flipped (up)
        vehicle: 'cube', // 'cube' | 'ship'
        onGround: true,
        coyote: 0,
        scaleX: 1,
        scaleY: 1,
        dead: false,
        aliveTime: 0
      };

      // Input state
      this.holding = false;
      this.jumpBuffer = 0;
      this.orbBuffer = 0;
      this.justPressed = false;

      // Dynamic collections
      this.usedOrbs = new Set();
      this.usedPortals = new Set();
      this.collectedCoins = new Set();
      this.checkpoints = [];
      this.trail = [];
      this.particles = [];
      this.rings = [];
      this.floatingTexts = [];
      this.menuFlyX = 0;

      // Visual juice
      this.cameraX = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.flashAlpha = 0;
      this.flashColor = '#fff';
      this.hitstop = 0;
      this.deathTimer = 0;
      this.ceilingAlpha = 0;
      this.time = 0;
      this.beatPhase = 0;
      this.currentTheme = Object.assign({}, THEMES.aurora);

      // Fixed-step accumulator
      this.accumulator = 0;
      this.fixedDt = 1 / 240;

      // Pre-generated background scenery
      this.stars = [];
      this.motes = [];
      this.peaks = [];
      this.buildings = [];
      this._generateBackdrop();

      this.resize();
    }

    _generateBackdrop() {
      this.stars = [];
      for (let i = 0; i < 110; i++) {
        this.stars.push({
          x: Math.random(),
          y: Math.random() * 0.78,
          r: 0.7 + Math.random() * 1.9,
          depth: 0.04 + Math.random() * 0.14,
          twinkle: Math.random() * Math.PI * 2,
          speed: 1.5 + Math.random() * 2.5
        });
      }
      this.motes = [];
      for (let i = 0; i < 42; i++) {
        this.motes.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.5 + Math.random() * 3.2,
          vx: -0.02 - Math.random() * 0.035,
          vy: -0.015 - Math.random() * 0.025,
          alpha: 0.2 + Math.random() * 0.45
        });
      }
      this.peaks = [];
      for (let i = 0; i < 18; i++) {
        this.peaks.push({
          x: i / 18,
          w: 0.09 + Math.random() * 0.08,
          h: 0.11 + Math.random() * 0.19
        });
      }
      this.buildings = [];
      for (let i = 0; i < 28; i++) {
        this.buildings.push({
          x: i / 28,
          w: 0.028 + Math.random() * 0.025,
          h: 0.08 + Math.random() * 0.26,
          windows: Math.random() > 0.35
        });
      }
    }

    setCustomization(shapeId, paletteId) {
      this.shapeId = shapeId;
      this.palette = PALETTES.find(p => p.id === paletteId) || PALETTES[0];
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(320, rect.width);
      this.height = Math.max(320, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;

      // Scale so ~13.6 vertical tiles comfortably fit on any aspect ratio
      const vScale = this.height / 13.6;
      const hScale = this.width / 16.5;
      this.scale = Math.max(34, Math.min(vScale, hScale, 68));
      this.floorScreenY = this.height * 0.8;
      this.playerScreenX = Math.min(this.width * 0.27, 340);
    }

    loadLevel(level, practice = false) {
      this.level = level;
      this.practiceMode = !!practice;
      this.attempt = 1;
      this.checkpoints = [];
      this.collectedCoins.clear();
      this.resetRun(true);
      this.mode = 'playing';
      this.sound.startTrack(level.trackIndex);
    }

    previewLevel(level) {
      this.level = level;
      this.mode = 'menu';
      this.menuFlyX = 0;
    }

    resetRun(fullReset = false) {
      const cp = (!fullReset && this.practiceMode && this.checkpoints.length > 0)
        ? this.checkpoints[this.checkpoints.length - 1]
        : null;

      this.player.x = cp ? cp.x : 0;
      this.player.y = cp ? cp.y : 0;
      this.player.vx = cp ? cp.vx : P.SPEED_NORMAL;
      this.player.vy = cp ? cp.vy : 0;
      this.player.rot = cp ? cp.rot : 0;
      this.player.gravity = cp ? cp.gravity : 1;
      this.player.vehicle = cp ? cp.vehicle : 'cube';
      this.player.onGround = cp ? cp.onGround : true;
      this.player.coyote = 0;
      this.player.scaleX = 1;
      this.player.scaleY = 1;
      this.player.dead = false;
      this.player.aliveTime = 0;

      if (fullReset) {
        this.collectedCoins.clear();
      }
      this.usedOrbs.clear();
      this.usedPortals.clear();
      // Mark portals behind checkpoint as already used so we don't double-trigger
      if (cp && this.level) {
        this.level.objects.forEach((obj, idx) => {
          if (obj.type === 'portal' && obj.x < cp.x + 0.5) {
            this.usedPortals.add(idx);
          }
        });
      }

      this.trail = [];
      this.particles = [];
      this.rings = [];
      this.jumpBuffer = 0;
      this.orbBuffer = 0;
      this.justPressed = false;
      this.deathTimer = 0;
      this.hitstop = 0;
      this.cameraX = this.player.x;
      this.mode = 'playing';

      if (this.level) {
        this.sound.startTrack(this.level.trackIndex);
      }
      if (this.cb.onAttempt) this.cb.onAttempt(this.attempt);
    }

    restartFull() {
      this.attempt += 1;
      this.checkpoints = [];
      this.resetRun(true);
    }

    addCheckpoint() {
      if (!this.practiceMode || this.mode !== 'playing' || this.player.dead) return;
      this.checkpoints.push({
        x: this.player.x,
        y: this.player.y,
        vx: this.player.vx,
        vy: this.player.vy,
        rot: this.player.rot,
        gravity: this.player.gravity,
        vehicle: this.player.vehicle,
        onGround: this.player.onGround
      });
      this.sound.playCheckpoint();
      this._spawnRing(this.player.x, this.player.y + 0.5, '#4ade80', 1.8, 0.35);
      this._spawnParticles(this.player.x, this.player.y + 0.5, '#4ade80', 10, 6);
    }

    removeCheckpoint() {
      if (!this.practiceMode || this.checkpoints.length === 0) return;
      this.checkpoints.pop();
      this.sound.playJump();
    }

    pressInput() {
      this.holding = true;
      this.justPressed = true;
      this.jumpBuffer = 0.18;
      this.orbBuffer = 0.2;

      // Instant skip death timer
      if (this.mode === 'dead' && this.deathTimer > 0.18) {
        this.attempt += 1;
        this.resetRun(false);
      }
    }

    releaseInput() {
      this.holding = false;
    }

    pause() {
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.sound.stopMusic();
      }
    }

    resume() {
      if (this.mode === 'paused') {
        this.mode = 'playing';
        if (this.level) this.sound.startTrack(this.level.trackIndex);
      }
    }

    togglePractice(enabled) {
      this.practiceMode = enabled;
      if (!enabled) this.checkpoints = [];
    }

    getProgress() {
      if (!this.level) return 0;
      return Math.max(0, Math.min(100, (this.player.x / this.level.length) * 100));
    }

    _getActiveTheme(worldX) {
      if (!this.level || !this.level.themeSections) return THEMES.aurora;
      let active = THEMES[this.level.themeSections[0].theme] || THEMES.aurora;
      for (let i = 0; i < this.level.themeSections.length; i++) {
        if (worldX >= this.level.themeSections[i].x) {
          active = THEMES[this.level.themeSections[i].theme] || active;
        }
      }
      return active;
    }

    _isHighIntensity(worldX) {
      if (!this.level || !this.level.intensityZones) return false;
      for (let i = 0; i < this.level.intensityZones.length; i++) {
        const [a, b] = this.level.intensityZones[i];
        if (worldX >= a && worldX <= b) return true;
      }
      return false;
    }

    update(rawDt) {
      const dt = Math.min(rawDt, 0.05);
      this.time += dt;

      // Ambient motes update
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.x += m.vx * dt * (this.mode === 'playing' ? 1.5 : 0.7);
        m.y += m.vy * dt;
        if (m.x < -0.05) m.x = 1.05;
        if (m.y < -0.05) m.y = 1.05;
      }

      if (this.mode === 'menu') {
        this.menuFlyX += 5.4 * dt;
        this.cameraX = this.menuFlyX;
        const target = this._getActiveTheme(this.menuFlyX % (this.level ? this.level.length : 100));
        this._blendTheme(target, dt * 1.4);
        this.beatPhase = (this.time * ((this.level ? this.level.bpm : 124) / 60)) % 1;
        this.sound.beatPulse = Math.pow(1 - this.beatPhase, 3);
        this.ceilingAlpha = lerp(this.ceilingAlpha, 0, dt * 4);
        this._updateFx(dt);
        return;
      }

      if (this.mode === 'paused') return;

      if (this.hitstop > 0) {
        this.hitstop -= dt;
        this._updateFx(dt * 0.25);
        return;
      }

      // Blend theme colors smoothly toward active section
      const targetTheme = this._getActiveTheme(this.player.x);
      this._blendTheme(targetTheme, dt * 3.0);

      // Update ceiling visibility smoothly when in ship or inverted gravity
      const needCeiling = this.player.vehicle === 'ship' || this.player.gravity === -1;
      this.ceilingAlpha = lerp(this.ceilingAlpha, needCeiling ? 1 : 0, dt * 6);

      if (this.mode === 'dead') {
        this.deathTimer += dt;
        this._updateFx(dt);
        if (this.deathTimer >= 0.62) {
          this.attempt += 1;
          this.resetRun(false);
        }
        return;
      }

      if (this.mode === 'victory') {
        this.player.x += 2.5 * dt;
        this.cameraX = lerp(this.cameraX, this.player.x, dt * 3);
        this._updateFx(dt);
        return;
      }

      // Fixed-timestep physics update
      this.accumulator += dt;
      while (this.accumulator >= this.fixedDt) {
        this._stepPhysics(this.fixedDt);
        this.accumulator -= this.fixedDt;
        if (this.mode !== 'playing') break;
      }

      // Sync procedural music directly to level position
      if (this.level && this.mode === 'playing') {
        const currentBeat = (this.player.x / P.SPEED_NORMAL) * (this.level.bpm / 60);
        this.beatPhase = currentBeat % 1;
        this.sound.syncBeat(currentBeat, this._isHighIntensity(this.player.x));
      }

      this._updateFx(dt);

      if (this.cb.onProgress && this.mode === 'playing') {
        this.cb.onProgress(this.getProgress());
      }
    }

    _blendTheme(target, factor) {
      const t = Math.min(1, factor);
      const keys = ['skyTop', 'skyMid', 'skyBot', 'accent', 'accent2', 'accent3', 'groundTop', 'groundBot', 'floorEdge', 'blockFill', 'blockBorder', 'spikeCore', 'spikeEdge'];
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (this.currentTheme[k] && target[k]) {
          this.currentTheme[k] = lerpColor(this.currentTheme[k], target[k], t);
        } else if (target[k]) {
          this.currentTheme[k] = target[k];
        }
      }
      this.currentTheme.gridLine = target.gridLine;
      this.currentTheme.horizonStyle = target.horizonStyle;
    }

    _stepPhysics(dt) {
      const pl = this.player;
      pl.aliveTime += dt;
      if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
      if (this.orbBuffer > 0) this.orbBuffer -= dt;
      if (pl.coyote > 0) pl.coyote -= dt;

      // Recover squash-stretch smoothly
      pl.scaleX = lerp(pl.scaleX, 1, dt * 14);
      pl.scaleY = lerp(pl.scaleY, 1, dt * 14);

      const prevY = pl.y;
      pl.x += pl.vx * dt;

      // Check orb interaction FIRST if buffered or just pressed
      if (this.orbBuffer > 0 || this.justPressed) {
        this._checkOrbs();
      }
      this.justPressed = false;

      if (pl.vehicle === 'cube') {
        // Gravity pull
        pl.vy -= P.G_CUBE * pl.gravity * dt;
        pl.y += pl.vy * dt;

        // Ground / Ceiling clamp
        let landed = false;
        if (pl.gravity === 1) {
          if (pl.y <= 0) {
            pl.y = 0;
            if (pl.vy < -5) {
              pl.scaleX = 1.24;
              pl.scaleY = 0.78;
              this._spawnParticles(pl.x + 0.5, 0.05, this.currentTheme.accent, 4, 4);
            }
            pl.vy = 0;
            landed = true;
          }
          if (pl.y > P.CEILING_Y - 1 && this.ceilingAlpha > 0.3) {
            pl.y = P.CEILING_Y - 1;
            if (pl.vy > 0) pl.vy = 0;
          }
        } else {
          // Inverted gravity: ceiling surface is at y = CEILING_Y, player bottom y = CEILING_Y - 1
          if (pl.y >= P.CEILING_Y - 1) {
            pl.y = P.CEILING_Y - 1;
            if (pl.vy > 5) {
              pl.scaleX = 1.24;
              pl.scaleY = 0.78;
              this._spawnParticles(pl.x + 0.5, P.CEILING_Y - 0.05, this.currentTheme.accent, 4, 4);
            }
            pl.vy = 0;
            landed = true;
          }
          if (pl.y <= 0) {
            pl.y = 0;
            if (pl.vy < 0) pl.vy = 0;
          }
        }

        // Solid block collisions (safe landing vs fatal side crash)
        const blockRes = this._resolveBlocks(prevY);
        if (blockRes === 'dead') {
          this._die();
          return;
        }
        if (blockRes === 'landed') {
          landed = true;
        }

        if (landed) {
          pl.onGround = true;
          pl.coyote = 0.065;
          // Snap cube rotation smoothly to nearest 90 degrees
          const nearest = Math.round(pl.rot / (Math.PI / 2)) * (Math.PI / 2);
          pl.rot = lerp(pl.rot, nearest, Math.min(1, dt * 26));
        } else {
          pl.onGround = false;
          pl.rot += pl.gravity * 6.9 * dt;
        }

        // Cube jump (supports hold-to-jump, input buffer, and coyote time!)
        const wantsJump = this.holding || this.jumpBuffer > 0;
        if (wantsJump && (pl.onGround || pl.coyote > 0)) {
          pl.vy = P.V_JUMP * pl.gravity;
          pl.onGround = false;
          pl.coyote = 0;
          this.jumpBuffer = 0;
          pl.scaleX = 0.78;
          pl.scaleY = 1.26;
          this.sound.playJump();
          this._spawnRing(pl.x + 0.5, pl.gravity === 1 ? pl.y : pl.y + 1, this.currentTheme.accent, 0.9, 0.24);
          this._spawnParticles(pl.x + 0.5, pl.gravity === 1 ? pl.y + 0.05 : pl.y + 0.95, this.palette.primary, 6, 4.5);
        }

        // Slide dust particles
        if (pl.onGround && Math.random() < 0.32) {
          this.particles.push({
            x: pl.x + 0.08,
            y: pl.gravity === 1 ? pl.y + 0.04 : pl.y + 0.96,
            vx: -2.2 - Math.random() * 2.5,
            vy: (0.8 + Math.random() * 2.2) * pl.gravity,
            size: 2.5 + Math.random() * 3.5,
            color: this.palette.glow,
            life: 0.22 + Math.random() * 0.18,
            maxLife: 0.4,
            kind: 'sq'
          });
        }
      } else {
        // SHIP MODE: hold to thrust opposite gravity!
        const accel = this.holding
          ? P.SHIP_THRUST * pl.gravity
          : -P.SHIP_GRAVITY * pl.gravity;
        pl.vy += accel * dt;
        pl.vy = Math.max(-P.SHIP_MAX_VY, Math.min(P.SHIP_MAX_VY, pl.vy));
        pl.y += pl.vy * dt;

        // Soft floor & ceiling slide in Ship mode
        if (pl.y <= 0.05) {
          pl.y = 0.05;
          if (pl.vy < 0) pl.vy = 0;
        }
        if (pl.y >= P.CEILING_Y - 1.05) {
          pl.y = P.CEILING_Y - 1.05;
          if (pl.vy > 0) pl.vy = 0;
        }

        // Ship block collisions (forgiving roof/floor skim allowed!)
        const blockRes = this._resolveBlocks(prevY);
        if (blockRes === 'dead') {
          this._die();
          return;
        }

        // Smooth pitch angle following vertical velocity
        const targetAngle = Math.max(-0.55, Math.min(0.55, -pl.vy * 0.042));
        pl.rot = lerp(pl.rot, targetAngle, dt * 16);

        // Thruster plasma trail
        if (Math.random() < (this.holding ? 0.85 : 0.45)) {
          this.particles.push({
            x: pl.x - 0.12,
            y: pl.y + 0.5 + (Math.random() - 0.5) * 0.24,
            vx: -5 - Math.random() * 3,
            vy: (Math.random() - 0.5) * 1.4,
            size: this.holding ? 4.5 + Math.random() * 4 : 2.5 + Math.random() * 2.5,
            color: this.holding ? this.palette.primary : this.palette.secondary,
            life: 0.2 + Math.random() * 0.18,
            maxLife: 0.38,
            kind: 'circle'
          });
        }
      }

      // Check hazards, pads, portals, coins
      if (this._checkHazardsAndTriggers()) {
        this._die();
        return;
      }

      // Trail ribbon point
      if (this.trail.length === 0 || Math.hypot(pl.x - this.trail[this.trail.length - 1].x, pl.y - this.trail[this.trail.length - 1].y) > 0.12) {
        this.trail.push({ x: pl.x + 0.45, y: pl.y + 0.5 });
        if (this.trail.length > 34) this.trail.shift();
      }

      // Smooth camera lead
      this.cameraX = pl.x;

      // Finish line!
      if (this.level && pl.x >= this.level.length) {
        this._win();
      }
    }

    _resolveBlocks(prevY) {
      const pl = this.player;
      const pL = pl.x + 0.08;
      const pR = pl.x + 0.92;
      const pB = pl.y;
      const pT = pl.y + 1.0;
      const prevB = prevY;
      const prevT = prevY + 1.0;
      let landed = false;

      const objs = this.level.objects;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.type !== 'block') continue;
        if (o.x + o.w < pl.x - 0.5 || o.x > pl.x + 1.5) continue;

        const oL = o.x;
        const oR = o.x + o.w;
        const oB = o.y;
        const oT = o.y + o.h;

        if (pR > oL && pL < oR && pT > oB && pB < oT) {
          const tol = 0.44;
          if (pl.gravity === 1) {
            if (prevB >= oT - tol && pl.vy <= 0.5) {
              pl.y = oT;
              pl.vy = 0;
              landed = true;
            } else if (pl.vehicle === 'ship' && prevT <= oB + tol) {
              pl.y = oB - 1.0;
              pl.vy = 0;
            } else {
              return 'dead';
            }
          } else {
            if (prevT <= oB + tol && pl.vy >= -0.5) {
              pl.y = oB - 1.0;
              pl.vy = 0;
              landed = true;
            } else if (pl.vehicle === 'ship' && prevB >= oT - tol) {
              pl.y = oT;
              pl.vy = 0;
            } else {
              return 'dead';
            }
          }
        }
      }
      return landed ? 'landed' : 'none';
    }

    _checkOrbs() {
      const pl = this.player;
      const cx = pl.x + 0.5;
      const cy = pl.y + 0.5;
      const objs = this.level.objects;

      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.type !== 'orb' || this.usedOrbs.has(i)) continue;
        const dist = Math.hypot(cx - o.x, cy - o.y);
        if (dist < o.r + 0.85) {
          this.usedOrbs.add(i);
          this.orbBuffer = 0;
          this.jumpBuffer = 0;
          if (o.kind === 'yellow') {
            pl.vy = P.V_ORB_HIGH * pl.gravity;
          } else if (o.kind === 'pink') {
            pl.vy = P.V_ORB_MID * pl.gravity;
          } else if (o.kind === 'blue') {
            pl.gravity *= -1;
            pl.vy = 9.5 * pl.gravity;
          }
          pl.onGround = false;
          pl.scaleX = 0.78;
          pl.scaleY = 1.24;
          const col = o.kind === 'pink' ? '#ff5ed2' : (o.kind === 'blue' ? '#38bdf8' : '#fde047');
          this.sound.playOrb();
          this._spawnRing(o.x, o.y, col, 2.0, 0.34);
          this._spawnParticles(o.x, o.y, col, 12, 7);
          break;
        }
      }
    }

    _checkHazardsAndTriggers() {
      const pl = this.player;
      // Forgiving player core hitbox for lethal hazards
      const pL = pl.x + 0.16;
      const pR = pl.x + 0.84;
      const pB = pl.y + 0.14;
      const pT = pl.y + 0.86;
      const cx = pl.x + 0.5;
      const cy = pl.y + 0.5;

      const objs = this.level.objects;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.type === 'deco') continue;
        if (o.x > pl.x + 2.2 || (o.x + (o.w || 1.5)) < pl.x - 1.5) continue;

        if (o.type === 'spike') {
          // Classic Geometry Dash forgiving inner triangle core hitbox!
          const sL = o.x + 0.27;
          const sR = o.x + 0.73;
          const sB = o.dir === -1 ? o.y + 0.36 : o.y + 0.08;
          const sT = o.dir === -1 ? o.y + 0.92 : o.y + 0.64;
          if (pR > sL && pL < sR && pT > sB && pB < sT) {
            return true;
          }
        } else if (o.type === 'saw') {
          const dist = Math.hypot(cx - o.x, cy - o.y);
          if (dist < o.r * 0.76 + 0.34) {
            return true;
          }
        } else if (o.type === 'pad') {
          if (pl.x + 0.95 > o.x && pl.x + 0.05 < o.x + o.w) {
            const touching = o.dir === -1
              ? (pl.y + 1.0 >= o.y + 0.65 && pl.y <= o.y + 1.1)
              : (pl.y <= o.y + 0.38 && pl.y + 1.0 >= o.y - 0.05);
            if (touching && ((o.dir === 1 && pl.vy <= 8) || (o.dir === -1 && pl.vy >= -8))) {
              const v = o.kind === 'pink' ? P.V_PAD_MID : P.V_PAD_HIGH;
              pl.vy = v * pl.gravity;
              pl.onGround = false;
              pl.scaleX = 0.74;
              pl.scaleY = 1.32;
              const col = o.kind === 'pink' ? '#ff5ed2' : '#fde047';
              this.sound.playPad();
              this._spawnRing(o.x + 0.5, o.y + 0.15, col, 1.9, 0.32);
              this._spawnParticles(o.x + 0.5, o.y + 0.2, col, 10, 6);
            }
          }
        } else if (o.type === 'portal' && !this.usedPortals.has(i)) {
          if (pl.x + 0.85 > o.x && pl.x + 0.15 < o.x + o.w &&
              pl.y + 1.0 > o.y && pl.y < o.y + o.h) {
            this.usedPortals.add(i);
            this._applyPortal(o);
          }
        } else if (o.type === 'coin' && !this.collectedCoins.has(o.idx)) {
          const dist = Math.hypot(cx - o.x, cy - o.y);
          if (dist < o.r + 0.7) {
            this.collectedCoins.add(o.idx);
            this.sound.playCoin();
            this._spawnRing(o.x, o.y, '#fde047', 2.4, 0.45);
            this._spawnParticles(o.x, o.y, '#fef08a', 20, 9);
            this.flashAlpha = 0.18;
            this.flashColor = '#fde047';
          }
        }
      }
      return false;
    }

    _applyPortal(o) {
      const pl = this.player;
      let col = '#00f0ff';
      if (o.kind === 'ship') {
        pl.vehicle = 'ship';
        pl.vy *= 0.3;
        col = '#ff4ecd';
      } else if (o.kind === 'cube') {
        pl.vehicle = 'cube';
        pl.rot = 0;
        col = '#4ade80';
      } else if (o.kind === 'gravity_flip') {
        pl.gravity = -1;
        pl.vy = Math.max(pl.vy, 3);
        col = '#fbbf24';
      } else if (o.kind === 'gravity_normal') {
        pl.gravity = 1;
        pl.vy = Math.min(pl.vy, -3);
        col = '#38bdf8';
      } else if (o.kind === 'speed_normal') {
        pl.vx = P.SPEED_NORMAL;
        col = '#38bdf8';
      } else if (o.kind === 'speed_fast') {
        pl.vx = P.SPEED_FAST;
        col = '#f472b6';
      } else if (o.kind === 'speed_turbo') {
        pl.vx = P.SPEED_TURBO;
        col = '#fb7185';
      }
      this.sound.playPortal();
      this.flashAlpha = 0.22;
      this.flashColor = col;
      this.shakeTime = 0.14;
      this.shakeMag = 5;
      this._spawnRing(o.x + 0.45, pl.y + 0.5, col, 3.2, 0.42);
      this._spawnParticles(o.x + 0.45, pl.y + 0.5, col, 18, 9);
    }

    _die() {
      this.player.dead = true;
      this.mode = 'dead';
      this.deathTimer = 0;
      this.hitstop = 0.045;
      this.shakeTime = 0.34;
      this.shakeMag = 14;
      this.flashAlpha = 0.55;
      this.flashColor = '#ffffff';
      this.sound.stopMusic();
      this.sound.playDeath();

      const cx = this.player.x + 0.5;
      const cy = this.player.y + 0.5;
      this._spawnRing(cx, cy, this.palette.primary, 4.2, 0.45);
      this._spawnRing(cx, cy, '#ffffff', 2.8, 0.3);
      this._spawnParticles(cx, cy, this.palette.primary, 26, 13, 'shard');
      this._spawnParticles(cx, cy, this.palette.secondary, 18, 10, 'shard');
      this._spawnParticles(cx, cy, '#ffffff', 12, 15, 'circle');

      if (this.cb.onDeath) this.cb.onDeath(this.getProgress());
    }

    _win() {
      this.mode = 'victory';
      this.sound.stopMusic();
      this.sound.playVictory();
      this.flashAlpha = 0.5;
      this.flashColor = '#4ade80';
      const cx = this.player.x + 0.5;
      const cy = this.player.y + 2.5;
      for (let i = 0; i < 4; i++) {
        this._spawnParticles(cx + (Math.random() - 0.5) * 4, cy + Math.random() * 3,
          ['#00f0ff', '#fde047', '#ff4ecd', '#4ade80'][i], 22, 12, 'shard');
      }
      if (this.cb.onVictory) {
        this.cb.onVictory({
          attempts: this.attempt,
          coins: Array.from(this.collectedCoins),
          practice: this.practiceMode
        });
      }
    }

    _spawnParticles(x, y, color, count, speed, kind = 'sq') {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.85) * speed;
        this.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3.5 + Math.random() * 6.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          color,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
          kind
        });
      }
    }

    _spawnRing(x, y, color, maxRadius, dur) {
      this.rings.push({ x, y, color, r: 0.15, maxR: maxRadius, life: dur, maxLife: dur });
    }

    _updateFx(dt) {
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.9);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'shard') p.vy -= 18 * dt;
        p.rot = (p.rot || 0) + (p.vrot || 0) * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        const t = 1 - Math.max(0, r.life / r.maxLife);
        r.r = lerp(0.2, r.maxR, 1 - Math.pow(1 - t, 3));
        if (r.life <= 0) this.rings.splice(i, 1);
      }
    }

    // Coordinate conversion: world tiles -> screen pixels
    wx(x) {
      return this.playerScreenX + (x - this.cameraX) * this.scale;
    }

    wy(y) {
      return this.floorScreenY - y * this.scale;
    }

    // =========================================================================
    // RENDERING
    // =========================================================================
    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const th = this.currentTheme;
      const pulse = this.sound.beatPulse || 0;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Camera shake
      if (this.shakeTime > 0) {
        const mag = this.shakeMag * (this.shakeTime / 0.34);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // 1. Sky gradient + beat pulse wash
      this._drawSky(ctx, w, h, th, pulse);

      // 2. Hero parallax backdrop (aurora / synthwave sun / matrix towers)
      this._drawBackdrop(ctx, w, h, th, pulse);

      // 3. Ambient floating motes
      this._drawMotes(ctx, w, h, th);

      // 4. Mirror reflection layer under the floor!
      this._drawFloorAndReflection(ctx, w, h, th, pulse);

      // 5. Ceiling track (smoothly revealed in Ship / Gravity-flip modes)
      if (this.ceilingAlpha > 0.02) {
        this._drawCeiling(ctx, w, th, pulse);
      }

      // 6. World decoration arches behind obstacles
      if (this.level) {
        this._drawDeco(ctx, th, pulse);
      }

      // 7. Player trail + obstacles + finish gate
      if (this.level) {
        this._drawLevelObjects(ctx, th, pulse);
        this._drawFinishGate(ctx, th, pulse);
      }

      // 8. Checkpoints (Practice mode)
      this._drawCheckpoints(ctx);

      // 9. Trail, rings, player, particles
      if (this.mode !== 'menu') {
        this._drawTrail(ctx);
        this._drawRings(ctx);
        if (!this.player.dead) {
          this._drawPlayer(ctx, false);
        }
      }
      this._drawParticles(ctx);

      // 10. Subtle edge vignette + flash FX
      this._drawVignetteAndFlash(ctx, w, h, th);

      ctx.restore();
    }

    _drawSky(ctx, w, h, th, pulse) {
      const sky = ctx.createLinearGradient(0, 0, 0, this.floorScreenY);
      sky.addColorStop(0, th.skyTop);
      sky.addColorStop(0.58, th.skyMid);
      sky.addColorStop(1, th.skyBot);
      ctx.fillStyle = sky;
      ctx.fillRect(-30, -30, w + 60, h + 60);

      // Horizon atmospheric glow pulsing on beat
      const glowH = this.floorScreenY * (0.48 + pulse * 0.09);
      const hg = ctx.createRadialGradient(w * 0.52, this.floorScreenY, 10, w * 0.52, this.floorScreenY, glowH * 1.35);
      hg.addColorStop(0, th.accent);
      hg.addColorStop(1, 'transparent');
      ctx.save();
      ctx.globalAlpha = 0.16 + pulse * 0.14;
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, w, this.floorScreenY);
      ctx.restore();

      // Twinkling stars
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const sx = ((s.x * w - this.cameraX * s.depth * 18) % w + w) % w;
        const sy = s.y * this.floorScreenY;
        const alpha = 0.35 + 0.55 * Math.abs(Math.sin(this.time * s.speed + s.twinkle));
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _drawBackdrop(ctx, w, h, th, pulse) {
      const fy = this.floorScreenY;
      const cx = w * 0.52;

      if (th.horizonStyle === 'aurora') {
        // Flowing aurora ribbons (overscanned & vertically feathered with no edge seam)
        ctx.save();
        for (let r = 0; r < 2; r++) {
          ctx.beginPath();
          const baseY = fy * (0.28 + r * 0.17);
          ctx.moveTo(-40, baseY);
          for (let x = -40; x <= w + 64; x += 32) {
            const wave = Math.sin(x * 0.0045 + this.time * 0.7 + r * 2.1 + this.cameraX * 0.04) * 32
              + Math.cos(x * 0.009 - this.time * 0.5 + r) * 14;
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w + 64, baseY + 180);
          ctx.lineTo(-40, baseY + 180);
          ctx.closePath();
          const ag = ctx.createLinearGradient(0, baseY - 36, 0, baseY + 170);
          ag.addColorStop(0, 'transparent');
          ag.addColorStop(0.35, r === 0 ? th.accent : th.accent2);
          ag.addColorStop(0.65, r === 0 ? th.accent2 : th.accent);
          ag.addColorStop(1, 'transparent');
          ctx.globalAlpha = 0.11 + pulse * 0.06;
          ctx.fillStyle = ag;
          ctx.fill();
        }
        ctx.restore();
      } else if (th.horizonStyle === 'sun') {
        // Iconic segmented synthwave sun
        const sr = Math.min(w, h) * (0.19 + pulse * 0.015);
        const sy = fy - sr * 0.58;
        ctx.save();
        // Outer halo
        const halo = ctx.createRadialGradient(cx, sy, sr * 0.4, cx, sy, sr * 2.1);
        halo.addColorStop(0, th.accent);
        halo.addColorStop(1, 'transparent');
        ctx.globalAlpha = 0.22 + pulse * 0.12;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, sy, sr * 2.1, 0, Math.PI * 2);
        ctx.fill();

        // Sun body clipped with retro horizon stripes
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(cx, sy, sr, 0, Math.PI * 2);
        ctx.clip();
        const sg = ctx.createLinearGradient(cx, sy - sr, cx, sy + sr);
        sg.addColorStop(0, '#fef08a');
        sg.addColorStop(0.55, th.accent);
        sg.addColorStop(1, th.accent2);
        ctx.fillStyle = sg;
        ctx.fillRect(cx - sr, sy - sr, sr * 2, sr * 2);

        // Scanline cuts
        ctx.fillStyle = th.skyBot;
        for (let i = 0; i < 6; i++) {
          const cutY = sy + sr * (0.08 + i * 0.15);
          const cutH = 3 + i * 2.4;
          ctx.fillRect(cx - sr, cutY, sr * 2, cutH);
        }
        ctx.restore();
      } else {
        // Matrix glowing geometric core + rotating diamond frame
        const sr = Math.min(w, h) * (0.18 + pulse * 0.02);
        const sy = fy * 0.48;
        ctx.save();
        ctx.translate(cx, sy);
        ctx.strokeStyle = th.accent;
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate(this.time * (0.14 + i * 0.08) * (i % 2 === 0 ? 1 : -1));
          ctx.globalAlpha = 0.18 + pulse * 0.14;
          ctx.lineWidth = 2;
          const sz = sr * (0.7 + i * 0.35);
          ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // Sacred geometry pulsing halo behind gameplay
      ctx.save();
      ctx.translate(cx, fy * 0.56);
      ctx.rotate(this.time * 0.1);
      ctx.globalAlpha = 0.1 + pulse * 0.12;
      ctx.strokeStyle = th.accent2;
      ctx.lineWidth = 1.6;
      const rad = Math.min(w, h) * (0.28 + pulse * 0.03);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Distant parallax mountains / crystalline peaks
      const scrollFar = this.cameraX * 14;
      ctx.save();
      ctx.fillStyle = th.groundTop;
      ctx.globalAlpha = 0.58;
      for (let copy = -1; copy <= 1; copy++) {
        for (let i = 0; i < this.peaks.length; i++) {
          const pk = this.peaks[i];
          const px = ((pk.x * w - scrollFar) % w + w) % w + copy * w;
          const pw = pk.w * w;
          const ph = pk.h * fy * (1 + pulse * 0.04);
          ctx.beginPath();
          ctx.moveTo(px - pw, fy);
          ctx.lineTo(px, fy - ph);
          ctx.lineTo(px + pw, fy);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();

      // Midground cyber skyline silhouettes
      const scrollMid = this.cameraX * 28;
      ctx.save();
      for (let copy = -1; copy <= 1; copy++) {
        for (let i = 0; i < this.buildings.length; i++) {
          const b = this.buildings[i];
          const bx = ((b.x * w - scrollMid) % w + w) % w + copy * w;
          const bw = b.w * w;
          const bh = b.h * fy * (1 + pulse * 0.03);
          ctx.fillStyle = th.groundBot;
          ctx.globalAlpha = 0.52;
          ctx.fillRect(bx, fy - bh, bw, bh);
          if (b.windows) {
            ctx.fillStyle = th.accent;
            ctx.globalAlpha = 0.16 + pulse * 0.08;
            ctx.fillRect(bx + bw * 0.25, fy - bh + 8, bw * 0.5, 2.5);
            ctx.fillRect(bx + bw * 0.25, fy - bh + 20, bw * 0.25, 2.5);
          }
        }
      }
      ctx.restore();
    }

    _drawMotes(ctx, w, h, th) {
      ctx.save();
      ctx.fillStyle = th.accent3;
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        ctx.globalAlpha = m.alpha;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * this.floorScreenY, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFloorAndReflection(ctx, w, h, th, pulse) {
      const fy = this.floorScreenY;
      const fh = h - fy + 40;

      // Ground gradient body
      const gg = ctx.createLinearGradient(0, fy, 0, h);
      gg.addColorStop(0, th.groundTop);
      gg.addColorStop(1, th.groundBot);
      ctx.fillStyle = gg;
      ctx.fillRect(-30, fy, w + 60, fh);

      // Perspective scrolling floor grid
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, fy, w, fh);
      ctx.clip();

      ctx.strokeStyle = th.gridLine;
      ctx.lineWidth = 1.3;
      // Horizontal depth lines
      for (let i = 1; i <= 6; i++) {
        const t = Math.pow(i / 6, 1.55);
        const y = fy + t * (h - fy);
        ctx.globalAlpha = 0.18 + t * 0.25;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Vertical perspective tiles synced to exact world camera!
      const tileW = this.scale;
      const offset = ((this.cameraX * tileW) % tileW + tileW) % tileW;
      const vpX = w * 0.5;
      ctx.globalAlpha = 0.34;
      for (let x = -tileW * 4; x <= w + tileW * 4; x += tileW) {
        const sx = x - offset;
        const spread = (sx - vpX) * 1.65;
        ctx.beginPath();
        ctx.moveTo(sx, fy);
        ctx.lineTo(vpX + spread, h + 10);
        ctx.stroke();
      }

      // Glossy mirror reflection of nearby world & player below floor!
      ctx.save();
      ctx.translate(0, fy * 2);
      ctx.scale(1, -1);
      if (this.level) {
        ctx.globalAlpha = 0.14;
        this._drawLevelObjects(ctx, th, pulse);
      }
      if (this.mode !== 'menu' && !this.player.dead && this.player.y < 3.5) {
        ctx.globalAlpha = Math.max(0, (1 - this.player.y / 3.5) * 0.34);
        this._drawPlayer(ctx, true);
      }
      ctx.restore();

      // Fade mask so reflections softly dissolve like glossy obsidian glass
      const reflFade = ctx.createLinearGradient(0, fy, 0, h);
      reflFade.addColorStop(0, 'rgba(6, 9, 24, 0.62)');
      reflFade.addColorStop(0.5, 'rgba(6, 9, 24, 0.80)');
      reflFade.addColorStop(1, 'rgba(6, 9, 24, 0.96)');
      ctx.fillStyle = reflFade;
      ctx.fillRect(0, fy, w, fh);

      ctx.restore();

      // Glowing crisp floor surface line
      ctx.save();
      ctx.shadowColor = th.floorEdge;
      ctx.shadowBlur = 12 + pulse * 10;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-20, fy);
      ctx.lineTo(w + 20, fy);
      ctx.stroke();
      ctx.strokeStyle = th.floorEdge;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.55 + pulse * 0.3;
      ctx.beginPath();
      ctx.moveTo(-20, fy + 2);
      ctx.lineTo(w + 20, fy + 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawCeiling(ctx, w, th, pulse) {
      const cy = this.wy(P.CEILING_Y);
      ctx.save();
      ctx.globalAlpha = this.ceilingAlpha;
      const cg = ctx.createLinearGradient(0, Math.min(0, cy - 80), 0, cy);
      cg.addColorStop(0, th.groundBot);
      cg.addColorStop(1, th.groundTop);
      ctx.fillStyle = cg;
      ctx.fillRect(-20, -40, w + 40, Math.max(0, cy + 40));

      ctx.shadowColor = th.floorEdge;
      ctx.shadowBlur = 10 + pulse * 8;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-20, cy);
      ctx.lineTo(w + 20, cy);
      ctx.stroke();
      ctx.restore();
    }

    _drawDeco(ctx, th, pulse) {
      const objs = this.level.objects;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.type !== 'deco') continue;
        const sx = this.wx(o.x);
        if (sx < -200 || sx > this.width + 200) continue;
        const sy = this.wy(o.y);
        const h = o.h * this.scale;
        ctx.save();
        ctx.strokeStyle = th.accent;
        ctx.globalAlpha = 0.18 + pulse * 0.14;
        ctx.lineWidth = 3;
        ctx.strokeRect(sx - 6, sy - h, 12, h);
        ctx.fillStyle = th.accent;
        ctx.globalAlpha = 0.05 + pulse * 0.05;
        ctx.fillRect(sx - 20, sy - h, 40, h);
        ctx.restore();
      }
    }

    _drawLevelObjects(ctx, th, pulse) {
      const s = this.scale;
      const objs = this.level.objects;
      const minVisX = this.cameraX - (this.playerScreenX / s) - 3;
      const maxVisX = this.cameraX + ((this.width - this.playerScreenX) / s) + 3;

      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.type === 'deco') continue;
        if (o.x > maxVisX || (o.x + (o.w || 2)) < minVisX) continue;

        if (o.type === 'block') {
          this._drawBlock(ctx, o, th, s, pulse);
        } else if (o.type === 'spike') {
          this._drawSpike(ctx, o, th, s, pulse);
        } else if (o.type === 'saw') {
          this._drawSaw(ctx, o, th, s, pulse);
        } else if (o.type === 'pad') {
          this._drawPad(ctx, o, s, pulse);
        } else if (o.type === 'orb') {
          this._drawOrb(ctx, o, i, s, pulse);
        } else if (o.type === 'portal') {
          this._drawPortal(ctx, o, s, pulse);
        } else if (o.type === 'coin' && !this.collectedCoins.has(o.idx)) {
          this._drawCoin(ctx, o, s, pulse);
        }
      }
    }

    _drawBlock(ctx, o, th, s, pulse) {
      const x = this.wx(o.x);
      const y = this.wy(o.y + o.h);
      const w = o.w * s;
      const h = o.h * s;

      ctx.save();
      // Main dark metallic body
      const bg = ctx.createLinearGradient(x, y, x, y + h);
      bg.addColorStop(0, th.blockFill);
      bg.addColorStop(1, '#04060f');
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);

      // Subtle inner tile grid & bevel diamonds
      ctx.strokeStyle = th.blockBorder;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1;
      for (let tx = 1; tx < o.w; tx++) {
        ctx.beginPath();
        ctx.moveTo(x + tx * s, y);
        ctx.lineTo(x + tx * s, y + h);
        ctx.stroke();
      }
      ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);

      // Top glossy rim highlight
      ctx.globalAlpha = 0.9 + pulse * 0.1;
      ctx.fillStyle = th.blockBorder;
      ctx.fillRect(x, y, w, 4);

      // Crisp luminous border
      ctx.strokeStyle = th.blockBorder;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.85;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.restore();
    }

    _drawSpike(ctx, o, th, s, pulse) {
      const x = this.wx(o.x);
      const baseY = o.dir === -1 ? this.wy(o.y + 1) : this.wy(o.y);
      const tipY = o.dir === -1 ? this.wy(o.y) : this.wy(o.y + 1);
      const cx = x + s * 0.5;

      ctx.save();
      // Soft outer glow
      ctx.shadowColor = th.spikeEdge;
      ctx.shadowBlur = 10 + pulse * 6;

      // Crystal dark core triangle
      ctx.beginPath();
      ctx.moveTo(x + s * 0.08, baseY);
      ctx.lineTo(cx, tipY + (o.dir === -1 ? -2 : 2));
      ctx.lineTo(x + s * 0.92, baseY);
      ctx.closePath();
      ctx.fillStyle = th.spikeCore;
      ctx.fill();

      // Faceted half-light sheen
      ctx.beginPath();
      ctx.moveTo(cx, baseY);
      ctx.lineTo(cx, tipY + (o.dir === -1 ? -2 : 2));
      ctx.lineTo(x + s * 0.92, baseY);
      ctx.closePath();
      ctx.fillStyle = th.spikeEdge;
      ctx.globalAlpha = 0.22;
      ctx.fill();

      // Crisp neon edge
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(x + s * 0.08, baseY);
      ctx.lineTo(cx, tipY + (o.dir === -1 ? -2 : 2));
      ctx.lineTo(x + s * 0.92, baseY);
      ctx.closePath();
      ctx.strokeStyle = th.spikeEdge;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // White hot tip glint
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.12, lerp(tipY, baseY, 0.28));
      ctx.lineTo(cx, tipY + (o.dir === -1 ? -2 : 2));
      ctx.lineTo(cx + s * 0.12, lerp(tipY, baseY, 0.28));
      ctx.stroke();
      ctx.restore();
    }

    _drawSaw(ctx, o, th, s, pulse) {
      const cx = this.wx(o.x);
      const cy = this.wy(o.y);
      const r = o.r * s * (1 + pulse * 0.06);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.time * 4.5);
      ctx.shadowColor = th.spikeEdge;
      ctx.shadowBlur = 14;

      const teeth = 10;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (i * Math.PI) / teeth;
        const rr = i % 2 === 0 ? r : r * 0.68;
        const px = Math.cos(ang) * rr;
        const py = Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = th.spikeCore;
      ctx.fill();
      ctx.strokeStyle = th.spikeEdge;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner glowing ring
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    _drawPad(ctx, o, s, pulse) {
      const x = this.wx(o.x);
      const y = this.wy(o.y);
      const col = o.kind === 'pink' ? '#ff5ed2' : '#fde047';

      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 14 + pulse * 8;

      // Glowing dome arch on floor
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(x + s * 0.5, y - 2, s * 0.44, s * 0.19, 0, Math.PI, 0, false);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(x + s * 0.5, y - 4, s * 0.28, s * 0.1, 0, Math.PI, 0, false);
      ctx.fill();

      // Rising chevron signifier
      const rise = (this.time * 28) % 24;
      ctx.globalAlpha = 1 - rise / 24;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + s * 0.28, y - 10 - rise);
      ctx.lineTo(x + s * 0.5, y - 20 - rise);
      ctx.lineTo(x + s * 0.72, y - 10 - rise);
      ctx.stroke();
      ctx.restore();
    }

    _drawOrb(ctx, o, idx, s, pulse) {
      const cx = this.wx(o.x);
      const cy = this.wy(o.y);
      const used = this.usedOrbs.has(idx);
      const col = o.kind === 'pink' ? '#ff5ed2' : (o.kind === 'blue' ? '#38bdf8' : '#fde047');
      const r = o.r * s * (0.85 + pulse * 0.14);

      ctx.save();
      ctx.globalAlpha = used ? 0.35 : 1;
      ctx.shadowColor = col;
      ctx.shadowBlur = used ? 4 : 18;

      // Outer dashed pulsing ring
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner glowing orb core
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.restore();
    }

    _drawPortal(ctx, o, s, pulse) {
      const cx = this.wx(o.x + o.w * 0.5);
      const yTop = this.wy(o.y + o.h);
      const yBot = this.wy(o.y);
      const h = yBot - yTop;
      const w = o.w * s * 0.65;

      let col = '#00f0ff';
      let label = '';
      if (o.kind === 'ship') { col = '#ff4ecd'; label = 'SHIP'; }
      else if (o.kind === 'cube') { col = '#4ade80'; label = 'CUBE'; }
      else if (o.kind === 'gravity_flip') { col = '#fbbf24'; label = '▲'; }
      else if (o.kind === 'gravity_normal') { col = '#38bdf8'; label = '▼'; }
      else if (o.kind === 'speed_fast') { col = '#f472b6'; label = '»'; }
      else if (o.kind === 'speed_turbo') { col = '#fb7185'; label = '»!'; }
      else if (o.kind === 'speed_normal') { col = '#38bdf8'; label = '>'; }

      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 22 + pulse * 10;

      // Vertical swirling energy field
      const pg = ctx.createLinearGradient(cx - w, yTop, cx + w, yTop);
      pg.addColorStop(0, 'transparent');
      pg.addColorStop(0.5, col);
      pg.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.42 + pulse * 0.2;
      ctx.fillStyle = pg;
      ctx.fillRect(cx - w, yTop, w * 2, h);

      // Oval portal ring
      ctx.globalAlpha = 1;
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(cx, (yTop + yBot) / 2, w * 0.58, h * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, (yTop + yBot) / 2, w * 0.44, h * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Clear mini badge above portal
      ctx.shadowBlur = 8;
      ctx.font = `800 ${Math.max(11, Math.round(s * 0.24))}px Orbitron, sans-serif`;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, yTop - 10);
      ctx.restore();
    }

    _drawCoin(ctx, o, s, pulse) {
      const cx = this.wx(o.x);
      const bob = Math.sin(this.time * 4.5 + o.x) * 6;
      const cy = this.wy(o.y) + bob;
      const spin = Math.cos(this.time * 3.4 + o.idx);
      const r = o.r * s * (0.9 + pulse * 0.14);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 22;

      // Halo ring
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      ctx.stroke();

      // Spinning faceted diamond prism coin
      ctx.scale(Math.max(0.28, Math.abs(spin)), 1);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      const cg = ctx.createLinearGradient(0, -r, 0, r);
      cg.addColorStop(0, '#fef9c3');
      cg.addColorStop(0.5, '#facc15');
      cg.addColorStop(1, '#f97316');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    _drawFinishGate(ctx, th, pulse) {
      const gx = this.wx(this.level.length);
      if (gx < -200 || gx > this.width + 400) return;

      const fy = this.floorScreenY;
      ctx.save();
      // Towering finish beam
      const bg = ctx.createLinearGradient(gx - 50, 0, gx + 120, 0);
      bg.addColorStop(0, 'transparent');
      bg.addColorStop(0.45, '#4ade80');
      bg.addColorStop(0.6, '#ffffff');
      bg.addColorStop(0.75, th.accent);
      bg.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.35 + pulse * 0.25;
      ctx.fillStyle = bg;
      ctx.fillRect(gx - 50, 0, 170, fy);

      ctx.globalAlpha = 1;
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 24;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, fy);
      ctx.stroke();
      ctx.restore();
    }

    _drawCheckpoints(ctx) {
      for (let i = 0; i < this.checkpoints.length; i++) {
        const cp = this.checkpoints[i];
        const cx = this.wx(cp.x + 0.5);
        const cy = this.wy(cp.y + 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4 + Math.sin(this.time * 4 + i) * 0.15);
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.restore();
      }
    }

    _drawTrail(ctx) {
      if (this.trail.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < this.trail.length; i++) {
        const t = i / this.trail.length;
        const p0 = this.trail[i - 1];
        const p1 = this.trail[i];
        ctx.strokeStyle = this.palette.primary;
        ctx.globalAlpha = t * 0.55;
        ctx.lineWidth = t * this.scale * (this.player.vehicle === 'ship' ? 0.34 : 0.44);
        ctx.beginPath();
        ctx.moveTo(this.wx(p0.x), this.wy(p0.y));
        ctx.lineTo(this.wx(p1.x), this.wy(p1.y));
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPlayer(ctx, isReflection) {
      const pl = this.player;
      const cx = this.wx(pl.x + 0.5);
      const cy = this.wy(pl.y + 0.5);
      const size = this.scale * 0.96;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(pl.rot);
      ctx.scale(pl.scaleX, pl.scaleY * (pl.vehicle === 'ship' && pl.gravity === -1 ? -1 : 1));

      if (!isReflection) {
        ctx.shadowColor = this.palette.glow;
        ctx.shadowBlur = 18;
      }

      if (pl.vehicle === 'cube') {
        drawCubeIcon(ctx, size, this.shapeId, this.palette);
      } else {
        // Sleek geometric plasma Ship craft!
        const w = size * 1.15;
        const h = size * 0.72;
        ctx.beginPath();
        ctx.moveTo(w * 0.56, 0);
        ctx.lineTo(-w * 0.36, -h * 0.52);
        ctx.lineTo(-w * 0.52, -h * 0.22);
        ctx.lineTo(-w * 0.28, 0);
        ctx.lineTo(-w * 0.52, h * 0.22);
        ctx.lineTo(-w * 0.36, h * 0.52);
        ctx.closePath();
        const sg = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
        sg.addColorStop(0, this.palette.secondary);
        sg.addColorStop(1, this.palette.primary);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Cockpit glass
        ctx.beginPath();
        ctx.ellipse(w * 0.08, -h * 0.06, w * 0.2, h * 0.16, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#071226';
        ctx.fill();
        ctx.strokeStyle = this.palette.glow;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawRings(ctx) {
      ctx.save();
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        const a = Math.max(0, r.life / r.maxLife);
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3.5 * a + 1;
        ctx.beginPath();
        ctx.arc(this.wx(r.x), this.wy(r.y), r.r * this.scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawParticles(ctx) {
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const a = Math.max(0, p.life / p.maxLife);
        const sx = this.wx(p.x);
        const sy = this.wy(p.y);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(sx, sy);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        if (p.kind === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * a, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'shard') {
          const sz = p.size * (0.6 + a * 0.6);
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz * 0.7, sz * 0.6);
          ctx.lineTo(-sz * 0.7, sz * 0.3);
          ctx.closePath();
          ctx.fill();
        } else {
          const sz = p.size * a;
          ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    _drawVignetteAndFlash(ctx, w, h) {
      const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.78);
      vg.addColorStop(0, 'transparent');
      vg.addColorStop(1, 'rgba(3, 5, 16, 0.48)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      if (this.flashAlpha > 0.01) {
        ctx.fillStyle = this.flashColor;
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillRect(-30, -30, w + 60, h + 60);
        ctx.globalAlpha = 1;
      }
    }
  }

  window.PRISM_DRAW_CUBE = drawCubeIcon;
  window.GameEngine = GameEngine;
})();
