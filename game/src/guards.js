// Guard AI: farmers (and the L3 butcher) patrol fixed waypoint loops on the fixed tick
// schedule, watch a directional vision cone that walls block, and move through four
// states — patrol, suspicious (walk to a noise or glimpse and look around), chase
// (the turkey is clearly seen), then search/return to the loop. Fully deterministic:
// no randomness anywhere in here, only distances, angles and tick counters.

import { GUARD, TILE } from './config.js';
import { SOLID } from './levels.js';

export const ST_PATROL = 0;
export const ST_SUSPICIOUS = 1;
export const ST_CHASE = 2;
export const ST_RETURN = 3;

export function tileAt(map, tx, ty) {
  if (tx < 0 || ty < 0 || ty >= map.length || tx >= map[0].length) return '#';
  return map[ty][tx];
}

export function isSolid(map, tx, ty) {
  return SOLID.has(tileAt(map, tx, ty));
}

/** Line of sight between two points: blocked when the segment crosses a solid tile. */
export function lineOfSight(map, x0, y0, x1, y1) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 8));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    if (isSolid(map, Math.floor(x / TILE), Math.floor(y / TILE))) return false;
  }
  return true;
}

/** True when the point is inside the guard's cone (range + half-angle + line of sight). */
export function canSee(guard, map, px, py) {
  const dx = px - guard.x;
  const dy = py - guard.y;
  const dist = Math.hypot(dx, dy);
  const range = guard.butcher ? GUARD.butcherVisionRange : GUARD.visionRange;
  if (dist > range) return false;
  if (dist > 24) {
    let diff = Math.atan2(dy, dx) - guard.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > GUARD.visionHalfAngle) return false;
  }
  return lineOfSight(map, guard.x, guard.y, px, py);
}

export function createGuard(def) {
  const [wx, wy] = def.waypoints[0];
  const [nx, ny] = def.waypoints[1 % def.waypoints.length];
  return {
    x: wx * TILE + TILE / 2,
    y: wy * TILE + TILE / 2,
    angle: Math.atan2(ny - wy, nx - wx),
    waypoints: def.waypoints,
    wpIndex: 1 % def.waypoints.length,
    state: ST_PATROL,
    butcher: !!def.butcher,
    targetX: 0,
    targetY: 0,
    lookTimer: 0,
    loseTimer: 0,
    baseAngle: 0,
  };
}

function moveToward(guard, map, tx, ty, speedPerTick) {
  const dx = tx - guard.x;
  const dy = ty - guard.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return true;
  guard.angle = Math.atan2(dy, dx);
  const step = Math.min(dist, speedPerTick);
  // Axis-separated movement so a guard slides along walls instead of sticking.
  const nx = guard.x + Math.cos(guard.angle) * step;
  if (!isSolid(map, Math.floor(nx / TILE), Math.floor(guard.y / TILE))) guard.x = nx;
  const ny = guard.y + Math.sin(guard.angle) * step;
  if (!isSolid(map, Math.floor(guard.x / TILE), Math.floor(ny / TILE))) guard.y = ny;
  return dist <= speedPerTick + 2;
}

/** Send a guard to investigate a point (noise or a glimpse). Chase is never downgraded. */
export function alertGuard(guard, x, y) {
  if (guard.state === ST_CHASE) return;
  guard.state = ST_SUSPICIOUS;
  guard.targetX = x;
  guard.targetY = y;
  guard.lookTimer = 0;
}

/**
 * Advance one guard by one fixed tick. `spotted` is the world's shared spot meter
 * (0..1); this returns the guard's contribution handled by the caller in world.js.
 */
export function updateGuard(guard, map, player, seesPlayer) {
  const dt = 1 / 60;
  if (seesPlayer) {
    guard.state = ST_CHASE;
    guard.loseTimer = 0;
    guard.targetX = player.x;
    guard.targetY = player.y;
  }
  if (guard.state === ST_PATROL) {
    const [wx, wy] = guard.waypoints[guard.wpIndex];
    if (moveToward(guard, map, wx * TILE + TILE / 2, wy * TILE + TILE / 2, GUARD.patrolSpeed * dt)) {
      guard.wpIndex = (guard.wpIndex + 1) % guard.waypoints.length;
    }
  } else if (guard.state === ST_SUSPICIOUS) {
    if (guard.lookTimer > 0) {
      guard.lookTimer -= 1;
      guard.angle = guard.baseAngle + Math.sin(guard.lookTimer / 18) * 1.1;
      if (guard.lookTimer === 0) guard.state = ST_RETURN;
    } else if (moveToward(guard, map, guard.targetX, guard.targetY, GUARD.investigateSpeed * dt)) {
      guard.lookTimer = GUARD.lookTicks;
      guard.baseAngle = guard.angle;
    }
  } else if (guard.state === ST_CHASE) {
    if (!seesPlayer) {
      guard.loseTimer += 1;
      if (guard.loseTimer > GUARD.loseSightTicks) {
        guard.state = ST_SUSPICIOUS;
        guard.lookTimer = GUARD.lookTicks;
        guard.baseAngle = guard.angle;
        guard.loseTimer = 0;
      }
    }
    const speed = guard.butcher ? GUARD.butcherChaseSpeed : GUARD.chaseSpeed;
    moveToward(guard, map, guard.targetX, guard.targetY, speed * dt);
  } else { // ST_RETURN: rejoin the loop at the nearest waypoint
    let best = 0;
    let bestDist = Infinity;
    guard.waypoints.forEach(([wx, wy], i) => {
      const d = Math.hypot(wx * TILE + TILE / 2 - guard.x, wy * TILE + TILE / 2 - guard.y);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    const [wx, wy] = guard.waypoints[best];
    if (moveToward(guard, map, wx * TILE + TILE / 2, wy * TILE + TILE / 2, GUARD.returnSpeed * dt)) {
      guard.wpIndex = (best + 1) % guard.waypoints.length;
      guard.state = ST_PATROL;
    }
  }
}
