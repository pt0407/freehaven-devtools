// The city is drawn bigger than life: positions on the ground are stretched and
// buildings raised, while people, cars, doors and windows keep their real size.
// Walls fill themselves, so a wider one has more windows, not fatter ones.
// Set both to 1 for the surveyed city. Plain data: the state map worker reads it.
export const WIDE = 2.4;     // across the ground
export const HIGH = 1.8;     // upward, as more floors of the same height
export const GROW = WIDE / 1.5;   // against the size things were first placed at

export const pair = (p) => { p[0] *= WIDE; p[1] *= WIDE; };
export const spot = (o) => { o.x *= WIDE; o.z *= WIDE; };
export const flat = (list) => { for (let i = 0; i < list.length; i++) list[i] *= WIDE; };
export const raised = (floors) => (floors > 1 ? Math.round(floors * HIGH) : floors);

// the hand-made city's files and the story's places, stretched once as they load
export function stretch({ buildings, streets, chapter }) {
  for (const b of buildings.buildings) {
    b.polygon.forEach(pair);
    b.height *= HIGH;
    b.floors = raised(b.floors);
  }
  buildings.trees.forEach(spot);
  for (const park of buildings.parks) park.polygon.forEach(pair);
  for (const list of Object.values(buildings.street)) list.forEach(pair);

  for (const surface of Object.values(streets.surfaces)) flat(surface.v);
  const curbs = streets.curbs;                       // x, z, x, z, side
  for (let i = 0; i < curbs.length; i++) if (i % 5 < 4) curbs[i] *= WIDE;
  for (const road of streets.roads) { road.points.forEach(pair); road.width *= WIDE; }
  streets.nodes.forEach(pair);
  for (const route of streets.routes) route.points.forEach(pair);
  flat(streets.white);
  flat(streets.yellow);
  for (const key of ['x0', 'z0', 'cell']) streets.map[key] *= WIDE;

  for (const place of Object.values(chapter.places)) pair(place.xz);
}

// expressways: no pavement, no doors, nobody on foot
const FAST = /\b(EXPY|EXPWY|EXPRESSWAY|THRUWAY|TUNNEL|TUNL|RAMP|ENTRANCE|EXIT|ET|BRG|BRIDGE|PKWY|PARKWAY|DRIVE S|FDR|HENRY HUDSON|WEST SIDE HWY|INTERSTATE)\b/;
const SLOW = /\b(OCEAN|EASTERN|BAY|KINGS|MOSHOLU|PELHAM|FT HAMILTON|FORT HAMILTON|HORACE HARDING|LINCOLN|SCHURZ)\b/;
export const fast = (name) => FAST.test((name || '').toUpperCase()) && !SLOW.test((name || '').toUpperCase());
