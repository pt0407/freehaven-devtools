// The city's day: how many are out on foot, on the road and parked at the kerb,
// by the hour, by the day of the week and by what sort of neighbourhood it is.
import { WIDE } from './scale.js';

// midnight first; 1 is as busy as anywhere ever gets
const FEET = {
  home: [.18, .1, .07, .05, .05, .1, .28, .6, .85, .55, .42, .48, .6, .55, .5, .66, .76, .82, .76, .65, .5, .4, .3, .22],
  work: [.07, .04, .03, .03, .04, .08, .2, .55, .95, .8, .55, .7, 1, .95, .6, .56, .68, 1, .82, .5, .3, .2, .13, .09],
  shops: [.12, .07, .05, .03, .03, .05, .1, .24, .42, .6, .8, .92, 1, 1, .94, .95, .98, 1, .95, .85, .66, .46, .3, .18],
  night: [.72, .55, .4, .18, .09, .08, .18, .42, .64, .52, .46, .55, .72, .66, .55, .6, .7, .8, .86, .92, 1, 1, .94, .84],
};
const PARKED = {
  home: [.98, .98, .98, .98, .98, .95, .86, .68, .5, .42, .4, .42, .45, .45, .46, .5, .56, .66, .77, .85, .9, .94, .96, .97],
  work: [.14, .1, .08, .08, .1, .18, .34, .62, .9, .97, .98, .96, .9, .95, .97, .94, .86, .68, .46, .33, .26, .22, .18, .15],
  shops: [.2, .15, .11, .09, .09, .14, .24, .38, .54, .72, .88, .95, .98, .96, .95, .95, .95, .93, .9, .82, .65, .5, .36, .26],
  night: [.9, .84, .78, .72, .7, .68, .66, .6, .5, .46, .48, .54, .6, .6, .62, .66, .72, .82, .9, .96, 1, 1, .98, .95],
};
const ROADS = [.24, .16, .12, .11, .17, .34, .64, .95, 1, .86, .68, .72, .8, .77, .8, .9, 1, 1, .9, .76, .64, .54, .45, .34];
const BUSY_ROADS = { home: .72, work: 1, shops: 1, night: .9 };

// where the neighbourhoods are: [x, z, reach] in surveyed metres
const ZONES = [
  ['work', 45, -3300, 750], ['work', 750, -3300, 800], ['work', -2100, 1900, 800], ['work', 380, 4400, 500],
  ['shops', -160, -2350, 420], ['shops', -800, 850, 450], ['shops', 1100, -3900, 450], ['shops', -310, -1430, 350],
  ['night', 0, 150, 750], ['night', -200, 900, 500], ['night', -1400, -450, 650], ['night', 2000, 2100, 450],
].map(([kind, x, z, r]) => [kind, x * WIDE, z * WIDE, r * WIDE]);

export function district(x, z) {
  let best = 'home', share = 1;
  for (const [kind, zx, zz, r] of ZONES) {
    const far = Math.hypot(x - zx, z - zz) / r;
    if (far < share) { share = far; best = kind; }
  }
  return best;
}

const at = (curve, hour) => {
  const i = Math.floor(hour) % 24, f = hour - Math.floor(hour);
  return curve[i] + (curve[(i + 1) % 24] - curve[i]) * f;
};

// set by giga/frames.js: what sort of place a spot past New York City is
export const abroad = { at: null };

// what is out at a spot at this time of this day
export function levels(x, z, clock) {
  // out in the country it goes by the town and how near its middle he is
  const out = abroad.at?.(x, z), kind = out?.kind || district(x, z), hour = clock.minutes / 60 % 24;
  let feet = at(FEET[kind], hour), parked = at(PARKED[kind], hour), roads = at(ROADS, hour) * BUSY_ROADS[kind];
  if (!clock.workday) {
    // no rush hours: a slow morning, fuller afternoons, a later night
    const late = hour < 4 || hour > 21;
    roads = at(ROADS, (hour + 22) % 24) * 0.8 * BUSY_ROADS[kind];
    if (kind === 'work') { feet *= 0.45; parked *= 0.4; roads *= 0.7; } else if (kind === 'home') {
      feet = at(FEET.home, (hour + 22) % 24);
      parked = Math.max(parked, 0.72);
    } else feet = Math.min(1, feet * (late ? 1.25 : 1.1));
  }
  // past midnight on a Friday or Saturday the going-out streets are still going
  if (kind === 'night' && hour < 4 && (clock.weekday === 4 || clock.weekday === 5 || clock.weekday === 6)) feet = Math.min(1, feet * 1.35);
  if (out) { feet *= out.feet; parked *= out.parked; roads *= out.roads; }
  return { district: kind, hour, feet, parked, roads };
}

// is it open at this hour? `[from, to]`, and `to` may be past midnight
export const isOpen = (hours, hour) => {
  const [from, to] = hours;
  if (from === 0 && to === 24) return true;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
};
export const clockText = (h) => `${((h + 11) % 12) + 1} ${h % 24 < 12 ? 'AM' : 'PM'}`;
