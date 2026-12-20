import { randomIndex } from '@hp/shared';
import { makeSeed } from './random.ts';

/** A fresh run seed from the browser's secure random source. */
export function newRunSeed(): string {
  return makeSeed(randomIndex);
}
