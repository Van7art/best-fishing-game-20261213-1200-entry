# Coral Cove Angler — design notes

Variant C of the best-fishing-game entry: bright tropical midday. Where a
moody dawn or neon night version would lean on atmosphere, this one bets on
saturation and legibility — a turquoise cutaway cove that reads instantly at
thumbnail size, with the water, the line, the fish, the counted catch and the
log/shop all visible in every staged screenshot.

## The scene

The frame is a side cutaway. Above the waterline: sky gradient, sun with halo,
drifting trade-wind clouds, distant green islands, a sailboat, gulls, and on
the left a palm island with a striped-awning market stall (crates of fish,
hand-painted MARKET sign) and a wooden dock. Below it: water grading from
turquoise shallows to deep blue, slanting light rays, coral heads (branching,
fan and brain shapes), swaying seaweed, rocks, shells, starfish, caustic
dapples on the sand, rising bubbles, ambient reef fish and a sea turtle
cruising the deep background. Everything is painted from canvas paths; no
images, fonts or audio files ship with the game.

The angler stands on the dock with a straw hat, leaning into the fight; the
rod bends with tension and the line is drawn from the true rod tip (one shared
function feeds both painter and simulation) to bobber, hook or fish mouth.

## The loop

Twelve casts and five minutes of daylight per day. Aim (mouse or arrows) picks
a landing spot in one of three zones — Reef Shallows, Coral Garden, Blue
Drop-off — each with its own species mix. Hold-and-release charges cast power;
releasing in the green band lands on the rings, outside it the error grows.
The bobber splashes, the hook sinks to the fish's cruising depth, and the
player watches the actual species that rolled swim in and circle the bait,
nibbling (bobber dips, soft plips) before the bite: a red exclamation and a
~0.9 s hook window. Pressing early scares it off; hesitating loses it.

The reel fight is the heart: hold to gain line while tension climbs, release
to let it fall. Green tension reels fastest; yellow is risky; red snaps the
line; near-zero for too long lets the fish slip the hook. Fish run in bursts
that spike tension, harder for stronger species, so the player pulses the
reel. A progress bar shows the fish closing on the dock while it thrashes at
the surface throwing spray.

Landing a fish increments the caught counter, rolls weight (skewed small, so
trophies feel earned), value from price-per-kilo, a shiny chance worth triple,
adds coins and day worth, writes the catch into the log panel (species
thumbnail, name, weight, value, running day worth), and shows a catch card
with rarity ribbon and stars. Three stall quests pay coin bonuses. The shop
sells four five-level upgrade tracks — rod (reel speed), line (tension rise),
bait (bite speed and rarity luck), lure (rarity and shiny chance) — bought
with the day's earnings, so a good morning funds a legendary afternoon. The
day ends at sundown or when casts run out, with a summary, top-three catches
and a persistent best day.

## Species and economy

Fourteen species, five rarities. Zone weights gate what can bite where (no
legendaries in the shallows at any luck), while bait/lure luck inflates rarer
weights inside the zone. Prices run from 60 coins/kg for sardines to 420 for
the Golden Mahi-Mahi, so a 6 kg mahi (~2,700 coins) transforms a day but
fights at 1.85× strength. Starting purse is 40 coins; first upgrades cost
70–110, reachable after two or three ordinary fish, which teaches the shop
early. Quest bonuses (120/150/200) smooth bad luck.

## Rendering and legibility choices

- HUD is a solid top bar with five big stat pills — CAUGHT, COINS, DAY WORTH,
  CASTS LEFT, DAYLIGHT — so the counted catch and the day's value are readable
  in every frame, plus Shop/Log/Pause/Mute buttons.
- The catch log lives bottom-left whenever it has entries (and always in the
  shop and on the catch card), keeping the running day worth on screen.
- Fish are one parametric painter: body proportions from shape, markings from
  pattern, colours from the species row, beating tail, fluttering pectoral
  fin, shiny glow. The hooked fish is drawn large (up to ~320 px) at the
  surface so the cover shot is unmistakably a fish on a line.
- Meters are labelled in words ("LINE TENSION — hold to reel, release to
  ease"), zoned green/yellow/red, with a percentage progress bar beneath.
- Screenshot staging (`?shot=cover|cast|catch|shop`) seeds a real mid-day
  state — genuine log entries whose values sum to the day worth, gear bought
  with the earnings, quests in progress — and freezes the clock, so each
  frame is a true gameplay state: cover mid-reel with a legendary on the line,
  cast with a tang circling the bait, catch card with the log updated, shop
  with prices, pips and day worth beside the log.

## Audio

All synthesized: filtered-noise surf with a breathing gain LFO, two-note gull
cries, cast whoosh, splashes, nibble plips, a two-tone bite alarm, reel
clicks while holding, strain creaks in the red, line snap, coin and
rarity-scaled catch jingles, quest fanfare. Context starts on first input;
M mutes.

## Structure

Classic scripts sharing one `CCA` namespace (works from `file://`, no modules,
no network): `rng.js` (seeded mulberry32 + maths), `world.js` (species,
zones, shop, quests), `audio.js`, `render.js` (scenery, fish painter, HUD,
panels), `main.js` (state machine and simulation), `input.js` (keyboard,
mouse, touch unified into press/release). Deterministic via `?seed=`.
