---
name: gta-threejs
description: Build, scale or optimise the three.js GTA-style open world in web/ (streaming the map, traffic, crowds, police, combat, jobs, frame rate on 8 GB Apple silicon). Use for any change to web/src, any "make it bigger / faster / more like GTA" request, or starting a three.js open-world game.
---

# GTA-style open world in three.js

Current as of 2026-12-29. Latest three.js is **r188** (21 Dec 2026); `web/` is on **0.187.0**.
Upgrading downloads a package, so ask first.

- Architecture and how to grow it: [references/architecture.md](references/architecture.md)
- Optimisation list, r188 changes, sources: [references/optimizations.md](references/optimizations.md)

## Where things are

`web/server.mjs` serves `web/` on port 5178 (preview config `freehaven-web`).

| File | Job |
|---|---|
| `main.js` | loading, loop, the rules that join the parts |
| `world.js` | the hand-detailed East Village, collision walls, ground height |
| `state.js`, `state-worker.js` | New York State streamed around it from `data/state/` |
| `nav.js` | street graph: lanes, sidewalks, routes |
| `cars.js`, `people.js` | handling, traffic and car animation; people and crowd |
| `cargen/`, `showroom.js` | the car generator and editor; see [references/cars.md](references/cars.md) |
| `player.js`, `police.js`, `jobs.js` | on foot and camera; wanted level; jobs and style cash |
| `hud.js`, `fx.js`, `audio.js` | overlay and map; particles; sound |
| `arsenal.js`, `wheel.js` | the nine weapons, swings, thrown axes, the finger; weapon wheel |
| `gore.js`, `cuts.js` | wounds painted on skin, blood marks and pools, the 14 cuts, carried limbs |
| `physics.js`, `ragdoll.js`, `injuries.js` | Jolt world; active ragdoll, two-bone reach, get-up; hp, bleeding, limp |
| `guns.js` | spread, recoil, muzzle and shells, crosshair, soft lock, other people's pistols |
| `story.js`, `pickups.js` | Chapter One missions and dialogue; pickups, the shop, street trouble |
| `look.js`, `sky.js` | time of day, weather, and what each picture is drawn with |
| `light/`, `near.js` | the picture added up over frames, sky and clouds, exact places far from zero: see "Light and picture" in architecture.md |
| `shade.js`, `field.js`, `roomlight.js` | one layer of light over every material; lamps and height seen from above; light indoors |
| `drive/chassis.js` | how every car drives, player and AI |
| `prison/`, `ops.js`, `booking.js` | prison maker and escapes; time inside; arrest, charges, bail |
| `crossfire.js`, `bullets.js` | shots that hit bystanders; holes in cars and walls, windscreens |
| `parkour.js` | vaulting, climbing, sliding |
| `work/`, `acts/` | jobs played by hand; people using objects with their hands |
| `boarding.js`, `occupants.js`, `damage.js` | getting in and out; riders; dents and debris |

## Rules

1. **Never serve `assets/private/`.** The server is an allowlist; keep it one.
2. Original names, story and art only. Every download needs the user's yes first.
3. **Measure before and after.** Run `uptime` first: load from other apps moved readings on this
   Mac from 36 to 68 fps in one session.
4. A new kind of thing must not add a draw call per copy. Batch, instance or merge.
5. Anything that grows with the map is streamed, built off the main thread, and dropped when far.
6. Targets: 120 fps normal, 60 fps for a heavy "Ultra" mode. Costly effects go in Ultra only.

## Testing in the Browser pane

`window.game` is the hook. Wait for `game.last` (loading done), then `game.pause(false)`.

- A hidden pane stops `requestAnimationFrame`, so never await it. Stop the loop with
  `game.renderer.setAnimationLoop(null)` and call `game.step(1/60)` yourself, with `game.keys` set.
- Cost: time `step()` and `renderer.render()` separately, and force the GPU to finish with
  `gl.readPixels` of one pixel. Changing `castShadow` recompiles shaders: discard the first run.
- `renderer.info.render.calls` / `.triangles` are steadier than fps.
- Set `game.keep = () => {}` before testing money or jobs, or tests write the player's save.
- Afterwards reload to the menu (silent) or close the tab.

## Traps already hit

- Animate people through `person.move(speed)` / `play(clip)` and `person.tick(dt)`; `halt()` before
  posing by hand. Calling `mixer.update` directly freezes the blend.
- Building a `Person` stalls a frame: take one with `crowd.somebody()`, which reuses the removed.

- Bone edits made after `mixer.update` stick if the clip's value does not change: set from a saved
  pose, never add to it (fingers).
- `SkinnedMesh.bindMatrixInverse` is overwritten every frame with the mesh's current place, measured
  from the spot in `near.js`. To get bone positions in the modelled mesh, invert `bindMatrix` yourself.
- Anything that moves by itself needs a box in `#movers()` (`look.js`), or it leaves a ghost behind it.
- In `light/picture.js`, `w` is one over the distance, not the distance.
- The pages that show one thing by itself run without `shade.js`. A shader that uses something of its
  must also work without it (`#ifndef SH_BEHIND` in `glimpse/index.js`): open `/workbench` after a change.
- Jolt comes from `/vendor/jolt/` (allowlisted `jolt-physics/dist` only); a change to `server.mjs`
  needs the preview server restarted.
- A removed skinned person must `skeleton.dispose()` or its bone texture stays on the card.
- Hair cards from GLTFLoader arrive with `depthWrite = false`. After switching them to `alphaTest`,
  set `depthWrite = true`, or the far side draws over the near.
- Roles and who is met on the pavement: `ROLES`/`MIX` in `people.js`. Someone with a place to be has
  `ped.post` (`life.js`); a pair talking has `ped.chat`. New models go in `people/roles/` (hidden from
  Godot by `.gdignore`), converted by `tools/city_pipeline/convert_people.py`.
- A bare `renderer.info` count resets per pass: `autoReset = false` and reset once a frame.

- Module workers get no import map: import three by URL (`/vendor/three/build/three.core.js`).
- `DataArrayTexture` ignores `flipY`: flip the rows while filling it.
- `onBeforeCompile` (used for facades and windows) will not work under `WebGPURenderer`.
- Bumping `THREE.Color` by another colour: `add(other.clone().multiplyScalar(k))`.
- The East Village street grid is slanted: driving due north runs into buildings.
- Anything that first appears mid-game needs a `samples()` for `rehearse.js`, or it stalls the picture.
- Traffic, parking and people under a bridge: compare heights as well as x and z.
- `game.press('KeyU')` saves settings, so test-only values set in the page get saved with it.
