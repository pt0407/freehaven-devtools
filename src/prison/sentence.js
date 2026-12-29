// What he is in for: which prison, how long, what bail is, and what he has
// worked out about the place so far. It is what is saved with the game, so the
// same cell is waiting for him, with the vent as loose as he left it.
import { TIERS, ROUTES } from './plan.js';

const DAYS = [1, 2, 3, 5, 8], BAIL = [300, 1000, 3000, 8000, 20000];
const GRAVE = { killing: 2, copkill: 3, manslaughter: 1, robbery: 1, explosion: 2, escape: 1, cop: 1 };
export const CHARGE = {
  brandish: 'Brandishing a weapon', insult: 'Disorderly conduct', trespass: 'Criminal trespass', loot: 'Robbing the dead', assault: 'Battery', hitrun: 'Leaving the scene of an accident',
  theft: 'Theft of a motor vehicle', carjack: 'Hijacking a motor vehicle', armed: 'Aggravated assault', robbery: 'Armed robbery', shots: 'Reckless discharge of a firearm',
  manslaughter: 'Vehicular manslaughter', killing: 'Murder', explosion: 'Use of explosives', cop: 'Battery on an officer', copkill: 'Murder of an officer', copcar: 'Theft of a patrol car',
  escape: 'Escape from custody', reckless: 'Reckless driving', burglary: 'Burglary',
};

// `rap` is how many times he did each thing
export function charge(stars, rap = {}, south = true) {
  const list = Object.entries(rap).filter(([k]) => CHARGE[k]).sort((a, b) => (GRAVE[b[0]] || 0) - (GRAVE[a[0]] || 0));
  const grave = list.reduce((s, [k, n]) => s + (GRAVE[k] || 0) * Math.min(n, 3), 0);
  // two bad things or one terrible one put him a step further up the road
  const tier = Math.min(4, Math.max(stars - 1, grave >= 9 ? 4 : grave >= 5 ? 3 : grave >= 2 ? 1 : 0));
  const days = DAYS[tier] + Math.min(4, Math.floor(grave / 3));
  return {
    stars, tier, days, south, seed: Math.floor(Math.random() * 1e6) + 1, dug: 0, known: tier ? 1 : 3,
    bail: Math.round((BAIL[tier] * (1 + grave * 0.08)) / 50) * 50,
    name: TIERS[tier].name[south ? 0 : 1], level: TIERS[tier].level,
    charges: (list.length ? list : [['insult', 1]]).slice(0, 6).map(([k, n]) => [CHARGE[k], n]),
  };
}

// a save from before the prisons were made like this
export const mend = (s) => (!s ? null : s.seed ? s : { ...charge(Math.min(5, s.stars || 1)), days: s.days || 1 });

// what a bondsman wants down when he has not got all of it
export const down = (s) => Math.round(s.bail * 0.15 / 10) * 10;

// the ways out he knows of, and how far along each he is
export function plans(sentence, job) {
  const ways = job.room.ways || [], lines = [];
  ways.forEach((k, i) => {
    if (i >= sentence.known) { lines.push('?  There is another way out. Ask around'); return; }
    lines.push(ROUTES[k].name.toUpperCase());
    for (const [id, words] of ROUTES[k].steps) lines.push(`${job.have[id] ? '✔' : '○'}  ${words}`);
  });
  return lines.filter((l, i, all) => l[0] !== '?' || all.indexOf(l) === i).join('\n');
}
