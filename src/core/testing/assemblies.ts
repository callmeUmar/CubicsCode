/**
 * Test helpers for the group toolkit: puzzles taken apart and put back
 * together without regard to what turning can reach. Imported by tests only.
 */
import type { GroupToolkit } from '../group/toolkit';
import type { PuzzleState } from '../model';
import { randomBelow, shuffled } from '../random';

/**
 * The puzzle put back together at random with its reference pieces held: the
 * pieces of every move-orbit in a random order, each turned at random. Every
 * assembly is equally likely, reachable or not.
 */
export function randomAssembly(toolkit: GroupToolkit, random: () => number): PuzzleState {
  const state = new Uint16Array(toolkit.puzzle.pieces.length);
  for (const moveOrbit of toolkit.moveOrbits) {
    const targets = shuffled(moveOrbit.positions, random);
    moveOrbit.positions.forEach((position, i) => {
      state[toolkit.homePiece[position]] = toolkit.poseAt[targets[i]][randomBelow(random, moveOrbit.orientations)];
    });
  }
  return state;
}

/** A copy of a state with some pieces given other poses. */
export function reassembled(state: PuzzleState, changes: ReadonlyMap<number, number>): PuzzleState {
  return Uint16Array.from({ length: state.length }, (_, piece) => changes.get(piece) ?? state[piece]);
}

/** A copy of a state with the poses of two pieces exchanged: each goes where the other was, turned as the other was. */
export function exchanged(state: PuzzleState, a: number, b: number): PuzzleState {
  return reassembled(state, new Map([[a, state[b]], [b, state[a]]]));
}

/** A copy of a state with one piece turned further in its place by `turns` steps. */
export function turnedInPlace(toolkit: GroupToolkit, state: PuzzleState, piece: number, turns: number): PuzzleState {
  const here = toolkit.poseAt[toolkit.posePosition[state[piece]]];
  return reassembled(state, new Map([[piece, here[(toolkit.poseTurn[state[piece]] + turns) % here.length]]]));
}
