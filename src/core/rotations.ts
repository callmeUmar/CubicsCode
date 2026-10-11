/**
 * The whole-puzzle rotations of a puzzle.
 *
 * They are not listed by hand. A puzzle says how each of its layers turns, and
 * this module combines those turns again and again until nothing new appears.
 * What is left is every way the whole puzzle can be turned in space. For a cube
 * that is the familiar set of rotations that put a cube back onto itself.
 */
import { IDENTITY, matKey, multiply, type Mat3 } from './vectors';

export interface RotationGroup {
  /** Every rotation. `elements[0]` is "do nothing". */
  readonly elements: readonly Mat3[];
  readonly size: number;
  /** `product[a][b]` is the rotation that does `b` first and then `a`. */
  readonly product: readonly Uint8Array[];
  /** `inverse[a]` undoes `a`. */
  readonly inverse: Uint8Array;
  /** The number of a rotation, or -1 if it is not one of them. */
  indexOf(rotation: Mat3): number;
}

/** A puzzle whose turns never close up is a mistake in its description, not a puzzle. */
const SIZE_LIMIT = 250;

/** Every rotation that can be made by combining the given ones. */
export function closeRotations(generators: readonly Mat3[]): RotationGroup {
  const elements: Mat3[] = [IDENTITY];
  const index = new Map<string, number>([[matKey(IDENTITY), 0]]);
  for (let i = 0; i < elements.length; i++) {
    for (const generator of generators) {
      const next = multiply(generator, elements[i]);
      const key = matKey(next);
      if (index.has(key)) continue;
      if (elements.length >= SIZE_LIMIT) {
        throw new Error(`The turns of this puzzle combine into more than ${SIZE_LIMIT} rotations; its description is wrong.`);
      }
      index.set(key, elements.length);
      elements.push(next);
    }
  }
  const indexOf = (rotation: Mat3) => index.get(matKey(rotation)) ?? -1;
  const product = elements.map((a) => Uint8Array.from(elements, (b) => indexOf(multiply(a, b))));
  const inverse = Uint8Array.from(elements, (_, a) => product[a].indexOf(0));
  return { elements, size: elements.length, product, inverse, indexOf };
}
