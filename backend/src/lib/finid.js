import { randomInt } from 'node:crypto';

// No 0/O or 1/I, so an ID is easy to read out loud and type.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export const FINID_PATTERN = /^FIN-[2-9A-HJ-NP-Z]{4}$/;

export function generateFinId() {
  let id = 'FIN-';
  for (let i = 0; i < 4; i += 1) id += ALPHABET[randomInt(ALPHABET.length)];
  return id;
}
