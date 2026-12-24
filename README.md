# afterlight-city-that-moves

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/unaykuhy/afterlight-city-that-moves/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/unaykuhy/afterlight-city-that-moves/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**AFTERLIGHT — The City That Moves.** A complete original open world game in
the browser: six distinct districts (Old Harbor, Neon Bazaar, Clockwork
Heights, Ironworks, Verdant Basin, Beacon Point), 78 unique handcrafted-PBR
buildings with no visible clones, 30 neighbours with their own faces, clothes
and work, 8 landmarks, a canal crossed by bridges and boats, and a great
lighthouse dark for thirty years. Play Kai, the courier: cross the city on
foot, by electric scooter, delivery van and harbor boat; wake three
generators, finish five chapters and eight side quests, gather 65 keepsakes,
shop, save, and bring the beacon back to life — then keep roaming.

Everything is procedural and offline: canvas-painted weathered textures,
seeded unique architecture, articulated people, day/night, rain, and a
procedural Web Audio score. No network requests, no external assets.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8793/ in a desktop browser.

Controls: WASD move · mouse camera · Shift sprint · Space jump ·
E interact · F ride vehicle · M map · Tab quest log · Esc pause.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
