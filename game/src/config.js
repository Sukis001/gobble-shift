// GOBBLE SHIFT — every tuning number and colour in one place.
// The playfield is a fixed 960x704 logical area: a 64px HUD band over a 30x20 tile map
// of 32px tiles. The renderer scales it to the window, so no rule depends on screen size.

export const TILE = 32;
export const COLS = 30;
export const ROWS = 20;
export const HUD_H = 64;
export const VIEW_W = COLS * TILE; // 960
export const VIEW_H = HUD_H + ROWS * TILE; // 704

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 11,
  speed: 152, // px/s at a full run (noisy on gravel)
  sneakSpeed: 84, // px/s while SHIFT is held (always silent)
  graceTicks: 150, // invulnerable ticks after a respawn
};

export const GUARD = {
  radius: 12,
  patrolSpeed: 62,
  investigateSpeed: 96,
  chaseSpeed: 138,
  butcherChaseSpeed: 158,
  returnSpeed: 104,
  visionRange: 168,
  butcherVisionRange: 196,
  visionHalfAngle: 0.62, // radians, ~35 degrees each side
  earshot: 190, // px a corn toss or gravel crunch carries
  spotFillPerTick: 1 / 42, // ~0.7 s of clear view to be fully spotted
  spotDrainPerTick: 1 / 90,
  loseSightTicks: 150, // chase gives up after this long without a glimpse
  lookTicks: 110, // pause at an investigated point, turning to look around
};

export const CORN = { throwRange: 118, noiseTicks: 46 };

export const SCORE = {
  rescue: 150,
  exit: 200,
  stealthBonus: 100, // per level, if never fully spotted
  timeBonusPerSecond: 2,
  parTime: [90, 120, 150], // seconds per level for the time bonus
};

export const LIVES = 3;

export const PALETTE = {
  backdrop: '#241407',
  hud: '#3a2410',
  hudEdge: '#6b4423',
  floorA: '#c98d4e',
  floorB: '#c08244',
  gravel: '#9a8a76',
  gravelDot: '#7d6f5c',
  wall: '#7a4a26',
  wallTop: '#96602f',
  hay: '#e8b93c',
  hayDark: '#c99a26',
  crate: '#a06a35',
  crateDark: '#7d5226',
  fence: '#8a5a2e',
  oven: '#3d3d44',
  ovenGlow: '#ff7a1a',
  ovenGlow2: '#ffc23c',
  exit: '#4e7a3a',
  exitDark: '#38592a',
  key: '#ffd94d',
  cage: '#5c6670',
  corn: '#f2c94c',
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#b03a2e'],
  head: '#e8ddcb',
  wattle: '#e5534b',
  beak: '#f2a03c',
  farmerBody: '#3e5f8a',
  farmerSkin: '#eec39a',
  farmerHat: '#d9a441',
  butcherBody: '#7a7f87',
  butcherApron: '#e8e4da',
  coneCalm: 'rgba(255,214,90,0.20)',
  coneAlert: 'rgba(255,70,40,0.34)',
  panel: '#2e1a08',
  panelEdge: '#c98d4e',
  text: '#fdf3df',
  muted: '#d8b98a',
  danger: '#ff5a3c',
  good: '#9ed07a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Clickable button rectangles (logical coordinates), shared by render and input handling. */
export const BTN_START = { x: VIEW_W / 2 - 110, y: 470, w: 220, h: 54 };
export const BTN_RESTART = { x: VIEW_W / 2 - 110, y: 520, w: 220, h: 54 };
