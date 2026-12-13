# best-fishing-game-20261213-1200-entry

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Van7art/best-fishing-game-20261213-1200-entry/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Van7art/best-fishing-game-20261213-1200-entry/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

# Coral Cove Angler

A bright tropical fishing game in the browser. You fish from a palm-island dock
over a turquoise coral cove — cutaway style, so you watch the reef below the
surface while you cast from above it. Twelve casts before sundown: aim into the
shallows, the coral garden or the deep blue drop-off, hook what bites, fight it
on a tension line, and sell every counted, weighed and logged catch at the
market stall to buy better gear for the next cast.

![A Golden Mahi-Mahi on the line](screenshots/1-cover.jpg)

## How to play

1. **Cast** — aim with the mouse or arrow keys, then hold Space and release it
   in the green zone of the power meter to land the bobber on the rings.
   Deeper water (further right) hides rarer, stronger, pricier fish.
2. **Hook** — watch the fish circle your bait. When it bites, a red **!**
   flashes: press Space or click instantly. Too early scares it; too late and
   it spits the hook.
3. **Reel** — hold Space (or the mouse) to gain line, release to ease off.
   Keep the tension meter in the green: red snaps the line, slack lets the
   fish slip away, and a running fish spikes the tension.
4. **Sell & upgrade** — every catch is counted in the HUD, weighed, valued and
   written into the catch log, and its coins land in your pocket. Spend them
   at the market stall (**B**) on rod, line, bait and lure upgrades, chase the
   three stall quests, and make the day's worth as big as you can before the
   daylight or your twelve casts run out.

## Controls

| Input | Action |
| --- | --- |
| Mouse move / ← → | Aim the cast |
| Hold & release Space / mouse | Charge and cast |
| Space / click at the bite | Hook the fish |
| Hold / release Space or mouse | Reel in / ease the tension |
| B | Market stall (shop) |
| 1–4 | Buy upgrade while in the shop |
| L | Toggle catch log |
| H | Help |
| P | Pause |
| M | Mute |
| R | Restart the day |
| Esc | Close shop / help / pause |

Touch works too: tap and hold to cast and reel, tap to hook.

## Features

- **14 reef species** — from Silver Sardines and Clownfish to the legendary
  Golden Mahi-Mahi and Cove Sunfish — each with its own rarity, weight band,
  price per kilo, cruising depth, fight strength and procedural paint job
  (stripes, bands, spots, spines), plus shiny variants worth triple and
  trophy-size catches.
- **Three fishing zones** with different species mixes, so where you cast is a
  real risk/reward decision.
- **A proper reel fight**: tension meter with green/yellow/red zones, fish
  runs, line snaps and slack escapes, and a reeling-in progress bar.
- **Counted catches and a living log**: HUD counters for fish caught, coins,
  day worth, casts left and daylight; a catch log listing every fish with its
  weight and value and the running day worth; a catch card for each landing.
- **Market stall shop**: four upgrade tracks (rod, line, bait, lure), five
  levels each, every level felt in the hands — faster reeling, forgiving
  tension, quicker bites, rarer fish.
- **Stall quests** with coin bonuses, a sundown summary with your top three
  catches, and a best-day record kept in `localStorage`.
- **A living cove**: swaying palms, a striped market awning, sailboat, gulls,
  sea turtle, ambient reef fish, coral heads, light rays, bubbles, splash
  particles and floating coin text — all drawn procedurally on one canvas.
- **Synthesized audio**: surf ambience, gulls, casts, splashes, nibbles, the
  bite alarm, reel clicks, strain, snaps, coin and catch jingles — WebAudio
  only, no audio files.
- **Deterministic**: `?seed=` reproduces a day exactly; `?shot=cover|cast|catch|shop`
  stages the frozen scenes used for the screenshots.

## Run it

No build step and no dependencies. Either open `game/index.html` directly in a
browser, or serve it:

```sh
node serve.ts          # http://localhost:8080
```

To produce the make.fun submission output (game, screenshots, `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

```
game/index.html     page shell and canvas
game/src/rng.js     seeded RNG and maths helpers
game/src/world.js   species table, zones, shop stock, quests
game/src/audio.js   synthesized WebAudio sounds and ambience
game/src/render.js  all procedural drawing: cove, fish, HUD, log, shop
game/src/main.js    game state, simulation, screenshot staging
game/src/input.js   keyboard, mouse and touch
main.ts             submission entry (copies game/ + screenshots/, writes dossier)
serve.ts            tiny local static server
vendor/             vendored make.fun dossier library
screenshots/        1-cover, 2-cast, 3-catch, 4-shop
```

<sub>Built for the make.fun best-fishing-game bounty · [make.fun](https://make.fun/?ref=4e96xqxt)</sub>
