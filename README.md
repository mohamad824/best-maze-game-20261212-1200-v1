# 🔔 EMBERWICK — The Bell Below

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/mohamad824/best-maze-game-20261212-1200-v1/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/mohamad824/best-maze-game-20261212-1200-v1/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)

You are the lantern-keeper of a flooded bell-foundry. Five procedural maze
stages stand between you and dawn: **Cinder Court, Flooded Nave, Gearworks,
Glass Deep,** and **The Bell Below** — where **THE WARDEN OF THE BELL** waits.
Find each stage's keys, open the glowing Bell Gate, and escape before the tide
timer empties or the hunters take your last heart.

## How to play

Open `game/index.html` in any browser — it plays fully offline, no install.

- **WASD / arrows** — move (your chalk trail marks the way; the minimap fills as you explore)
- **Mouse click** — throw a flare: reveals the map there, stuns hunters, wounds the Warden
- **Shift** — dash (watch the DASH READY indicator)
- **E** — break a cracked gold wall: a shortcut that costs tide time and draws hunters
- **P** pause · **M** mute · **Enter** start · **R** play again

## Features

- **A maze you can see, a way out worth finding** — lantern light + fog of war,
  a labelled minimap that fills cell by cell, and a pulsing Bell Gate EXIT
  that stays locked until you hold every key.
- **Timed and counted** — big tide TIMER, SCORE, CHAIN ×N multiplier for shard
  streaks (broken by damage), stage counter, keys / shards / flares / hearts.
- **Harder for a reason** — stages grow, loops shrink, keys multiply, one-way
  tide gates force route planning, dead ends hide ambushes *and* shard caches.
- **Tools that change the route** — chalk trail, flares, dash, breakable
  cracked walls, and a draft of 1-of-3 from **14 named relics** between stages.
- **Named hunters** — Silt Hound, Bell Wraith, Gear Spider, all pathfinding
  through the maze toward you, each with its own temperament.
- **A three-phase final boss** — the Warden patrols and summons, then slams
  gates shut, then floods whole rows in an enrage. HP bar + phase in the HUD.
- **Feel** — instant acceleration, wall-slide, bump feedback, dead-end lantern
  flicker with a chalk warning, screen shake, particles, synthesized WebAudio
  sound (no audio files), and a graded VICTORY screen (S/A/B/C).

Source is split into single-job modules under `game/src/`:
`maze-generation`, `player-movement`, `hunter-ai`, `fog-and-map`,
`tools-and-relics`, `boss-warden`, `hud-and-screens`, `render-world`,
`audio-synth`, `main-game-loop`.
