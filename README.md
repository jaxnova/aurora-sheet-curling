# aurora-sheet-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/jaxnova/aurora-sheet-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/jaxnova/aurora-sheet-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Aurora Sheet Curling is an original, complete curling game that plays offline
in a desktop browser from static files — a broadcast-style match under the
aurora: glossy granite stones, a deliverer in the hack, two sweepers working
the brush trail, a house-cam inset, shot-stone tracking, slow-motion
finishes, delivery replays, shot grading with streaks, crowd cheers and an
AI skip that calls the game.

## Run it

```sh
node serve.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t2tzencz&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

## About the game

You are Red against the Yellow skip AI (or press `T` for two players on one
sheet). Four ends, eight stones per team per end, hammer to the team that did
not score, extra end if tied.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.

- **Mouse / ← →** aim · **wheel / W S** weight · **Q / E** curl handle
- **1 / 2 / 3** draw, guard and take-out weight presets
- **SPACE / THROW** deliver the stone
- **Hold SPACE or mouse while it slides: sweep!** Sweeping carries the stone
  farther and straightens the curl; hold **← / →** while sweeping to bend
  the line. The brush trail shows where the sweepers worked.
- **V** replay the last delivery · **D** AI difficulty (club / pro / champion)
- **T** mode (vs AI / 2P) · **R** restart · **M** mute · **H** help

While you aim, the dotted line predicts the delivery — ghost stone where it
would rest, a red burst where it would make contact — the house cam shows
who holds shot, and the skip calls the tactic. Counting stones wear gold
rings and the shot stone wears the crown. The finish slows down inside the
house so you can watch the last curl; big hits shake the sheet, great shots
build a streak, and every end ends in confetti.

Stones slide, curl late as they slow, collide with take-out physics, and can
be removed past the back line or for a hog-line violation. Only the team with
the shot stone scores — one point per stone in the house beating the rival's
best. The scoreboard tracks every end, the hammer and stones remaining.

## Layout

- `game/` — the playable static game (`index.html`, `style.css`, `src/`)
  - `src/config.js` sheet geometry and tuning
  - `src/physics.js` friction, curl, sweeping, collisions, scoring
  - `src/ai.js` the skip AI: draw / guard / take-out calls
  - `src/render.js` sheet, house, stones, brush trail, scoreboard
  - `src/audio.js` generated ice, clack and chime sounds
  - `src/main.js` turns, ends, hammer, input, main loop
- `screenshots/` — four real browser captures (sweep, aim, house, final)
- `main.ts` — Node 22 hand-in entrypoint: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the make.fun kit library, copied unchanged

## Hand-in check (local)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
