import { readFileSync } from 'node:fs';

// Every weight and threshold lives in config/rules.json. Nothing is hard-coded
// elsewhere. Sections with "approved": false stay switched off.
export const defaultRules = JSON.parse(
  readFileSync(new URL('../../config/rules.json', import.meta.url), 'utf8'),
);

export const unavailable = (reason) => ({ status: 'unavailable', reason });
