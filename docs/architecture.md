# Architecture

## What GTA-6-Lite does

[bhavani2-c/GTA-6-Lite](https://github.com/bhavani2-c/GTA-6-Lite) (MIT), "Ocean Drive": plain
ES modules on three 0.187.0 and WebGL 2, bundled by esbuild into one 14 MB `index.html`.
Read from its source on 2026-12-24; it was not run.

| Part | How it works |
|---|---|
| World | 4 avenues by 6 cross streets (624 m) that repeats north to south; rows are moved around the player. All built at start-up. |
| Layout | `layout.js` is the one source for streets, ground height, collision boxes and place names, shared by drawing, physics and AI. |
| Static art | Made in code from boxes, cylinders and canvas textures; a `Batch` class turns them into one `InstancedMesh` per shape and material per block. |
| Traffic | Cars are plain data following parametric routes. Each frame the instance matrices are rewritten for those within 133 m. |
| People | Simulated cheaply everywhere, animated only nearby. Instanced, with bone matrices in a float data texture and a far mesh. |
| Police | Grid A* over the whole map (1 m for cars, 0.5 m on foot), replanned about 3 times a second. |
| Light | Environment probe baked once; shadow map re-rendered on a timer (`autoUpdate = false`); one custom post pass; resolution adapts. |
| Physics | Own code: substepped car model, circle against boxes. |

**Worth taking:** data separate from drawing; instances rewritten from data; bone-texture crowds;
shadow updates on demand; a baked probe; one layout module; far-away things that think less; tests
of the world logic in Node.

**Do not take when scaling up:** the single-file build; building the whole world at start; a
repeating map; collision loops over every box; a grid A* over the whole map.

## Ours, and why it scales further

Real map, two layers in the same coordinates (metres, x east, z south, origin East Village):

1. **Hand-made square** (`world.js`), |x|, |z| <= 700 m: photo facades, shopfronts, street furniture,
   people, traffic.
2. **State** (`state.js` + `state-worker.js`): the tiles `tools/city_pipeline/state_build.py` writes.

| | Near | Far |
|---|---|---|
| Square | 2 km, within 1.1 km | 16 km, within 9 km |
| Buildings | all; past 520 m only those over 15 m, boxed | tall ones, boxed |
| Draws | one `BatchedMesh` (36 pieces, LOD by `setGeometryIdAt`) plus ground | one `BatchedMesh` of 64 cells plus ground |
| Collision | walls added within 150 m, dropped past 220 m | none |

A far cell hides (`setVisibleAt`) when its near square has loaded. One tile is uploaded per frame.
Vertices are relative to the tile centre, which keeps float precision far from the origin.

Measured on the 8 GB Mac, 2026-12-24: the aerial view held 78,355 streamed buildings at 447 draw
calls and 1.7M triangles.

## The country's roads, exits and routes (2026-12-26)

Data is baked into `data/giga/` by scripts in `web/tools/`. After any change to the roads run, in order:
`giga.mjs` (new land and roads only) -> `giga-links.mjs` -> `giga-exits.mjs` -> `giga-decks.mjs`
(raises interstates over city streets; always after exits); for the city's streets or river bridges `spans.mjs` -> `gps-city.mjs`. Each takes a few seconds.

| Part | File |
|---|---|
| City's ends out to the country, the outer roads SR 110 and SR 120 | `tools/giga-links.mjs` (also moves some county roads in `giga.json`, once) |
| Which crossings get a bridge and ramps, and every place to turn | `tools/giga-exits.mjs` -> `exits.json`, `meets.json` |
| Drawing them | `src/giga/junctions.js`, `src/giga/bridges.js`; river bridges `src/spans.js` |
| Finding a way (A* by time, in worker 1) | `src/giga/gps.js`, asked through `state.ask` |
| Following it, the turn box, re-routing | `src/gps.js` |
| Skip-drive, coach, flight | `src/trip.js` |

- Never end several roads on one point of an interstate: that is a level junction with fast traffic
  head on. End them on an outer road that crosses it square, over 800 m from the next crossing.
- `along()` in the exits tool must walk a set distance, not a set number of points: some roads have a
  point every 40 m, others every kilometre.
- A car standing across a lane is as wide as it is long: `fleet.#rail` widens it, or traffic drives into it.
- During a roadside shot the world loads round the player, not the camera: keep his car within about
  250 m of the lens or the rails and trees there are dropped.

## Not built yet, in the order to build it

1. **Traffic and people outside the square.** Tiles outside the city carry road lines; city tiles
   only carry a painted road map, so the tile builder should also write city centre lines. Add
   edges to `Nav` per tile and remove them with the tile.
2. **Street-level detail outside**: shopfronts, fire escapes, trees and street objects
   (`data/state/objects/` already holds positions).
3. **Path search** with a binary heap, limited to loaded tiles.
4. **Missions** on the same job system as `jobs.js`, with places read from data.
5. **A distant water and terrain pass**, since far ground is 250 m between height samples.

## Files added by the speed pass (2026-12-27)

| File | Job |
|---|---|
| `pace.js` | frame budget; runs long jobs as generators; `once` and `settled` free memory after upload |
| `rehearse.js` | builds every shader at load, a few at a time |
| `shadows.js` | keeps the shadows of still things between frames; fixed depth materials |
| `field.js` | overhead height picture and the light reaching the ground, drawn in parts |
| `tree.js` | skips placing hidden branches of the scene |
| `sharp.js` | automatic resolution |
| `packed.js`, `tools/pack_skins.py` | smaller crowd textures |
| `bounds.js` | fast bounding boxes and spheres |

### A state built in full (Georgia is the pattern)

`src/giga/states/georgia.js` holds the whole state as short tables, written from knowledge, no downloads:
rivers, reservoirs, islands, swamp, domes, cities with their real street names, about 500 towns, interstates
by the places they pass. `tools/giga.mjs` replaces the invented towns and roads of that state with them.

- Bake: `sh tools/georgia.sh` from `web/` (about 2 minutes; it keeps the other states). Then redraw the map picture:
  `node tools/giga-picture.mjs map.rgb 1`, `python3 -E tools/giga-map.py map.rgb ../data/giga/land.bin map.jpg`,
  copy to `data/giga/map.jpg`.
- Looks by region (`towns.region()`): `georgia`, `lowcountry` (within 42 km of the sea), `highland`. They choose the
  houses (`recipes/buildings.json`, `mix`), trees (`climate.south` in `tile.js`), crops (`giga/crops.js`) and yard things (`forge/place.js`).
- Special plans: Savannah's wards and squares (`kind: 'ward'`), courthouse squares (town sort `s`), Helen's alpine shops,
  docks (`QUAYS` in `place.js`), tidal grass along rivers (`land.js`).
- Traps: a map square on the state line is the state's if any of it is; wild woods must be cleared under towers and
  squares (`cover` in `tile.js`); a road joining a town's main street must drop the points it passes on the way in,
  or it doubles back on itself.

### Landmarks (stadiums, capitols, airports)

Every state starts from its list. `src/giga/states/georgia-sights.js` answers a checklist for each big city (stadium,
arena, airport, capitol, university, museum, main park, towers, convention center, station, mall) with a real place,
real size and an invented name, or says that the city has none. `node tools/landmarks.mjs` from `web/` fails on a gap
and bakes `data/giga/sights.json`.

| File | Job |
|---|---|
| `giga/sights.js` | the land each one takes, kept clear of streets and buildings (`towns.js`, `tile.js`) |
| `sights/index.js` | near and far models, walls, floors, footpaths, head count (`busy`) |
| `sights/kit.js`, `material.js`, `signs.js` | what models are made of: `prism`, `quad`, `steps`, `rail`, `floors`, `sign` |
| `sights/stadium.js`, `arena.js`, `airport.js` ... | one generator for each type; size, colours and names come from the list |
| `sights/strolls.js` | where people walk in each type; `up` is the height of an upstairs path |

- Look at one alone: `http://127.0.0.1:5178/sights?id=stahlberg&night=1&far=1`.
- A place he can climb needs a `floor`, `rail`s at its edges, and walls beside its steps, or he ends up underneath.
- Test on foot (street, gate, inside, upstairs), by day and night, near and from the skyline.

### Raised interstates

- `tools/giga-decks.mjs` bakes the heights. Run it after `giga-exits.mjs`, and `giga-names.mjs` after it. Where two cross in a
  town, one climbs 7.3 m over the other (`passes`). At a fork they stay level: lifting one arm there walls it off.
- Nothing tall may stand under a deck: ask `world.roofed(x, z, y, room)` before placing a pole, lamp or wire.
- Walkers pass their own height to `world.floorAt(x, z, y, own)`, or they pop up onto the deck beside the player.
- Traffic asks `world.along(x, z, fx, fz)`, which picks the deck that runs its way.

## Light and picture (2026-12-29)

`light/` and the driving model started as open-city-streets by Rami Maalouf (MIT). Keep the
`LICENSE.txt` in both folders.

1. `look.js` sets the hour and weather and says where everything that moves by itself stands.
2. The scene is drawn in plain light at a share of the screen's size, a little shifted each frame.
3. `light/picture.js` adds up about seven frames. For each sample it works out where that place was
   one frame ago: from the camera, or from the box it lies in (`light/motion.js`).
4. Then dark corners, glow, exposure and colour.

What keeps it sharp while moving:

- Boxes for cars, riders, the far crowd, and the limbs of the player and the five nearest people.
- The past counts for little where something else stood a frame ago.
- A distant surface that has not moved keeps its past, or thin lines on the road break into dots.
- Rooms behind glass write how much farther off they are than the pane into alpha (1 + share).
- 90 km from the map's zero, 32-bit places jump by about a centimetre. `near.js` and `project_vertex` in
  `shade.js` measure from a round spot near the eye. Materials with their own vertex code must keep
  `#include <project_vertex>`.

## Driving (2026-12-29)

`drive/chassis.js` has gears, weight shift, tyre grip and a handbrake. `fit()` turns a car's catalogue
figures (`drive` in `cargen/brands.js`) and its class (`FEEL` in `cars.js`) into one. The player, police,
loose cars and traffic within about 70 m use it; farther traffic runs on rails. `Car.follow` steers for
a point on the lane. `node testkit/drive.mjs` in the tools repository tries every car.

## Prisons (2026-12-29)

`prison(tier, seed)` in `prison/plan.js` gives a plan for `buildMap` in `maps.js`. There are five levels of
security, each with its own size, buildings, guards and one or more ways out of six (`ROUTES`). The same number is
always the same prison. `prison/sentence.js` works out level, days and bail from what he did. See one at `/prison`.
