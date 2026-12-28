# Cars: guidelines for the generator

Cars are built by code in `web/src/cargen/`, not downloaded. What to build next is in
`VEHICLE_PLAN.md`. The showroom is `http://localhost:5178/showroom`.
Quality target: the three.js `webgl_materials_car` demo, at a cost a street full of cars can bear.

## Brands

Inspired by real makers, never copies: our own names, badges, grilles and lamp shapes. No real
logos, model names, or a shape traced from one real car.

| Brand | Flavour | Family look | Models |
|---|---|---|---|
| Varro | Italian sports | low wedge nose, blade lamps, twin round tail lamps, star or twin-spoke wheels | Stradale, Aurelia, Tempesta |
| Stahlberg | German luxury | tall shield grille with upright slats, chrome belt line, fine multi-spoke wheels | Kanzler, Bastion, Falke |
| Kaido | Japanese everyday | thin grille, angled lamps, tidy and rounded | Sora, Meridian, Atlas, Civet, Tacho |
| Brannock | American muscle and work | wide or huge grille, square shoulders, fat spokes or steel wheels | Hellion, Outrider, Sentinel, Hauler, Transit, Dustdevil, Parkway, Rubble, Marshal |
| Solace | Electric | no grille, one light bar at the back, glass roof, flat wheel discs | Arc, Volt, Volt Rocket |
| Hoshino | Japanese performance | star badge, wide low intakes | Raijin, Sol |
| Mirabel | French and Italian small cars | laurel badge, round friendly lamps | Cinq |
| Ashcombe | British luxury | winged badge, tall bright grille | Sovereign, Moorland |
| Norrvik | Swedish estates | bolt badge, plain square shoulders | Birk |

A new model belongs to a brand and keeps its family look. A brand can have any number of models.

## Adding one: reference first

1. Find a true side view (Wikimedia Commons, `intitle:side <model>`). View it, don't download it.
2. Add the sheet to `MODELS` in `brands.js` and the photo URL to `PHOTOS` in `traces.js`.
3. In the showroom, `await showroom.ref(id)` shows the photo under a ruler. Read the hubs, deck
   line, glass points and doors off the screenshot into `TRACES`, with the real car's
   `[length, front overhang, height]` as `real`: lens perspective shortens the overhangs.
4. Check with `await showroom.ref(id, undefined, 0.6)`, which lays the model over the photo.

`trace.js` turns the points into sheet fields, so the traced numbers below win over hand ones.

## Proportions

- Use the real length, width, height and wheelbase of the class. Wheels are what make a car look
  right: radius 0.31 m (hatchback) to 0.41 m (pickup), tyre top about level with the bonnet line.
- `front` is the overhang ahead of the front axle: about 0.9 m, more for mid-engine and buses.
- `deck` is the bonnet and boot line seen from the side. `glass` places the windscreen foot
  (`cowl`), its top (`header`), the top and foot of the rear window (`rear`, `tail`).
- The windscreen should rake: `header - cowl` at least 0.11 of the length, except vans and buses.
- `width` (roof width over body width): 0.6 sports, 0.7 saloon, 0.85 and up for boxes.

## What every car has

Paint with clear coat; tinted glass with a cabin behind it (seats, dash, wheel); arches with a
wheel well; rims, tyres with grooves, brake discs and calipers; head, tail and brake lamps;
grille or intake; mirrors, handles, door seams; a maker's badge, model name and number plate; a
soft shadow on the road; a driver's door that opens.

## Budgets

| | Near (under 35 m) | Far |
|---|---|---|
| Triangles | 24k to 28k (bus 40k) | 3.5k to 5k |
| Draws | about 11 (paint, glass, detail, badges, 4 wheels, two shadows) | 4 |

Everything that is not paint, glass or a badge goes in the one `detail` mesh: colour, roughness,
metalness and glow are stored per vertex. Geometry is built once per model and shared; only the
paint material differs between two cars of a model. Glass is plain transparency: three's
`transmission` draws the scene twice and is not worth it here.

The game builds with `lite: true` (the showroom does not) and builds all models at load. Near
meshes cast no shadow: the far shape does it for them, unseen.

## The car editor

`CarWorks.customize(rig, options)` takes the keys of `data/vehicle_customization.json`, the same
catalogue the Godot game uses; `editor.js` is the panel. Anything bolted on is built in `build.js`
under `extras`, and a rim is repainted by giving its vertices glow code 5.

## Sheet fields for the unusual ones

`soft` (colour of a folding cloth top, built into the `roof` leaf), `fins`, `whitewall`, `scissor`
(doors that swing up), `slides` (van side doors, set by the builder), `tricks` (special features).
Wheel styles: star, twin, multi, muscle, ten, mesh, five, blade, truck, cap, steel, aero. `FLEET`
gives a model a livery (police, taxi, patrol, ambulance, icecream). In lite builds use `bevelBox`
(44 triangles) for a rounded box.

`seats` in the template says where people sit: `roof` is the lining over the driver, `y` the hips.
Under a low roof they sit lower, further forward and lie back; `occupants.js` solves the arms to the
wheel. After changing a roof or belt line, check that the head stays about 2 cm under the lining.

`AROUND.town` (what paint mirrors along the horizon) follows the number of streets near the player.

## Special features

`src/tricks.js`: `TRICKS` names them, a model lists its own in `tricks`. **F** is the first keyed
one, **X** the second; the rest work by themselves. They act through `car.tune`, multipliers read in
`cars.js`, so handling stays in one place. Autopilot follows `game.gps.route`: lights, queues, bends,
ramps, backing off and going round parked cars, and a U-turn in several goes on a narrow road.

### The Volt Rocket

A car with thrusters, `rocket` in `cargen/brands.js`. Its own sheet fields: `fold` (sharp creases instead of a blown
body: `band`, `crease`, `spine`), `gold` (nozzle metal), `yoke` (no round wheel), `rocket: true` (nozzles from
`cargen/rocket.js`, the bottle where the front passenger would sit), rim `disc`, `price` (what the phone asks for it).
`weight: 0` keeps a model out of traffic.

- Tricks: `thrust` (F, with S for reverse thrust), `lift` (X hops, held it climbs), `fans` (grip on the road only).
- `src/thrusters.js`: `Flight` is stepped from `Car.drive`, `Plumes` is the look and sound. One bottle feeds all of it.
- `src/finds.js`: cars left at one kerb to be come across. Add a place with `finds.add({ kind, x, z, from, to })`.
- Test on a raised interstate too: at that speed the map must stream ahead, and traffic must stay on its own deck.

## Handling

`drive` per model: `mass` (tonnes), `power` (m/s² from rest), `top` (m/s), `grip` (in g),
`wheels` (`fwd`, `rwd`, `awd`), `brake` (m/s²). Sports cars grip 1.15 and up; trucks under 0.95.
