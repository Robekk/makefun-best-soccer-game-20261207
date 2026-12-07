# Harbor Lights Cup — Harbor Lanterns vs Ember Rovers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Robekk/makefun-best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Robekk/makefun-best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

A complete 2D soccer game for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600): a 90-minute derby at Lantern Park between two invented clubs — the **Harbor Lanterns** (teal) and the **Ember Rovers** (orange) — played in a desktop browser from static files, no network, no build step.

## How to play

Serve `game/` with any static server and open `game/index.html`:

```sh
node serve.ts
# then open http://localhost:8080
```

- **WASD / Arrow keys** — move the ringed player
- **SPACE** — pass to the best teammate
- **Hold J or hold the mouse button** — charge a shot (it rises and lobs); release to shoot, aim with the mouse
- **SHIFT** — sprint (drains stamina; it recovers when you jog)
- **ENTER** — kick off / play again, **P** — pause, **M** — mute

## What is in the game

- A full match that can end: 90-minute clock, scoreboard, full-time screen with scorers and a restart
- Passing that travels, charged shots that rise, stamina that rewards shaping a move over chasing the ball
- AI teammates that hold a shape and offer lanes, pressing opponents, a goalkeeper that tracks the ball and dives at close shots
- A crowd that reacts — a cheer wave sweeps the stands when the ball crosses the line — plus synthesized WebAudio sound: kicks, whistle, crowd roar, a goal jingle and a quiet harbour bassline (no audio files)
- Original names, art, sounds and music throughout

## Layout

- `game/index.html` — the page; `game/src/` — one file per job (`pitch.js`, `ball-physics.js`, `players-ai.js`, `input.js`, `scoreboard.js`, `crowd.js`, `audio.js`, `config.js`, `random.js`, `main.js`)
- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code: kick-off, live play, a goal, full time
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](./LICENSE).
