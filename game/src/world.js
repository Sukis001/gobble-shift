// Game state and the fixed-tick update: player movement with wall collision, the
// spotted meter, guard vision and noise (corn tosses and gravel crunches), keys and
// the locked exit, cage rescues, oven hazards, lives, respawns and scoring.
// One tick is always STEP seconds; nothing here reads the clock or an unseeded RNG.

import { CORN, GUARD, LIVES, PLAYER, SCORE, TILE } from './config.js';
import { LEVELS } from './levels.js';
import { createRandom } from './random.js';
import { alertGuard, canSee, createGuard, isSolid, tileAt, updateGuard, ST_CHASE } from './guards.js';
import { ACT_INTERACT, ACT_TOSS } from './input.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_CAUGHT = 3;
export const SCREEN_ESCAPED = 4;

export const EV_NONE = 0;
export const EV_PECK = 1;
export const EV_PICKUP = 2;
export const EV_TOSS = 4;
export const EV_RESCUE = 8;
export const EV_ALARM = 16;
export const EV_HURT = 32;
export const EV_WIN = 64;
export const EV_LOSE = 128;

export function createWorld(seed) {
  const state = {
    screen: SCREEN_TITLE,
    tick: 0,
    levelIndex: 0,
    levelName: '',
    map: [],
    player: { x: 0, y: 0, angle: -Math.PI / 2, grace: 0, moving: false, sneak: false },
    startX: 0,
    startY: 0,
    guards: [],
    keys: [], // {x, y, taken} in pixel coords
    cages: [], // {tx, ty, freed}
    runners: [], // freed turkeys running off: {x, y, angle}
    noise: null, // {x, y, ticks} active corn-noise point
    kernels: 0,
    hasKey: false,
    spot: 0, // 0..1 spotted meter
    everSpotted: false,
    lives: LIVES,
    score: 0,
    rescued: 0,
    rescuedTotal: 0,
    levelTicks: 0,
    breakdown: [], // per-level score lines for the victory screen
    rng: createRandom(seed),
  };

  function loadLevel(index) {
    const def = LEVELS[index];
    state.levelIndex = index;
    state.levelName = def.name;
    state.map = def.map;
    state.rng = createRandom(def.seed + seed);
    state.keys = [];
    state.cages = [];
    state.guards = def.guards.map(createGuard);
    state.kernels = def.kernels;
    state.hasKey = false;
    state.spot = 0;
    state.everSpotted = false;
    state.noise = null;
    state.runners = [];
    state.levelTicks = 0;
    state.rescued = 0;
    for (let ty = 0; ty < def.map.length; ty += 1) {
      for (let tx = 0; tx < def.map[ty].length; tx += 1) {
        const c = def.map[ty][tx];
        if (c === 'S') {
          state.startX = tx * TILE + TILE / 2;
          state.startY = ty * TILE + TILE / 2;
        } else if (c === 'K') {
          state.keys.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, taken: false });
        } else if (c === 'T') {
          state.cages.push({ tx, ty, freed: false });
        }
      }
    }
    state.rescuedTotal = LEVELS.reduce(
      (n, l) => n + l.map.join('').split('').filter((c) => c === 'T').length, 0);
    respawn();
  }

  function respawn() {
    state.player.x = state.startX;
    state.player.y = state.startY;
    state.player.grace = PLAYER.graceTicks;
    state.spot = 0;
  }

  function resetGame() {
    state.score = 0;
    state.lives = LIVES;
    state.breakdown = [];
    state.tick = 0;
    loadLevel(0);
  }

  function loseLife(events) {
    state.lives -= 1;
    events |= EV_HURT;
    if (state.lives <= 0) {
      state.screen = SCREEN_CAUGHT;
      events |= EV_LOSE;
    } else {
      // Guards go back to their loops; the turkey restarts the level, briefly safe.
      state.guards = LEVELS[state.levelIndex].guards.map(createGuard);
      state.noise = null;
      respawn();
    }
    return events;
  }

  function finishLevel(events) {
    const timeLeft = Math.max(0, SCORE.parTime[state.levelIndex] - Math.floor(state.levelTicks / 60));
    const timeBonus = timeLeft * SCORE.timeBonusPerSecond;
    const stealth = state.everSpotted ? 0 : SCORE.stealthBonus;
    const gained = SCORE.exit + timeBonus + stealth;
    state.score += gained;
    state.breakdown.push(
      `${LEVELS[state.levelIndex].name}: exit ${SCORE.exit}`
      + (timeBonus ? ` + time ${timeBonus}` : '')
      + (stealth ? ` + stealth ${stealth}` : ''));
    if (state.levelIndex + 1 >= LEVELS.length) {
      state.screen = SCREEN_ESCAPED;
      events |= EV_WIN;
    } else {
      loadLevel(state.levelIndex + 1);
    }
    return events;
  }

  /** One fixed tick of play. `move` is {x, y, sneak}; `actions` is the input bitmask. */
  function stepPlay(move, actions) {
    let events = EV_NONE;
    const p = state.player;
    state.tick += 1;
    state.levelTicks += 1;
    if (p.grace > 0) p.grace -= 1;

    // --- movement, axis-separated so the turkey slides along walls ---
    const speed = move.sneak ? PLAYER.sneakSpeed : PLAYER.speed;
    p.sneak = move.sneak;
    p.moving = move.x !== 0 || move.y !== 0;
    if (p.moving) {
      const len = Math.hypot(move.x, move.y);
      const dx = (move.x / len) * speed / 60;
      const dy = (move.y / len) * speed / 60;
      p.angle = Math.atan2(move.y, move.x);
      const nx = p.x + dx;
      if (!circleHitsWall(nx, p.y)) p.x = nx;
      const ny = p.y + dy;
      if (!circleHitsWall(p.x, ny)) p.y = ny;
      if (state.tick % 22 === 0) events |= EV_PECK;
    }

    const ptx = Math.floor(p.x / TILE);
    const pty = Math.floor(p.y / TILE);
    const tile = tileAt(state.map, ptx, pty);

    // --- gravel noise: full speed on gravel carries to nearby guards ---
    if (p.moving && !move.sneak && tile === 'G') {
      for (const g of state.guards) {
        if (Math.hypot(g.x - p.x, g.y - p.y) < GUARD.earshot) alertGuard(g, p.x, p.y);
      }
    }

    // --- corn toss ---
    if ((actions & ACT_TOSS) && state.kernels > 0) {
      state.kernels -= 1;
      const nx = p.x + Math.cos(p.angle) * CORN.throwRange;
      const ny = p.y + Math.sin(p.angle) * CORN.throwRange;
      state.noise = {
        x: isSolid(state.map, Math.floor(nx / TILE), Math.floor(ny / TILE)) ? p.x : nx,
        y: isSolid(state.map, Math.floor(nx / TILE), Math.floor(ny / TILE)) ? p.y : ny,
        ticks: CORN.noiseTicks,
      };
      events |= EV_TOSS;
      for (const g of state.guards) {
        if (Math.hypot(g.x - state.noise.x, g.y - state.noise.y) < GUARD.earshot) {
          alertGuard(g, state.noise.x, state.noise.y);
        }
      }
    }
    if (state.noise) {
      state.noise.ticks -= 1;
      if (state.noise.ticks <= 0) state.noise = null;
    }

    // --- interact: open an adjacent cage ---
    if (actions & ACT_INTERACT) {
      for (const cage of state.cages) {
        if (cage.freed) continue;
        if (Math.abs(cage.tx - ptx) + Math.abs(cage.ty - pty) <= 1
          || Math.hypot(cage.tx * TILE + TILE / 2 - p.x, cage.ty * TILE + TILE / 2 - p.y) < TILE * 1.4) {
          cage.freed = true;
          state.rescued += 1;
          state.score += SCORE.rescue;
          state.runners.push({
            x: cage.tx * TILE + TILE / 2,
            y: cage.ty * TILE + TILE / 2,
            angle: cage.tx < 15 ? Math.PI : 0, // run for the nearer map edge
          });
          events |= EV_RESCUE;
        }
      }
    }

    // --- freed turkeys run off the edge and despawn ---
    for (const r of state.runners) {
      r.x += Math.cos(r.angle) * 190 / 60;
      r.y += Math.sin(r.angle) * 190 / 60;
    }
    state.runners = state.runners.filter((r) => r.x > -40 && r.x < 1000 && r.y > -40 && r.y < 680);

    // --- keys ---
    for (const k of state.keys) {
      if (!k.taken && Math.hypot(k.x - p.x, k.y - p.y) < TILE * 0.8) {
        k.taken = true;
        state.hasKey = true;
        events |= EV_PICKUP;
      }
    }

    // --- vision + the spotted meter ---
    let seen = false;
    if (p.grace <= 0) {
      for (const g of state.guards) {
        if (canSee(g, state.map, p.x, p.y)) { seen = true; break; }
      }
    }
    const wasFull = state.spot >= 1;
    if (seen) state.spot = Math.min(1, state.spot + GUARD.spotFillPerTick);
    else state.spot = Math.max(0, state.spot - GUARD.spotDrainPerTick);
    if (state.spot >= 1 && !wasFull) {
      state.everSpotted = true;
      events |= EV_ALARM;
    }

    // --- guards act ---
    for (const g of state.guards) {
      const sees = p.grace <= 0 && state.spot > 0.25 && canSee(g, state.map, p.x, p.y);
      const before = g.state;
      // A guard joins the chase when the shared meter is high and it can see the turkey,
      // or when it personally has a clear close view.
      const personallySees = p.grace <= 0 && canSee(g, state.map, p.x, p.y)
        && Math.hypot(g.x - p.x, g.y - p.y) < GUARD.visionRange * 0.55;
      updateGuard(g, state.map, p, sees || (state.spot >= 1 && canSee(g, state.map, p.x, p.y)) || personallySees);
      if (g.state === ST_CHASE && before !== ST_CHASE && state.spot < 1) state.spot = Math.max(state.spot, 0.6);
    }

    // --- contact while alerted = caught ---
    if (p.grace <= 0) {
      for (const g of state.guards) {
        if ((g.state === ST_CHASE || state.spot >= 1)
          && Math.hypot(g.x - p.x, g.y - p.y) < GUARD.radius + PLAYER.radius + 2) {
          return loseLife(events);
        }
      }
    }

    // --- oven hazard ---
    if (tile === 'O' && p.grace <= 0) return loseLife(events);

    // --- exit: locked until the key is held ---
    if (tile === 'E' && state.hasKey) return finishLevel(events);

    return events;
  }

  function circleHitsWall(x, y) {
    const r = PLAYER.radius - 2;
    const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    return corners.some(([cx, cy]) => isSolid(state.map, Math.floor(cx / TILE), Math.floor(cy / TILE))
      || tileAt(state.map, Math.floor(cx / TILE), Math.floor(cy / TILE)) === 'T');
  }

  return { state, loadLevel, resetGame, stepPlay };
}
