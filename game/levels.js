(function () {
  'use strict';

  // Exact physics constants shared between engine and level design (in tile units)
  const PHYSICS = {
    TILE: 56,
    SPEED_NORMAL: 9.6,
    SPEED_FAST: 11.8,
    SPEED_TURBO: 13.6,
    G_CUBE: 86.0,
    V_JUMP: 19.6,
    V_PAD_HIGH: 26.8,
    V_PAD_MID: 21.8,
    V_ORB_HIGH: 20.6,
    V_ORB_MID: 16.8,
    SHIP_THRUST: 44.0,
    SHIP_GRAVITY: 32.0,
    SHIP_MAX_VY: 11.8,
    CEILING_Y: 10
  };

  // Player icon customization options
  const PLAYER_SHAPES = [
    { id: 'core', name: 'Prism Core' },
    { id: 'nova', name: 'Nova Star' },
    { id: 'cyber', name: 'Cyber Eye' },
    { id: 'hex', name: 'Hex Rune' },
    { id: 'blade', name: 'Twin Blade' }
  ];

  const PLAYER_PALETTES = [
    { id: 'cyan', primary: '#00f0ff', secondary: '#a855f7', glow: '#38f9d7' },
    { id: 'solar', primary: '#fde047', secondary: '#fb7185', glow: '#f97316' },
    { id: 'mint', primary: '#4ade80', secondary: '#06b6d4', glow: '#86efac' },
    { id: 'magenta', primary: '#ff3cac', secondary: '#784ba0', glow: '#ff8cd9' },
    { id: 'ice', primary: '#f8fafc', secondary: '#38bdf8', glow: '#bae6fd' },
    { id: 'amber', primary: '#fb923c', secondary: '#facc15', glow: '#fed7aa' }
  ];

  // Visual themes (levels can shift between theme sections smoothly!)
  const THEMES = {
    aurora: {
      skyTop: '#070b1e',
      skyMid: '#131845',
      skyBot: '#2d1a5e',
      accent: '#00f0ff',
      accent2: '#c084fc',
      accent3: '#ff4ecd',
      groundTop: '#161b40',
      groundBot: '#090b1f',
      gridLine: 'rgba(0, 240, 255, 0.22)',
      floorEdge: '#00f0ff',
      blockFill: '#0e1633',
      blockBorder: '#38f9d7',
      spikeCore: '#0b0e24',
      spikeEdge: '#ff52b8',
      horizonStyle: 'aurora'
    },
    violet: {
      skyTop: '#120826',
      skyMid: '#2a1252',
      skyBot: '#5b1f6e',
      accent: '#e879f9',
      accent2: '#38bdf8',
      accent3: '#fde047',
      groundTop: '#24113d',
      groundBot: '#0c0519',
      gridLine: 'rgba(232, 121, 249, 0.22)',
      floorEdge: '#f0abfc',
      blockFill: '#1a0c31',
      blockBorder: '#e879f9',
      spikeCore: '#140826',
      spikeEdge: '#67e8f9',
      horizonStyle: 'aurora'
    },
    solar: {
      skyTop: '#16091c',
      skyMid: '#4c1637',
      skyBot: '#b83c36',
      accent: '#fbbf24',
      accent2: '#fb7185',
      accent3: '#ffedd5',
      groundTop: '#260d1c',
      groundBot: '#0f040b',
      gridLine: 'rgba(251, 191, 36, 0.24)',
      floorEdge: '#fcd34d',
      blockFill: '#1e0b16',
      blockBorder: '#fb923c',
      spikeCore: '#14060e',
      spikeEdge: '#fef08a',
      horizonStyle: 'sun'
    },
    crimson: {
      skyTop: '#14050c',
      skyMid: '#450d24',
      skyBot: '#8f1d2c',
      accent: '#ff4d6d',
      accent2: '#facc15',
      accent3: '#ff9e00',
      groundTop: '#210711',
      groundBot: '#0b0206',
      gridLine: 'rgba(255, 77, 109, 0.24)',
      floorEdge: '#ff758f',
      blockFill: '#1a060f',
      blockBorder: '#ff4d6d',
      spikeCore: '#120309',
      spikeEdge: '#fde047',
      horizonStyle: 'sun'
    },
    void: {
      skyTop: '#031217',
      skyMid: '#072a33',
      skyBot: '#0e4d4f',
      accent: '#34d399',
      accent2: '#22d3ee',
      accent3: '#a7f3d0',
      groundTop: '#051f26',
      groundBot: '#020c10',
      gridLine: 'rgba(52, 211, 153, 0.22)',
      floorEdge: '#34d399',
      blockFill: '#041a21',
      blockBorder: '#2dd4bf',
      spikeCore: '#031015',
      spikeEdge: '#5eead4',
      horizonStyle: 'matrix'
    },
    matrix: {
      skyTop: '#050819',
      skyMid: '#0d1f44',
      skyBot: '#0a4f63',
      accent: '#38bdf8',
      accent2: '#4ade80',
      accent3: '#f472b6',
      groundTop: '#081730',
      groundBot: '#030814',
      gridLine: 'rgba(56, 189, 248, 0.22)',
      floorEdge: '#4ade80',
      blockFill: '#061228',
      blockBorder: '#38bdf8',
      spikeCore: '#040a1a',
      spikeEdge: '#4ade80',
      horizonStyle: 'matrix'
    }
  };

  // Compact level-builder helper
  function makeBuilder() {
    const objs = [];
    const b = {
      // Solid platform block(s) from (x, y) with width w, height h. y = bottom edge in tiles above ground.
      block(x, y, w = 1, h = 1) {
        objs.push({ type: 'block', x, y, w, h });
        return b;
      },
      // Ground-resting spike (or inverted if dir = -1)
      spike(x, y = 0, dir = 1) {
        objs.push({ type: 'spike', x, y, w: 1, h: 1, dir });
        return b;
      },
      // Row of n spikes
      spikes(x, n, y = 0, dir = 1) {
        for (let i = 0; i < n; i++) {
          objs.push({ type: 'spike', x: x + i, y, w: 1, h: 1, dir });
        }
        return b;
      },
      // Saw/prism hazard for ship sections (center at x, y)
      saw(x, y, r = 0.85) {
        objs.push({ type: 'saw', x, y, r });
        return b;
      },
      // Jump pad: 'yellow' (high), 'pink' (mid)
      pad(x, y = 0, kind = 'yellow', dir = 1) {
        objs.push({ type: 'pad', x, y, kind, dir, w: 1, h: 0.25 });
        return b;
      },
      // Jump orb (center at x, y): 'yellow' (high), 'pink' (mid), 'blue' (gravity flip)
      orb(x, y, kind = 'yellow') {
        objs.push({ type: 'orb', x, y, kind, r: 0.56 });
        return b;
      },
      // Portal spanning vertical corridor [y, y + h]
      portal(x, kind, y = 0, h = 3.2) {
        objs.push({ type: 'portal', x, y, w: 0.9, h, kind });
        return b;
      },
      // Collectible prism coin (index 0, 1, 2)
      coin(x, y, idx) {
        objs.push({ type: 'coin', x, y, idx, r: 0.52 });
        return b;
      },
      // Visual pulse pillar / deco ring (no collision)
      deco(x, y, kind = 'arch', h = 6) {
        objs.push({ type: 'deco', x, y, kind, h });
        return b;
      },
      build() {
        return objs;
      }
    };
    return b;
  }

  // =========================================================================
  // LEVEL 1: AURORA DAWN (Easy / Normal • 124 BPM)
  // Smooth introduction to Cube, Pads, Orbs, Ship, and Speed!
  // =========================================================================
  function buildLevel1() {
    const b = makeBuilder();

    // Intro beat-synced single & double spikes (safe warm-up from x=0..12)
    b.deco(6, 0, 'arch', 7);
    b.spike(14, 0);
    b.spike(22, 0);
    b.spikes(30, 2, 0);

    // Gentle stepped blocks
    b.block(39, 0, 4, 1);
    b.block(45, 0, 4, 2);
    b.coin(46.5, 4.0, 0); // Bonus coin #1 high above step!
    b.block(51, 0, 3, 1);
    b.spike(56, 0);

    // Yellow pad launch over wide hazard pit
    b.deco(62, 0, 'arch', 8);
    b.pad(63, 0, 'yellow');
    b.spikes(64, 4, 0);
    b.block(68, 0, 6, 2);
    b.spike(72, 2);

    // Drop to orb rhythm run
    b.spikes(76, 3, 0);
    b.orb(77.5, 2.6, 'yellow');
    b.block(81, 0, 5, 1);
    b.spikes(86, 3, 0);
    b.orb(87.5, 2.7, 'pink');
    b.block(91, 0, 4, 2);

    // Pad boost to high bridge
    b.pad(94, 2, 'pink');
    b.block(97, 3, 6, 1);
    b.spikes(96, 8, 0);
    b.spike(100, 4);

    // SHIP PORTAL SECTION (x = 109 .. 178) -> lush flying corridor!
    b.portal(109, 'ship', 0, 4.0);
    b.deco(109, 0, 'arch', 10);

    // Top & bottom glowing guide walls (safe 10-tile corridor with gentle pillars)
    b.block(118, 0, 3, 2.2);
    b.block(127, 7.2, 3, 2.8);
    b.saw(136, 4.5, 0.9);
    b.block(143, 0, 3, 2.8);
    b.coin(144.5, 5.2, 1); // Coin #2 floating nicely in mid-corridor!
    b.block(151, 6.8, 3, 3.2);
    b.saw(159, 3.2, 0.95);
    b.saw(166, 6.8, 0.95);
    b.block(172, 0, 2, 1.8);

    // Back to CUBE + Speed FAST finale!
    b.portal(179, 'cube', 0, 10);
    b.portal(182, 'speed_fast', 0, 4.2);

    b.spikes(189, 2, 0);
    b.block(196, 0, 4, 1);
    b.spike(198, 1);
    b.pad(203, 0, 'yellow');
    b.spikes(204, 4, 0);
    b.block(208, 0, 5, 2);
    b.spikes(213, 4, 0);
    b.orb(215.5, 3.4, 'yellow');
    b.block(218, 2, 5, 1);
    b.coin(220.5, 4.6, 2); // Coin #3 rewarding the orb line!
    b.spikes(218, 6, 0);

    // Final rhythmic sprint
    b.spike(228, 0);
    b.spikes(235, 2, 0);
    b.block(242, 0, 3, 1);
    b.block(247, 0, 3, 2);
    b.pad(249, 2, 'yellow');
    b.spikes(250, 4, 0);
    b.deco(260, 0, 'arch', 9);

    return {
      id: 'aurora-dawn',
      name: 'AURORA DAWN',
      difficulty: 'DỄ',
      diffColor: '#38f9d7',
      accent2: '#c084fc',
      bpm: 124,
      trackIndex: 0,
      length: 266,
      themeSections: [
        { x: 0, theme: 'aurora' },
        { x: 109, theme: 'violet' },
        { x: 179, theme: 'aurora' }
      ],
      intensityZones: [
        [63, 109],
        [179, 266]
      ],
      objects: b.build()
    };
  }

  // =========================================================================
  // LEVEL 2: SOLAR DRIFT (Medium / Hard • 136 BPM)
  // Gravity flips, rhythmic orb combos, sunset ship weaving!
  // =========================================================================
  function buildLevel2() {
    const b = makeBuilder();

    b.portal(2, 'speed_fast', 0, 4.0);
    b.deco(8, 0, 'arch', 8);

    // Energetic opening rhythm
    b.spikes(14, 2, 0);
    b.block(21, 0, 3, 1);
    b.spikes(24, 3, 0);
    b.orb(25.5, 2.3, 'yellow');
    b.block(28, 1, 4, 1);
    b.spikes(28, 4, 0);
    b.spike(35, 0);

    // Pad staircase
    b.pad(41, 0, 'pink');
    b.block(44, 1, 4, 1);
    b.pad(47, 2, 'yellow');
    b.spikes(44, 10, 0);
    b.block(51, 3, 5, 1);
    b.coin(53.5, 5.5, 0); // Coin #1 on high bridge

    // GRAVITY FLIP SECTION (upside-down on ceiling y = 10)
    b.portal(61, 'gravity_flip', 0, 6.0);
    b.deco(61, 0, 'arch', 10);
    // Inverted ceiling spikes (dir = -1 hangs down from y=10)
    b.spike(72, 9, -1);
    b.block(78, 8, 4, 2); // hangs down to y=8
    b.spikes(85, 2, 9, -1);
    b.orb(92, 7.6, 'pink');
    b.spikes(91, 3, 9, -1);
    // Flip back down!
    b.portal(99, 'gravity_normal', 5.0, 5.0);
    b.block(106, 0, 4, 1);
    b.spike(112, 0);

    // FAST SHIP CORRIDOR (x = 118 .. 190)
    b.portal(118, 'ship', 0, 4.5);
    b.deco(118, 0, 'arch', 10);
    b.block(127, 0, 3, 3.0);
    b.block(135, 6.5, 3, 3.5);
    b.saw(143, 4.2, 1.0);
    b.block(150, 0, 3, 3.2);
    b.block(150, 7.8, 3, 2.2);
    b.coin(151.5, 5.5, 1); // Coin #2 inside glowing frame!
    b.saw(160, 6.4, 0.95);
    b.saw(166, 3.4, 0.95);
    b.block(173, 0, 3, 2.5);
    b.block(180, 6.8, 3, 3.2);
    b.saw(186, 4.6, 0.85);

    // CUBE CLIMAX
    b.portal(193, 'cube', 0, 10);
    b.portal(196, 'speed_turbo', 0, 4.5);

    b.spikes(204, 2, 0);
    b.pad(211, 0, 'yellow');
    b.spikes(212, 5, 0);
    b.block(217, 0, 5, 2);
    b.spikes(222, 4, 0);
    b.orb(224, 3.3, 'yellow');
    b.block(228, 2, 5, 1);
    b.spikes(228, 5, 0);
    b.spike(230.5, 3);

    // High-energy orb double jump
    b.spikes(237, 4, 0);
    b.orb(239, 2.3, 'pink');
    b.block(244, 0, 4, 1);
    b.pad(247, 1, 'yellow');
    b.spikes(248, 5, 0);
    b.block(253, 3, 4, 1);
    b.coin(255, 5.6, 2); // Coin #3!
    b.spikes(261, 2, 0);
    b.block(269, 0, 4, 1);
    b.spikes(275, 2, 0);
    b.deco(284, 0, 'arch', 9);

    return {
      id: 'solar-drift',
      name: 'SOLAR DRIFT',
      difficulty: 'KHÓ',
      diffColor: '#fbbf24',
      accent2: '#fb7185',
      bpm: 136,
      trackIndex: 1,
      length: 292,
      themeSections: [
        { x: 0, theme: 'solar' },
        { x: 61, theme: 'crimson' },
        { x: 118, theme: 'solar' },
        { x: 193, theme: 'crimson' }
      ],
      intensityZones: [
        [41, 118],
        [150, 292]
      ],
      objects: b.build()
    };
  }

  // =========================================================================
  // LEVEL 3: VOID MATRIX (Insane • 146 BPM)
  // High-speed cyberpunk dash with gravity-flip ship & turbo orb chains!
  // =========================================================================
  function buildLevel3() {
    const b = makeBuilder();

    b.portal(2, 'speed_fast', 0, 4.5);
    b.deco(10, 0, 'arch', 9);

    // Rapid rhythm opening
    b.spikes(15, 2, 0);
    b.block(22, 0, 3, 1);
    b.spike(23, 1);
    b.spikes(26, 3, 0);
    b.orb(27.5, 2.2, 'yellow');
    b.block(31, 0, 4, 2);
    b.spikes(35, 3, 0);
    b.orb(36.5, 3.0, 'pink');
    b.block(40, 2, 4, 1);
    b.spikes(40, 4, 0);

    // Quick pad + gravity swap
    b.pad(46, 0, 'yellow');
    b.spikes(47, 4, 0);
    b.block(51, 2, 4, 1);
    b.portal(59, 'gravity_flip', 0, 6.0);
    b.spikes(68, 2, 9, -1);
    b.block(74, 8, 4, 2);
    b.coin(76, 6.0, 0); // Coin #1 upside down!
    b.orb(81, 7.2, 'pink');
    b.spikes(80, 3, 9, -1);
    b.portal(88, 'gravity_normal', 5.0, 5.0);

    // Matrix Ship Run with tight saws & mid-flight gravity shift!
    b.portal(96, 'ship', 0, 4.5);
    b.deco(96, 0, 'arch', 10);
    b.block(106, 0, 3, 3.0);
    b.block(114, 6.8, 3, 3.2);
    b.saw(122, 4.5, 1.0);
    b.block(129, 0, 3, 3.4);
    b.block(129, 7.4, 3, 2.6);
    b.saw(138, 6.8, 0.95);
    b.saw(143, 3.0, 0.95);

    // Mid-flight gravity flip inside ship!
    b.portal(150, 'gravity_flip', 1.5, 7.0);
    b.coin(155, 5.2, 1); // Coin #2 right after flip!
    b.block(161, 0, 3, 2.8);
    b.block(169, 6.8, 3, 3.2);
    b.saw(177, 4.8, 1.0);
    b.portal(184, 'gravity_normal', 1.5, 7.0);

    // TURBO CUBE FINALE
    b.portal(191, 'cube', 0, 10);
    b.portal(194, 'speed_turbo', 0, 4.5);
    b.deco(194, 0, 'arch', 9);

    b.spikes(203, 2, 0);
    b.pad(210, 0, 'pink');
    b.block(214, 1, 3, 1);
    b.spikes(217, 4, 0);
    b.orb(219, 2.8, 'yellow');
    b.block(223, 2, 5, 1);
    b.spikes(223, 5, 0);
    b.spike(225.5, 3);

    // Double pad sky leap
    b.pad(232, 0, 'yellow');
    b.spikes(233, 5, 0);
    b.block(238, 2, 5, 1);
    b.pad(242, 3, 'yellow');
    b.spikes(243, 5, 0);
    b.block(248, 4, 5, 1);
    b.coin(250.5, 6.4, 2); // Coin #3 sky high!

    // Final gauntlet to victory
    b.spikes(261, 2, 0);
    b.block(269, 0, 3, 1);
    b.spikes(272, 3, 0);
    b.orb(273.5, 2.4, 'yellow');
    b.block(278, 0, 4, 2);
    b.spikes(285, 2, 0);
    b.pad(292, 0, 'yellow');
    b.spikes(293, 4, 0);
    b.deco(304, 0, 'arch', 10);

    return {
      id: 'void-matrix',
      name: 'VOID MATRIX',
      difficulty: 'CỰC KHÓ',
      diffColor: '#ff4d8d',
      accent2: '#38bdf8',
      bpm: 146,
      trackIndex: 2,
      length: 312,
      themeSections: [
        { x: 0, theme: 'void' },
        { x: 96, theme: 'matrix' },
        { x: 191, theme: 'void' },
        { x: 248, theme: 'matrix' }
      ],
      intensityZones: [
        [22, 96],
        [129, 312]
      ],
      objects: b.build()
    };
  }

  window.PRISM_PHYSICS = PHYSICS;
  window.PRISM_SHAPES = PLAYER_SHAPES;
  window.PRISM_PALETTES = PLAYER_PALETTES;
  window.PRISM_THEMES = THEMES;
  window.PRISM_LEVELS = [buildLevel1(), buildLevel2(), buildLevel3()];
})();
