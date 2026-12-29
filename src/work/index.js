// Every job and class there is, by its id.
import './kit.js';
import './kit-cafe.js';
import './kit-pizza.js';
import './kit-shop.js';
import './kit-garage.js';
import './kit-clinic.js';
import './rooms.js';
import cashier from './jobs/cashier.js';
import cook from './jobs/cook.js';
import barista from './jobs/barista.js';
import pizza from './jobs/pizza.js';
import sales from './jobs/sales.js';
import mechanic from './jobs/mechanic.js';
import nurse from './jobs/nurse.js';

export { Bench } from './bench.js';
export const WORK = Object.fromEntries([cashier, cook, barista, pizza, sales, mechanic, nurse].map((job) => [job.id, job]));
