/**
 * Cube state: creating it, turning it and comparing it.
 * States are immutable; every function returns a new array.
 */
import { FACES, STICKER_COUNT, type Color, type CubeState, type Mask, type Move } from './types';
import { CENTER_INDICES, STICKERS, pieceKind } from './layout';
import { applyMove } from './moves';
import { toMoves } from './notation';

export function solvedState(): CubeState {
  return STICKERS.map((s) => s.face);
}

/** Apply a sequence of moves, given as notation ("R U R' U'") or parsed moves. */
export function applyMoves(state: CubeState, moves: string | readonly Move[]): CubeState {
  return toMoves(moves).reduce(applyMove, state);
}

/** Centers are fixed, so solved means every sticker matches the centre of its face. */
export function isSolved(state: CubeState): boolean {
  return STICKERS.every((s) => state[s.index] === s.face);
}

/**
 * True if `state` agrees with `goal` on every sticker the mask marks as
 * counting. With no mask, every sticker counts.
 */
export function matchesGoal(state: CubeState, goal: CubeState, mask?: Mask): boolean {
  for (let i = 0; i < STICKER_COUNT; i++) {
    if ((mask === undefined || mask[i]) && state[i] !== goal[i]) return false;
  }
  return true;
}

/** 54 letters in sticker order, e.g. "UUUUUUUUURRRRRRRRR..." for a solved cube. */
export function stateToString(state: CubeState): string {
  return state.join('');
}

/**
 * Read a state description: 54 face letters in sticker order. Whitespace is
 * ignored so the faces can be written on separate lines. The description must
 * keep the centers in place and use each colour nine times.
 */
export function stateFromString(text: string): CubeState {
  const letters = text.replace(/\s+/g, '').split('');
  if (letters.length !== STICKER_COUNT) {
    throw new Error(`A state needs ${STICKER_COUNT} stickers, got ${letters.length}.`);
  }
  for (const letter of letters) {
    if (!FACES.includes(letter as Color)) throw new Error(`Unknown sticker colour "${letter}".`);
  }
  const state = letters as Color[];
  for (const i of CENTER_INDICES) {
    if (state[i] !== STICKERS[i].face) throw new Error(`Center of face ${STICKERS[i].face} must stay ${STICKERS[i].face}.`);
  }
  for (const face of FACES) {
    if (state.filter((c) => c === face).length !== 9) throw new Error(`Colour ${face} must appear exactly 9 times.`);
  }
  return state;
}

/**
 * Flip every edge where it sits: swap the two stickers of each edge cubie.
 * Applied to a solved cube this gives the "superflip".
 */
export function flipAllEdges(state: CubeState): CubeState {
  const next = [...state];
  for (const a of STICKERS) {
    if (pieceKind(a.cubie) !== 'edge') continue;
    const b = STICKERS.find((s) => s.index !== a.index && s.cubie.every((v, i) => v === a.cubie[i]))!;
    next[a.index] = state[b.index];
  }
  return next;
}
