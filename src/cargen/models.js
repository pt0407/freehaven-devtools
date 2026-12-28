// The model sheets with each one's reference photo laid over its shape.
import { MODELS as SHEETS } from './brands.js';
import { TRACES } from './traces.js';
import { fromTrace } from './trace.js';

export { BRANDS, FLEET, HIRE } from './brands.js';

export const MODELS = Object.fromEntries(Object.entries(SHEETS).map(([id, sheet]) => (
  [id, TRACES[id] ? { ...sheet, ...fromTrace(TRACES[id], sheet) } : sheet])));
