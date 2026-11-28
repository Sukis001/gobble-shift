# gobble-shift

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/sukis001/gobble-shift/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/sukis001/gobble-shift/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**GOBBLE SHIFT: The Great Turkey Escape** — a 2D top-down stealth puzzle game. You are a turkey escaping the farm before Thanksgiving dinner: sneak past the farmers' patrols, toss corn to draw them away, grab the gate key, free your caged friends, dodge the ovens, and reach the exit across 3 handcrafted levels. Deterministic patrols, no network, no dependencies — the whole game is static files under `game/`.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand the entry in: writes out/game, out/screenshots, out/dossier.json
node serve.ts                                          # or play it: serves game/ at http://localhost:8080
```

Controls: Arrow keys / WASD move · Shift sneak (silent) · Space toss corn (noise distraction) · E open a cage · R restart · P pause.

---

<sub>Entered on [make.fun](https://make.fun/?ref=bzpb6v4f&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
