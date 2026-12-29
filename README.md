# Freehaven dev tools

The makers and viewers behind [Freehaven](https://github.com/pt0407/freehaven), an open world game in three.js. People, objects, cars, buildings, prisons and landmarks are drawn by code; each tool shows one kind of them by itself, away from the game.

## Start

Needs Node 20 or newer.

```bash
npm install
npm run assets
npm start
```

`npm run assets` fetches people, cloths and textures (about 230 MB) from the game's public repository. Then open http://127.0.0.1:5180.

| Page | What it does |
|---|---|
| `/studio` | People doing things by hand: eating, drinking, an arrest. Play it, slow it, step through it, measure whether fingers touch |
| `/showroom` | Cars, with doors, paint, wheels and a far model |
| `/forge` | Furniture, shop fittings, street objects and plants |
| `/workbench` | Houses and buildings from recipes. Saving a recipe remakes them at once |
| `/glimpse?show=diner,books` | The rooms seen through lit windows |
| `/sights?id=stahlberg` | One landmark by itself |
| `/bench?job=cook` | Jobs played by hand: cashier, cook, barista, pizza, sales, mechanic, nurse |
| `/prison?tier=3&seed=12` | The prison maker. Five levels of security, a new layout for every number, with the top cut off to look inside |

`node testkit/drive.mjs` tries every car on the driving model: time to 60 mph, top speed, stopping and turning.

| Folder | What is in it |
|---|---|
| `src/` | The generators and the pages, the same files the game uses |
| `src/light/`, `src/look.js`, `src/sky.js`, `src/shade.js` | The game's lighting. It has no page of its own: read and change it here, see it in the game |
| `src/drive/`, `src/cars.js` | The driving model, and the cars that use it |
| `testkit/` | Drives the running game from a script and takes pictures of it; tries the cars |
| `pipeline/` | The scripts that make the map, bake textures and build the public site. They need the full game checkout with its map data, so here they are for reading |
| `tools/assets/` | Search, grade and prepare free models from public libraries |
| `docs/` | How the game is built, how cars are made, how it is kept fast |

Working on it with an AI: point it at [AGENTS.md](AGENTS.md).

This repository is made from the game's own checkout. A change made here has to be copied back there to reach the game.

## Credits

- People: Microsoft Rocketbox Avatar Library, MIT, Copyright (c) 2020 Microsoft
- Sky, cloths and surfaces: [Poly Haven](https://polyhaven.com), CC0
- Map files fetched into `giga/`: derived from OpenStreetMap, (c) OpenStreetMap contributors, ODbL 1.0
- Lighting (`src/light/`) and driving (`src/drive/`): adapted from [open-city-streets](https://github.com/rami-maalouf/open-city-streets), MIT, Copyright (c) 2026 Rami Maalouf. The licence is in both folders
- three.js and Jolt Physics, MIT, fetched by npm

Everything fetched by `npm run assets` is credited in full in the game's [CREDITS.md](https://github.com/pt0407/freehaven/blob/main/CREDITS.md).
