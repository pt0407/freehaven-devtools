# Guide for coding agents

These tools make and show the models and animations of Freehaven, an open world game in three.js 0.187 (WebGL 2, reversed depth buffer, plain ES modules, no bundler). Read this first, then the file you are changing.

## Rules

1. **Realism is the aim.** Real sizes in metres, rounded edges, wear and grain. No low-poly look.
2. **No real brands.** Invented names that recall the real thing. Places and streets may be real.
3. **Look at what you made.** Open its page, take a picture, compare it with a photo of the real object. A script that runs is not proof that it looks right.
4. **Real sizes first.** Look up the measurements before drawing.
5. **Few draw calls.** One made object is one mesh. Many copies are batched or instanced, never one draw each.
6. **Free models only with the owner's yes**, and only CC0 or CC BY. Prefer making things in code.
7. Do not upgrade three.js: shaders are patched by name and depend on this version.

Units are metres. +x east, +z south, +y up. Yaw is `atan2(forward.x, forward.z)`. In a car's own space x is left and z is ahead.

## Acts: people using their hands (`src/acts/`, page `/studio`)

An act is a generator. It yields waits, and hands reach real objects by inverse kinematics.

| File | What it holds |
|---|---|
| `clay.js` | `Clay` draws small objects: `box, ball, rod, spin, tube, skin, label, sheet`. `LOOKS` are its materials. All share one shader, and a bite shows the inside |
| `items.js` | `KINDS`, every object that can be held: `make(c)`, `shape` for the fingers to close on, `grips`. `PRINT` is the printing |
| `kit.js` | Work objects: phone, cuffs, notebook, pen. Add more with `addKinds({...})` |
| `body.js` | `Hand` and `Body`: arms, fingers, where the head looks |
| `face.js` | Mouth, chewing, blinking, speech |
| `act.js` | `Act`: `go, turn, play, hold, to, take, swap, put, carry, offer, free, rest, toMouth, look, lean, say, mark, join` |
| `scenes.js`, `custody.js` | The acts themselves, and `ACTS`, the list the studio shows |

A new object:

```js
addKinds({
  spatula: {
    name: 'Spatula',
    make(c) {
      c.box(0.08, 0.0015, 0.1, LOOKS.steel, [0, 0, 0.2]);
      c.box(0.02, 0.003, 0.08, LOOKS.steel, [0, 0.002, 0.12]);
      c.rod(0.009, 0.009, 0.16, LOOKS.black, [0, 0, 0], [Math.PI / 2, 0, 0]);
    },
    shape: [{ rod: [[0, 0, -0.08], [0, 0, 0.08]], r: 0.009 }],
    grips: { main: { on: [0, 0, -0.02], thumb: [0, 0, 1], fingers: [-1, 0, 0], thumbL: [0, 0, 1], fingersL: [1, 0, 0], r: 0.009, over: [0.8, 0.6] } },
  },
});
```

`on` is where the hand takes it, `thumb` and `fingers` are the ways the thumb and the fingers point, in the object's own space; the `L` pair is for the left hand. `shape` parts are boxes (`box`, `half`) or rods (`rod`, `r`), and fingers close until they touch them.

A new act, added to `ACTS` as `present: { name: 'Present', play: present }`:

```js
export function* present(a) {
  const tool = new Item('spatula');
  a.world.scene.add(tool.object);
  a.body.attach('R', tool, tool.grips.main);
  a.look(tool.object);
  yield a.carry('R', [0.35, 0.12, -0.15], 0.5, { turn: Math.PI });
  yield 1;
  yield a.hold('L', [0.3, -0.25, 0.05], [0, 1, 0.1], [0, 0, 1], 0.4);
  yield 1;
  tool.dispose();
  a.rest();
}
```

- Places are measured from the chest: `[ahead, right, up]` in metres. Left of him is negative.
- Directions are `[right, up, ahead]`. `hold` takes the way the fingers point, then the way the palm faces.
- `carry` keeps the object's +z towards the person, as food is held; `turn: Math.PI` points it away, as a tool is held. `tilt` tips it down.
- Yield a number to wait that many seconds, a function called with `dt` until it returns true, or an array of these to do together.

Check it in the page's console:

```js
await studio.sheet([0.5, 1, 1.5, 2], { act: 'eat', item: 'burger', who: 'male_adult_07', view: 'hands', cols: 2 })
await studio.measure({ act: 'eat', item: 'burger' })
```

`sheet` puts moments side by side; views are `front, side, face, hands, shoulder, left, wide, item` or `[[eye],[at]]`. `measure` runs an act through and returns the worst moment: how far a hand fell short (`shortMm`) and how far fingers sank in (`sunkMm`). The burger gives 18 and 11; a new act should do no worse.

## Cars (`src/cargen/`, page `/showroom`)

A model is a sheet of sizes and styles in `brands.js`; `index.js` builds it. `FLEET` lists what drives, with liveries for cabs in `cabs.js`. `traces.js` holds points read off a side photo. Every car must work with the editor, far model, opening doors and damage. In the console: `showroom.show('waylo')`, `showroom.set({ open: true, turn: 120, far: true })`. More in `docs/cars.md`.

## Objects (`src/forge/`, page `/forge`)

`kinds/*.js` hold one maker per object: `name: { group, make(f, r, words) }`. `f` draws (`paint, box, rod, lathe, prism, at, text`), `r` is seeded chance so the same number always makes the same one, `words` carries sizes and variants. The page's menu lists every group.

## Buildings (`src/homes/`, page `/workbench`)

`recipes/buildings.json` holds one recipe per kind. Edit it in the page and save, or edit the file: an open page remakes the models either way.

## Landmarks (`src/sights/`, page `/sights?id=…`)

One file per type, exporting `function* name(k)`. `k` is the `Kit` in `kit.js`: `prism, box, lathe, skin, rod, truss, steps, front, item, sign, letters`. Yield between big parts so the game does not stall. Measure u east, y up, v south from the middle of the site. Places and names come from `giga/sights.json`.

## Rooms behind windows (`src/glimpse/`, page `/glimpse?show=name`)

`rooms.js` holds `ROOMS`, furnished with the forge's objects. They are drawn once and seen through glass as pictures with depth.

## Jobs (`src/work/`, page `/bench?job=id`)

A job in `jobs/` is `{ id, title, room, pay, folk, play }`. `play(b)` is a generator that runs on the `Bench` in `bench.js`, with the mouse as his right hand. Read `jobs/cook.js` first. Objects are in the `kit-*.js` files, rooms in `rooms.js`, and `index.js` lists what is finished. `bench.robot({ slice: 36, most: 900 })` in the console plays a whole shift: call it until `over` is true.

`desk.js`, `paper.js`, `cases.js`, `kit-office.js` and `truss.js` are for office jobs. `jobs/analyst.js` and `jobs/lawyer.js` have never been run.

## Prisons (`src/prison/`, page `/prison?tier=0..4&seed=n`)

`prison(tier, seed)` in `plan.js` returns a plan, and `buildMap` in `src/maps.js` makes it. `TIERS` says what each level has, `ROUTES` the ways out. Check several numbers of each level after a change: buildings turn, mirror and trade places. The game was played through all six ways out; the page only shows the building.

## Driving (`src/drive/chassis.js`)

`fit(drive, feel, body)` makes a car from its figures in `cargen/brands.js` and its class in `FEEL` (`cars.js`). `chassis.step(dt, { steer, pedal, hand }, road)` moves it. Run `node testkit/drive.mjs` after a change: every car should reach its catalogue speed. The player and nearby traffic share this model.

## Lighting (`src/light/`, `shade.js`, `sky.js`, `look.js`)

It can only be seen in the game itself. Before changing it, read "Light and picture" in `docs/architecture.md`. Keep `LICENSE.txt` in `src/light/` and `src/drive/`: both came from open-city-streets (MIT). Take nothing else from there.

## Testing the game itself

`testkit/game.js` drives a running game through `window.game`, and `node testkit/catch.mjs` keeps its pictures in `testkit/shots`. A hidden browser tab stops animation frames, so time is stepped by hand with `kit.run(seconds)`.

- Rule out other causes first: a busy computer can halve the frame rate.
- `kit.cost()` gives milliseconds for the game's step and for the picture. Compare before and after on the same view.
- Turn sound off before automated runs: `localStorage['freehaven.sound'] = '0'`.

## Known traps

- Never put `//` before code on the same line: some lines are long.
- Module workers get no import map: they import three by address (`/vendor/three/build/three.core.js`).
- At most 16 textures in one material. No `flat` varyings: they are slow on Apple chips.
- Do not add or hide real lights in the game's main scene: every shader would compile again.
- Something first seen mid-game must have its shader compiled ahead, or the game stalls when it appears.
