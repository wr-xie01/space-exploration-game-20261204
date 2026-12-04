# Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wr-xie01/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wr-xie01/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original 2D top-down space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). It plays offline in a desktop browser from its own static files — plain ES modules and canvas 2D, no libraries, no network requests, no build step.

## The mission

You fly a survey ship across a 3600×2400 star chart. Eight uncharted worlds wait out there — Ember the lava world, Tidepool the ocean world, Verdant, Frostbite, Rust, the ringed gas giant Gale, Hollow and the crystal world Aurora. Fly within range of a planet and scan it to log its data. Survey all eight to complete the mission.

Fuel is the real boss: thrust burns it, scans cost it. Refuel at Meridian Station or Wayfarer Depot (dock slow and close), or skim Gale's atmosphere to scoop fuel. Asteroid belts drift across the chart — a hit costs 12 hull. Run out of hull, or drift 30 seconds with no fuel and no station in reach, and the mission ends.

## Controls

- **← → / A D** — turn
- **↑ / W** — thrust (burns fuel)
- **↓ / S** — retro-brake
- **E** or **click a planet** — scan it (2.5 s, must stay in range)
- **Click empty space** — set a nav marker
- **P / Esc** — pause · **R** — restart · **Enter** — launch

## Play it

Serve `game/` locally and open it in a desktop browser:

```sh
node serve.ts   # http://localhost:8080
```

Or open `game/index.html` through any static file server. The HUD shows fuel, hull, data, surveyed count, mission time and the nearest planet; the right-side panel logs every discovery; the minimap shows the whole chart, your ship and the planets still to survey.

## Files

- `game/` — the playable game (`index.html` + `src/*.js`)
- `screenshots/` — real renders of the game's own code
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's vendored library, unchanged
- `shots.json` — the four screenshot scenes (`cover`, `travel`, `scan`, `complete`)
