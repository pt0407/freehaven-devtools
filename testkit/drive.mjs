// Every car on the driving model, without the game: node testkit/drive.mjs [kind ...]
// How long to 60 mph, how fast it gets, how far it takes to stop from there, and
// how far round one second of full lock at 45 mph turns it.
import { FEEL, KINDS } from '../src/cars.js';
import { FLEET, MODELS } from '../src/cargen/brands.js';
import { Chassis, fit } from '../src/drive/chassis.js';

const MPH = 2.237, DT = 1 / 120, road = { traction: 1, paved: true, slope: 0, power: 1, side: 1, top: 1, pull: 0, free: false };
const asked = process.argv.slice(2), rows = [];
for (const kind of asked.length ? asked : Object.keys(KINDS)) {
  const model = MODELS[FLEET[kind]?.model || kind], drive = KINDS[kind];
  if (!drive) { console.log(`no such car: ${kind}`); continue; }
  const car = new Chassis(fit(drive, FEEL[model.class] || FEEL.saloon, { halfL: model.L / 2, halfW: model.W / 2, height: model.H, wheelbase: model.wheelbase }));
  const go = (secs, input, done) => { let t = 0, way = 0; for (; t < secs && !done?.(); t += DT) { car.step(DT, { steer: 0, pedal: 0, ...input }, road); way += car.along * DT; } return [t, way]; };
  const [quick] = go(60, { pedal: 1 }, () => car.along * MPH > 60), slow = car.along * MPH < 60;
  go(90, { pedal: 1 });
  const top = car.along * MPH, [, stop] = go(30, { pedal: -1 }, () => car.along < 0.2);
  car.reset(); go(40, { pedal: 0.7 }, () => car.along * MPH > 45); car.turned = 0; go(1, { steer: 1, pedal: 0.2 });
  rows.push({ car: kind, 'to 60 mph, s': slow ? '-' : +quick.toFixed(1), 'top, mph': Math.round(top), 'catalogue, mph': Math.round(drive.top * MPH), 'stop from top, m': Math.round(stop), 'turn, degrees': Math.round(car.turned * 57.3) });
}
console.table(rows);
if (rows.some((r) => Object.values(r).some(Number.isNaN))) process.exitCode = 1;
