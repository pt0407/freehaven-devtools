// Which models the building recipes (recipes/buildings.json) come to, and how
// big each is. Plain numbers, the same on every thread: the map workers lay out
// streets with them, build.js makes the models and index.js stands them up.
const roll = (n, k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const pick = (range, r) => (Array.isArray(range) ? range[0] + (range[1] - range[0]) * r : range);

export const DRIVE = 7;        // metres from a front wall to the pavement
export const REGIONS = { NY: 'east', MA: 'east', NE: 'east', CT: 'east', NJ: 'east', PA: 'east', VA: 'east', GA: 'south', NC: 'south', TN: 'south', AL: 'south', LA: 'south', FL: 'sun', IL: 'midwest', OH: 'midwest', MI: 'midwest', WI: 'midwest', MN: 'midwest', MO: 'midwest', KS: 'midwest', TX: 'sun', CO: 'west', MT: 'west', OR: 'west', WA: 'west', CA: 'sun', NV: 'sun' };

const LIKE = { georgia: 'south', lowcountry: 'south', highland: 'south', northflorida: 'south', florida: 'sun', keys: 'sun' };

export class Library {
  constructor(recipes) {
    this.recipes = recipes;
    this.list = [];              // every model, by number
    this.of = {};                // kind -> its models' numbers
    Object.entries(recipes.kinds).forEach(([kind, r], n) => {
      this.of[kind] = [];
      for (let i = 0; i < r.make; i++) {
        const seed = n * 97 + i * 13 + 5, has = (what, k) => roll(seed, k) < (r[what] ?? 0), t = (i + 0.5) / r.make;
        const w = +pick(r.w, t).toFixed(2), d = +pick(r.d, roll(seed, 2)).toFixed(2), floors = Math.round(pick(r.floors, i % 2)), high = r.high || 2.75;
        const garage = has('garage', 5) ? 6.4 : 0, wing = has('wing', 6) ? 5.2 : 0;
        const roof = { ...r.roof, pitch: pick(r.roof.pitch ?? 0, roll(seed, 3)), metal: roll(seed, 4) < (r.roof.metal || 0), clay: !!r.roof.clay };
        const base = r.base ? r.base : r.lot || r.front === 'shop' || r.plan === 'open' ? 0.16 : r.plan === 'strip' ? 0.7 : 0.5, eave = base + floors * high + (roof.type === 'flat' ? 0.7 : 0.25);
        const span = roof.front ? w : d, rise = roof.type === 'flat' ? 0 : roof.type === 'gambrel' ? w * 0.36 : span / 2 * roof.pitch;
        this.of[kind].push(this.list.length);
        this.list.push({ id: this.list.length, kind, i, seed, recipe: r, w, d, floors, high, base, eave, rise, roof, garage, wing, flip: roll(seed, 7) < 0.5,
          chimney: has('chimney', 8), shutters: has('shutters', 9), dormers: has('dormers', 10), skirt: has('skirt', 11), bay: has('bay', 12), stone: has('stone', 13), steeple: has('steeple', 14),
          // the ground it needs: across the front, and back from the street
          wide: w + garage + wing, deep: d, lot: r.lot || 0, party: !!r.party, name: `${kind} ${i + 1}` });
      }
    });
  }

  // one of a mix, by a number from 0 to 1
  choose(zone, region, a, b) {
    const mix = this.recipes.mix[zone][region] || this.recipes.mix[zone][LIKE[region]] || this.recipes.mix[zone].east;
    let all = 0;
    for (const k in mix) all += mix[k];
    let at = a * all;
    for (const k in mix) { at -= mix[k]; if (at <= 0 && this.of[k]) return this.of[k][Math.floor(b * this.of[k].length)]; }
    return 0;
  }

  // the colours one particular copy wears: siding, then which roof and trim
  colours(model, r) {
    const R = this.recipes, w = model.recipe.wall, list = model.recipe.dye || (w === 'brick' ? R.brick : w === 'stucco' ? R.stucco : w === 'log' ? [[132, 96, 66], [112, 82, 60], [146, 112, 82]] : R.siding);
    const roofs = model.recipe.tiles || (model.roof.clay ? R.clay : R.roofs);
    return { wall: list[Math.floor(r * list.length) % list.length], roof: roofs[Math.floor(r * 7919) % roofs.length], accent: (model.recipe.accents || R.accents)[Math.floor(r * 104729) % (model.recipe.accents || R.accents).length] };
  }
}
