import { make, buffersOf } from './make.js';

self.onmessage = ({ data: { key, order } }) => {
  try {
    const made = make(order);
    self.postMessage({ key, made }, buffersOf(made));
  } catch (error) { self.postMessage({ key, error: `building ${key}: ${error.stack}`, made: make({ ...order, plans: [] }) }); }
};
