/**
 * The puzzle suite, random-state part: random states are reachable, and that
 * is checked by something other than what made them.
 *
 * Random states are made from the invariants (group/toolkit.ts). They are
 * checked here against the Schreier-Sims chain, which is built from the moves
 * alone and knows nothing of invariants. Imported by tests only.
 */
import { describe, expect, it } from 'vitest';
import type { StabilizerChain } from '../group/chain';
import {
  frameChain,
  invariantVector,
  isPictureReachable,
  isReachable,
  packVector,
  randomState,
  statePermutation,
  verifyCompleteness,
  type GroupToolkit,
} from '../group/toolkit';
import { applyMoves, isSolved, picture, rotateWhole, sameState, solvedState, type PuzzleState } from '../model';
import { seededRandom } from '../random';
import { randomAssembly } from './assemblies';
import { randomMoves } from './puzzleSuite';

export interface RandomStateSuiteOptions {
  readonly seed: number;
  /** How many random states to make and check. */
  readonly states: number;
}

export function describeRandomStateSuite(toolkit: GroupToolkit, options: RandomStateSuiteOptions): void {
  const { puzzle } = toolkit;
  describe(`puzzle suite, random states: ${puzzle.name}`, () => {
    // Built once, on first use: the exact group of the frame moves.
    let built: StabilizerChain | undefined;
    const chain = () => (built ??= frameChain(toolkit));
    const inGroup = (state: PuzzleState) => {
      const permutation = statePermutation(toolkit, state);
      return permutation !== null && chain().contains(permutation);
    };
    const make = (seed: number, count: number) => {
      const random = seededRandom(seed);
      return Array.from({ length: count }, () => randomState(toolkit, random));
    };
    const states = make(options.seed, options.states);
    const solved = solvedState(puzzle);

    it('the invariants are complete: they allow exactly as many states as the moves reach', () => {
      const check = verifyCompleteness(toolkit, chain());
      expect(check.allowedByInvariants).toBe(check.foundByChain);
      expect(check.complete).toBe(true);
    });

    it('random-state generation yields only reachable states (checked against the exact group)', () => {
      for (const state of states) expect(inGroup(state)).toBe(true);
    });

    it('random states pass the reachability checker, as states and as pictures', () => {
      for (const state of states.slice(0, 50)) {
        expect(isReachable(toolkit, state)).toBe(true);
        expect(isPictureReachable(toolkit, picture(puzzle, state))).toBe(true);
      }
    });

    it('random states keep the reference pieces in their places', () => {
      for (const state of states) {
        for (const piece of puzzle.reference) {
          expect(toolkit.posePosition[state[piece]]).toBe(toolkit.posePosition[puzzle.pieces[piece].homePose]);
        }
      }
    });

    it('the same seed gives the same states, and another seed gives others', () => {
      const again = make(options.seed, 10);
      again.forEach((state, i) => expect(sameState(state, states[i])).toBe(true));
      const other = make(options.seed + 1, 10);
      expect(other.some((state, i) => !sameState(state, states[i]))).toBe(true);
    });

    it('random states are all different and are not solved', () => {
      const distinct = new Set(states.map((state) => Array.from({ length: state.length }, (_, i) => state[i]).join()));
      // The 2x2 has few enough states that a repeat among a few hundred is possible but rare; none is expected here.
      expect(distinct.size).toBe(states.length);
      expect(states.filter((state) => isSolved(puzzle, state)).length).toBe(0);
    });

    it('random states cover every reachable class of the invariants', () => {
      // (Only when there are few classes; with thousands of classes a few hundred states cannot cover them.)
      if (toolkit.reachableClasses.size > 16) return;
      const seen = new Set(states.map((state) => packVector(toolkit.components, invariantVector(toolkit, state)!)));
      expect(seen).toEqual(new Set(toolkit.reachableClasses));
    });

    it('the reachability checker agrees with the exact group on states made by turning', () => {
      const random = seededRandom(options.seed + 77);
      for (let i = 0; i < 40; i++) {
        // Frame moves only, so that the state stays in the frame the chain works in.
        const sequence = Array.from({ length: 1 + Math.floor(random() * 60) }, () => {
          const move = toolkit.frameMoves[Math.floor(random() * toolkit.frameMoves.length)];
          return { ...move, turns: 1 + Math.floor(random() * (puzzle.axes[move.axis].order - 1)) };
        });
        const state = applyMoves(puzzle, solved, sequence);
        expect(inGroup(state)).toBe(true);
        expect(isReachable(toolkit, state)).toBe(true);
      }
    });

    it('states made with any moves at all, including turns of the whole puzzle, are reachable', () => {
      const random = seededRandom(options.seed + 78);
      for (let i = 0; i < 40; i++) {
        const state = applyMoves(puzzle, solved, randomMoves(puzzle, random, 1 + Math.floor(random() * 60)));
        expect(isReachable(toolkit, state)).toBe(true);
        expect(isPictureReachable(toolkit, picture(puzzle, state))).toBe(true);
      }
    });

    it('the reachability checker agrees with the exact group on puzzles put back together at random', () => {
      const random = seededRandom(options.seed + 79);
      let reachable = 0;
      const tries = 300;
      for (let i = 0; i < tries; i++) {
        const state = randomAssembly(toolkit, random);
        // The checker's question is "can this be reached, however the puzzle is held". The chain knows only
        // the frame moves, so the exact answer is: some turn of the whole puzzle brings the state into its group.
        // (An assembly with the held corner of an even cube twisted is the case that needs this.)
        const exact = puzzle.rotations.elements.some((_, r) => inGroup(rotateWhole(puzzle, state, r)));
        expect(isReachable(toolkit, state)).toBe(exact);
        if (exact) reachable++;
      }
      // Some of each, unless reachable assemblies are too rare to meet in this many tries.
      const share = toolkit.reachableClasses.size / toolkit.components.reduce((n, c) => n * c.modulus, 1);
      if (share * tries >= 5) expect(reachable).toBeGreaterThan(0);
      expect(reachable).toBeLessThan(tries);
    });
  });
}
