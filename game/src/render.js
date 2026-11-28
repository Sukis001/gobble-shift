// Canvas drawing: the tile farm, code-drawn turkey and farmer sprites, guard vision
// cones clipped by walls, the HUD, and the title / paused / caught / escaped screens.
// Everything is shapes and the autumn palette from config.js — no image assets.

import {
  BTN_RESTART, BTN_START, COLS, FONT, GUARD, HUD_H, PALETTE as P, ROWS, TILE, VIEW_H, VIEW_W,
} from './config.js';
import { isSolid } from './guards.js';
import { SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { ST_CHASE, ST_SUSPICIOUS } from './guards.js';

export { SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE };

const CORN_TICKS_MAX = 46; // matches CORN.noiseTicks in config.js

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  function tilePx(tx, ty) {
    return { x: tx * TILE, y: HUD_H + ty * TILE };
  }

  function drawTile(c, tx, ty, tick, row) {
    const { x, y } = tilePx(tx, ty);
    // Base floor with a checker so the ground reads at a glance.
    ctx.fillStyle = (tx + ty) % 2 === 0 ? P.floorA : P.floorB;
    ctx.fillRect(x, y, TILE, TILE);
    if (c === 'G') {
      ctx.fillStyle = P.gravel;
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = P.gravelDot;
      ctx.fillRect(x + 7, y + 9, 4, 3);
      ctx.fillRect(x + 19, y + 20, 4, 3);
      ctx.fillRect(x + 22, y + 6, 3, 3);
    } else if (c === '#') {
      ctx.fillStyle = P.wall;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = P.wallTop;
      ctx.fillRect(x, y, TILE, 7);
      ctx.fillRect(x + 3, y + 14, TILE - 6, 3);
    } else if (c === 'H') {
      ctx.fillStyle = P.hay;
      ctx.fillRect(x + 2, y + 5, TILE - 4, TILE - 10);
      ctx.strokeStyle = P.hayDark;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 5, TILE - 4, TILE - 10);
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 16);
      ctx.lineTo(x + TILE - 2, y + 16);
      ctx.stroke();
    } else if (c === 'C') {
      ctx.fillStyle = P.crate;
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = P.crateDark;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + TILE - 2, y + TILE - 2);
      ctx.moveTo(x + TILE - 2, y + 2);
      ctx.lineTo(x + 2, y + TILE - 2);
      ctx.stroke();
    } else if (c === 'F') {
      ctx.fillStyle = P.fence;
      ctx.fillRect(x + 3, y + 4, 5, TILE - 8);
      ctx.fillRect(x + TILE - 8, y + 4, 5, TILE - 8);
      ctx.fillRect(x, y + 9, TILE, 5);
      ctx.fillRect(x, y + 20, TILE, 5);
    } else if (c === 'O') {
      ctx.fillStyle = P.oven;
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      const pulse = 0.6 + 0.4 * Math.sin(tick / 9 + tx * 1.7 + ty);
      ctx.fillStyle = P.ovenGlow;
      ctx.globalAlpha = pulse;
      ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);
      ctx.fillStyle = P.ovenGlow2;
      ctx.fillRect(x + 11, y + 11, TILE - 22, TILE - 22);
      ctx.globalAlpha = 1;
    } else if (c === 'E') {
      ctx.fillStyle = P.exit;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = P.exitDark;
      ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
      // One EXIT label per gate, centred across its run of exit tiles.
      if (row[tx - 1] !== 'E') {
        let run = 1;
        while (row[tx + run] === 'E') run += 1;
        ctx.fillStyle = P.text;
        ctx.font = `bold 15px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('EXIT', x + (run * TILE) / 2, y + 21);
      }
    }
  }

  function drawCone(state, g) {
    const range = g.butcher ? GUARD.butcherVisionRange : GUARD.visionRange;
    const alert = g.state === ST_CHASE || state.spot >= 1;
    ctx.fillStyle = alert ? P.coneAlert : P.coneCalm;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y + HUD_H);
    const steps = 14;
    for (let i = 0; i <= steps; i += 1) {
      const a = g.angle - GUARD.visionHalfAngle + (2 * GUARD.visionHalfAngle * i) / steps;
      let d = range;
      for (let r = 12; r < range; r += 12) {
        const px = g.x + Math.cos(a) * r;
        const py = g.y + Math.sin(a) * r;
        if (isSolid(state.map, Math.floor(px / TILE), Math.floor(py / TILE))) { d = r - 6; break; }
      }
      ctx.lineTo(g.x + Math.cos(a) * d, g.y + HUD_H + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawTurkey(x, y, angle, tick, small) {
    const s = small ? 0.72 : 1;
    ctx.save();
    ctx.translate(x, y + HUD_H);
    ctx.rotate(angle);
    // Tail fan behind the body.
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.34);
      ctx.fillStyle = P.tail[Math.abs(i) % P.tail.length];
      ctx.beginPath();
      ctx.ellipse(-13 * s, 0, 10 * s, 4.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = P.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 * s, 9.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(-2 * s, 0, 7 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, beak, wattle, eye.
    ctx.fillStyle = P.head;
    ctx.beginPath();
    ctx.arc(12 * s, 0, 5.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.beak;
    ctx.beginPath();
    ctx.moveTo(16 * s, -2 * s);
    ctx.lineTo(21 * s, 0);
    ctx.lineTo(16 * s, 2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = P.wattle;
    ctx.beginPath();
    ctx.arc(14.5 * s, 3.4 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.arc(13.4 * s, -1.6 * s, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
    // A little step wobble while moving comes from the tick, not the clock.
    void tick;
    ctx.restore();
  }

  function drawGuard(g, tick) {
    ctx.save();
    ctx.translate(g.x, g.y + HUD_H);
    // Body faces the view direction.
    ctx.fillStyle = g.butcher ? P.butcherBody : P.farmerBody;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    if (g.butcher) {
      ctx.fillStyle = P.butcherApron;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = P.farmerSkin;
    ctx.beginPath();
    ctx.arc(0, 0, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(g.angle);
    if (g.butcher) {
      // The carving knife, pointing the way he looks.
      ctx.fillStyle = '#d7dce2';
      ctx.fillRect(6, -1.6, 13, 3.2);
      ctx.fillStyle = P.crateDark;
      ctx.fillRect(2, -2, 5, 4);
    } else {
      // Straw hat brim.
      ctx.fillStyle = P.farmerHat;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.6, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // State marker: ? when suspicious, ! when chasing.
    if (g.state === ST_SUSPICIOUS || g.state === ST_CHASE) {
      ctx.fillStyle = g.state === ST_CHASE ? P.danger : P.key;
      ctx.font = `bold 17px ${FONT}`;
      ctx.textAlign = 'center';
      const bob = Math.sin(tick / 6) * 1.5;
      ctx.fillText(g.state === ST_CHASE ? '!' : '?', g.x, g.y + HUD_H - 15 + bob);
    }
  }

  function drawWorld(state) {
    ctx.fillStyle = P.backdrop;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let ty = 0; ty < ROWS; ty += 1) {
      for (let tx = 0; tx < COLS; tx += 1) drawTile(state.map[ty][tx], tx, ty, state.tick, state.map[ty]);
    }
    // Keys.
    for (const k of state.keys) {
      if (k.taken) continue;
      const bob = Math.sin(state.tick / 10 + k.x) * 2;
      ctx.save();
      ctx.translate(k.x, k.y + HUD_H + bob);
      ctx.rotate(-0.6);
      ctx.strokeStyle = P.key;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(-4, 0, 4.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(7, 0);
      ctx.lineTo(7, 4);
      ctx.moveTo(10, 0);
      ctx.lineTo(10, 5);
      ctx.stroke();
      ctx.restore();
    }
    // Cages (a freed cage stands open and empty).
    for (const cage of state.cages) {
      const { x, y } = tilePx(cage.tx, cage.ty);
      if (!cage.freed) drawTurkey(x + TILE / 2, cage.ty * TILE + TILE / 2, Math.PI / 2, state.tick, true);
      ctx.strokeStyle = P.cage;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 5 + i * 8, y + 3);
        ctx.lineTo(x + 5 + i * 8, y + TILE - 3);
        ctx.stroke();
      }
      ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
      if (cage.freed) {
        ctx.fillStyle = P.good;
        ctx.font = `bold 10px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('OPEN', x + TILE / 2, y + TILE - 5);
      }
    }
    // Cones under the actors.
    for (const g of state.guards) drawCone(state, g);
    // Corn noise point.
    if (state.noise) {
      const r = 8 + (CORN_TICKS_MAX - state.noise.ticks) % 18;
      ctx.strokeStyle = P.corn;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(state.noise.x, state.noise.y + HUD_H, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = P.corn;
      ctx.beginPath();
      ctx.ellipse(state.noise.x, state.noise.y + HUD_H, 5, 3.4, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Freed turkeys on their run out.
    for (const r of state.runners) drawTurkey(r.x, r.y, r.angle, state.tick, true);
    // Guards, then the player (blinking during the respawn grace).
    for (const g of state.guards) drawGuard(g, state.tick);
    const p = state.player;
    if (!(p.grace > 0 && Math.floor(state.tick / 6) % 2 === 0)) {
      drawTurkey(p.x, p.y, p.angle, state.tick, false);
    }
    if (p.sneak && p.moving) {
      ctx.fillStyle = P.muted;
      ctx.font = `11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('sneaking…', p.x, p.y + HUD_H - 18);
    }
  }

  function drawHUD(state) {
    ctx.fillStyle = P.hud;
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
    ctx.fillStyle = P.hudEdge;
    ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
    ctx.fillStyle = P.text;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Score ${state.score}`, 16, 27);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = P.muted;
    ctx.fillText(state.levelName, 16, 50);
    // Lives as little turkey heads.
    ctx.fillStyle = P.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('Lives', 250, 27);
    for (let i = 0; i < state.lives; i += 1) {
      ctx.fillStyle = P.head;
      ctx.beginPath();
      ctx.arc(306 + i * 24, 21, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.wattle;
      ctx.beginPath();
      ctx.arc(310 + i * 24, 26, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = state.hasKey ? P.key : P.muted;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(state.hasKey ? 'KEY: held' : 'KEY: —', 420, 27);
    ctx.fillStyle = P.corn;
    ctx.beginPath();
    ctx.ellipse(428, 45, 6, 4, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(`corn × ${state.kernels}`, 442, 50);
    ctx.fillStyle = P.text;
    ctx.fillText(`Rescued ${state.rescued}`, 540, 27);
    ctx.fillStyle = P.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(state.hasKey ? 'Exit is OPEN — run!' : 'Find the key, then reach the EXIT', 540, 50);
    // Spotted meter.
    ctx.fillStyle = P.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('SPOTTED', 800, 22);
    ctx.fillStyle = '#1c1005';
    ctx.fillRect(800, 30, 144, 13);
    ctx.fillStyle = state.spot >= 1 ? P.danger : state.spot > 0.4 ? '#ff9a3c' : P.key;
    ctx.fillRect(802, 32, 140 * state.spot, 9);
    ctx.strokeStyle = P.hudEdge;
    ctx.strokeRect(800, 30, 144, 13);
  }

  function panel(title, lines, button, buttonLabel) {
    ctx.fillStyle = 'rgba(20,10,2,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = P.panel;
    ctx.fillRect(VIEW_W / 2 - 330, 120, 660, 500);
    ctx.strokeStyle = P.panelEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(VIEW_W / 2 - 330, 120, 660, 500);
    ctx.fillStyle = P.text;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_W / 2, 190);
    ctx.font = `17px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillStyle = line.color || P.text;
      ctx.fillText(line.text ?? line, VIEW_W / 2, 238 + i * 27);
    });
    if (button) {
      ctx.fillStyle = P.exit;
      ctx.fillRect(button.x, button.y, button.w, button.h);
      ctx.strokeStyle = P.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(button.x, button.y, button.w, button.h);
      ctx.fillStyle = P.text;
      ctx.font = `bold 21px ${FONT}`;
      ctx.fillText(buttonLabel, button.x + button.w / 2, button.y + 35);
    }
  }

  function draw(state, screen) {
    drawWorld(state);
    drawHUD(state);
    if (screen === SCREEN_TITLE) {
      panel('GOBBLE SHIFT', [
        { text: 'The Great Turkey Escape', color: P.muted },
        '',
        'Sneak past the farmers, grab the key, free your friends',
        'and reach the EXIT before you become Thanksgiving dinner!',
        '',
        'Move: WASD / Arrow keys      Sneak (silent): hold SHIFT',
        'Toss a corn kernel: SPACE      Open a cage: E (stand next to it)',
        'Pause: P      Restart level: R',
        '',
        'Full speed on gravel is noisy. Ovens are deadly.',
        'Watch the SPOTTED meter — if it fills, they chase!',
      ], BTN_START, '▶  START');
    } else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['The farmers wait. So does dinner.', '', 'Press P or Enter to keep sneaking.'], null, '');
    } else if (screen === SCREEN_CAUGHT) {
      panel('CAUGHT!', [
        { text: 'The turkey has been caught…', color: P.danger },
        '',
        `Final score: ${state.score}`,
        `Turkeys rescued: ${state.rescued} this level`,
        '',
        'Press R or click below to try the great escape again.',
      ], BTN_RESTART, '↻  TRY AGAIN');
    } else if (screen === SCREEN_ESCAPED) {
      panel('ESCAPED!', [
        { text: 'You out-sneaked the whole farm. No dinner tonight!', color: P.good },
        '',
        `Final score: ${state.score}`,
        ...state.breakdown.map((b) => ({ text: b, color: P.muted })),
        '',
        'Press R or click below to run it again for a better score.',
      ], BTN_RESTART, '↻  PLAY AGAIN');
    }
  }

  return { draw };
}
