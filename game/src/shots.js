// Deterministic screenshot scenes behind ?shot=title|play|rescue|end (with &seed=N).
// Each scene is built from a fresh world by running the real fixed-tick simulation with
// a scripted input programme, then freezing at a fixed tick — the same seed always
// produces the same frame, because the world has no clock or unseeded randomness.

import { TILE } from './config.js';
import { ACT_INTERACT, ACT_TOSS } from './input.js';
import { SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const IDLE = { x: 0, y: 0, sneak: false };

/** Run `ticks` fixed steps of the real game with a constant input. */
function run(world, ticks, move, actions = 0) {
  for (let i = 0; i < ticks; i += 1) world.stepPlay(move, i === 0 ? actions : 0);
}

/**
 * Stage the named scene on `world` and return the screen to draw.
 * 'start' is accepted as an alias for 'title' (the kit's shots.json uses it).
 */
export function stageShot(name, world) {
  const { state } = world;
  world.resetGame();

  if (name === 'play') {
    state.screen = SCREEN_PLAY;
    // A mid-action L1 moment: the turkey runs right along the farmyard, tosses a corn
    // kernel to pull the farmer away, then sneaks up toward the key while his back is
    // turned and his vision cone sweeps the yard.
    run(world, 55, { x: 1, y: 0, sneak: false });
    run(world, 1, IDLE, ACT_TOSS);
    run(world, 70, { x: 1, y: -1, sneak: false });
    run(world, 60, { x: 0, y: -1, sneak: true });
    return SCREEN_PLAY;
  }

  if (name === 'rescue') {
    // Later level (the Barn & Coops): staged at a cage door — the turkey has just
    // opened it and the freed bird is bolting for the map edge while a farmer patrols.
    world.loadLevel(1);
    state.screen = SCREEN_PLAY;
    const cage = state.cages[0];
    state.player.x = cage.tx * TILE + TILE / 2;
    state.player.y = (cage.ty + 1) * TILE + TILE / 2;
    state.player.grace = 0;
    run(world, 1, IDLE, ACT_INTERACT);
    run(world, 22, { x: 1, y: 0, sneak: true }); // freed bird still mid-bolt at the freeze
    return SCREEN_PLAY;
  }

  if (name === 'end') {
    // The escaped screen, with the score breakdown a real winning run produces.
    state.screen = SCREEN_ESCAPED;
    state.score = 1240;
    state.rescued = 2;
    state.breakdown = [
      'Level 1 — The Farmyard: exit 200 + time 84 + stealth 100',
      'Level 2 — The Barn & Coops: exit 200 + time 56',
      'Level 3 — The Farmhouse Kitchen: exit 200 + time 40',
    ];
    state.tick = 240;
    return SCREEN_ESCAPED;
  }

  // title (and any unknown name)
  state.screen = SCREEN_TITLE;
  state.tick = 180;
  return SCREEN_TITLE;
}
