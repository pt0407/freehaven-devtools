# Optimisation list

## In the port now

- Facades, shopfronts and roofs in one texture array: one material for all detailed buildings.
- Car bodies and wheels merged into vertex-coloured meshes; cheap glass instead of transmission.
- Instanced street furniture, fire escapes and trees, split by map square.
- State tiles decoded in workers, drawn with `BatchedMesh`, detail by distance.
- Spatial hash for walls; simulation only near the player.
- Reversed depth buffer for long views (three flips `polygonOffset` itself).
- Resolution drops when below 50 fps and rises above 58.

## Next, biggest first

The first two are where the start view's ~900 draws are likely to be; count them before and after.

1. **Cars**: one `InstancedMesh` per model part (GTA-6-Lite does this) or a `BatchedMesh` per kind.
2. **People**: bake clips into a bone texture and instance them; far people get a lighter mesh.
3. **Mesh LODs** made at load with `three/examples/jsm/libs/meshopt_simplifier.module.js`
   (already installed).
4. **Shadows**: `shadowMap.autoUpdate = false`, refresh on movement or every other frame.
5. **Sky**: the 4k HDR is both background and light. Try 1k for lighting. One rough test on a
   busy machine drew the frame in 12.6 ms without sky and environment against 19.1 ms with.
6. **Textures** as KTX2 (ETC1S for colour, UASTC for normals): needs an encoder, so ask to install.
7. `matrixAutoUpdate = false` on everything static; `compileAsync` before showing new materials.

## Choosing techniques

| Need | Use |
|---|---|
| Many copies of one shape | `InstancedMesh` |
| Many different shapes, one material | `BatchedMesh` (per-item culling and sorting on the CPU) |
| Static, never culled separately | merged geometry |
| Thousands of animated people | bone or vertex animation textures |
| GPU culling, indirect draws, compute | `WebGPURenderer` only; a rewrite of custom shaders in TSL |

Stay on `WebGLRenderer` unless profiling shows a compute-shaped problem. Swapping the class alone
is reported (forum, anecdotal) to be slower on scenes with many meshes.

## r188 (21 Dec 2026), from the release notes

- LOD crossfade: `transition`, TSL `lodTransition` / `lodDither` (worth it for tile swaps).
- `compileAsync` rewritten; `GPUTimer` added and `trackTimestamp` deprecated.
- `BatchedMesh` finds free ids faster; raycasts test the bounding sphere first.
- Array textures regenerate mipmaps only for changed layers.
- Multi-bounce AO on `MeshStandardMaterial`: check the look after upgrading.
- `LightProbe` classes deprecated.

## Sources

Read directly:
- https://github.com/mrdoob/three.js/releases
- https://threejs.org/docs/pages/BatchedMesh.html
- https://www.utsubo.com/blog/threejs-best-practices-100-tips (third party, written for r186)
- https://github.com/majidmanzarpour/threejs-game-skills (MIT; workflow prompts, not an API reference)

Seen as search results only:
- https://github.com/cloudai-x/threejs-skills
- https://www.utsubo.com/blog/webgpu-threejs-migration-guide
- https://discourse.threejs.org/t/why-webgpurenderer-performance-significantly-lower-than-webglrenderer/77629
- https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928
- https://www.npmjs.com/package/@gltf-transform/cli

The three.js manual page on WebGPURenderer returned 404 on 2026-12-24; check the docs again before
deciding to migrate.

## Second pass, 2026-12-24 (before the overhaul)

Decisions, with what they rest on:

- **Stay on `WebGLRenderer`.** Forum and benchmark reports have `WebGPURenderer` several times slower
  with many separate meshes (issue #30560, an M1 Pro report, an r187 test on M3 Max). This game has
  800+ draws. Revisit only after people and cars are instanced.
- **r188 is not needed.** Its new tools (GPUTimer, LOD crossfade helpers) are for node materials.
- **Post effects go in Ultra only.** GTAO is the dearest of them; bloom starts at half resolution;
  EffectComposer with MSAA samples is reported costly, so antialias with SMAA/FXAA there.
- **AgX vs ACES** is taste: AgX keeps hues and is flatter, ACES is punchier and dulls bright colour.
- **Cascaded shadows** (`addons/csm`) work by `onBeforeCompile`, which the facades and state tiles
  already use; wrapping both is needed before adding it.
- **Decals** (`DecalGeometry`) are a snapshot: they do not follow a skinned body. Ground and walls
  only; keep a capped ring of them.
- **Dismemberment**: no three.js addon. Split the skinned geometry by each vertex's main bone and
  cap the hole.

Also read: https://github.com/mrdoob/three.js/releases/tag/r188 ,
https://github.com/mrdoob/three.js/issues/30560 , https://ics.media/en/entry/250501/ ,
https://threejs.org/docs/pages/GTAOPass.html , https://threejs.org/docs/pages/DecalGeometry.html

## Measured here: a BatchedMesh is not free (2026-12-26)

- On this Mac a multi-draw is played back one piece at a time. About 1,100 pieces in view cost
  ~5 ms; the same things at a quarter of the triangles, or an eighth of the pixels, cost the same.
  Count `mesh._multiDrawCount`, not only `renderer.info.render.calls`.
- So join what is far off. `web/src/forge/shelf.js` merges everything past 44 m into one piece per
  40 m square (crops: 24 m, at every distance), written straight into the batch's buffers.
  2,092 things in Miami went from ~5 ms to ~0.3 ms.
- `setGeometryAt` also clears all the reserved room that is left over, which is slow for big slots.
  `Store.join` writes the arrays and `_geometryInfo` itself (private to three 0.187: check it when
  upgrading), with a first-fit allocator in place of fixed slot sizes.
- To compare two states on a busy Mac, swap between them every few frames and compare the fastest
  5 % and 20 % of each, not the averages.

## The speed pass, 2026-12-27: what caused the drops, and what stopped them

Measured with the same autopilot drive in New York, old and new version. Processor work per frame
fell and the long frames mostly went. **The graphics chip's cost per frame did not change**: about
20 ms at best at 1875 x 1062 in both versions (Ultra about 27 ms), so 120 fps is not reached.
That is the next thing to work on, and it is per-pixel cost.

**Shaders built mid-game were the worst stalls.** On Metal the first draw of every pairing of
program, vertex layout, target format and blending stops the picture, even after `compileAsync`.
- `src/rehearse.js` draws one speck of everything while loading. Anything new that is not in the
  scene at the start needs a `samples()` that hands it one: see `state.js`, `elevated.js`,
  `giga/bridges.js`, `homes/index.js`, `homes/furniture.js`, all joined in `main.js` `#samples()`.
- The layout must match exactly: number type, items per corner, normalised or not, interleaved or
  not, instanced or batched, tinted or not. An instance colour added later is another shader, so
  set it when the mesh is made.
- Four at a time, with a fence between. All at once under load ran past the browser's graphics
  watchdog and killed the graphics process of the whole app.
- Never hide a light for a side render of the main scene. It changes the light count, and every lit
  material looks its shader up again.
- three has one shared depth material for shadows; `shadows.js` gives each kind of caster its own,
  or variants turn up at random.
- `renderer.info.programs.push` is overridden so built shaders are kept when a room is left.

**Long single steps.** Anything that can wait is a generator run by `pace.js`.
- `field.js` draws the overhead height picture in parts of about 200,000 triangles, not 1.8 M at once.
- `spans.js` builds bridges and joins their roads to the map a piece at a time.
- `bounds.js` replaces three's bounding box and sphere with a straight pass over the numbers:
  18 ms to 4 ms for 130,000 corners.

**Memory** (8 GB Mac, often in swap): `settled()` and `once()` drop the copy in memory once it is on
the chip; `pack_skins.py` and `packed.js` shrink crowd textures. Normals are 4 bytes, not 3.

**Measuring here**
- Roblox or Chrome in front moves every clock reading several times over. Run old and new back to
  back, and look at `uptime` and swap each time.
- A slow frame spread evenly over every system is the Mac pausing. One system standing out is ours.
- The screen is 60 Hz: 120 fps can be timed on it but not seen.
- After a jump across the map, wait for the tiles before looking or counting.
- To test on a raised road, set the car's height: `floorAt(x, z)` alone gives the street below.
