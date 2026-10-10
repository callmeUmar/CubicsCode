import { describe, expect, it } from 'vitest';
import { applyMoves, orderByRepeating, randomScramble, solvedState } from '../engine';
import {
  buildEffect,
  composeStates,
  cycleStructure,
  describeCycles,
  leastCommonMultiple,
  orderFromCycles,
  orderOfState,
  randomState,
  type PieceCycle,
} from '.';

const solved = solvedState();
const after = (moves: string) => applyMoves(solved, moves);
/** A short form of the structure for comparing: "corner 5 turned" and so on, sorted. */
const shape = (cycles: readonly PieceCycle[]) =>
  cycles.map((c) => `${c.kind} ${c.places.length}${c.turned ? ' turned' : ''} -> ${c.order}`).sort();

describe('cycleStructure', () => {
  it('the solved cube has no cycles', () => {
    expect(cycleStructure(solved)).toEqual([]);
    expect(orderOfState(solved)).toBe(1);
  });

  it('a quarter turn moves four corners and four edges round, none of them turned after a full trip', () => {
    const cycles = cycleStructure(after('R'));
    expect(shape(cycles)).toEqual(['corner 4 -> 4', 'edge 4 -> 4']);
    // The places are listed in the order a piece visits them: R carries the top front corner to the top back.
    const corners = cycles.find((c) => c.kind === 'corner')!.places;
    expect(corners[(corners.indexOf('URF') + 1) % 4]).toBe('UBR');
    expect([...corners].sort()).toEqual(['DFR', 'DRB', 'UBR', 'URF']);
  });

  it('a half turn swaps pieces in pairs', () => {
    expect(shape(cycleStructure(after('R2')))).toEqual(['corner 2 -> 2', 'corner 2 -> 2', 'edge 2 -> 2', 'edge 2 -> 2']);
  });

  it('a piece turned where it sits is a cycle of one place', () => {
    const twisted = buildEffect({ cornerTwists: { URF: 'clockwise', UBR: 'counterclockwise' } });
    expect(cycleStructure(twisted)).toEqual([
      { kind: 'corner', places: ['URF'], turned: true, order: 3 },
      { kind: 'corner', places: ['UBR'], turned: true, order: 3 },
    ]);
    const flipped = buildEffect({ edgeFlips: ['UF', 'UB'] });
    expect(cycleStructure(flipped)).toEqual([
      { kind: 'edge', places: ['UF'], turned: true, order: 2 },
      { kind: 'edge', places: ['UB'], turned: true, order: 2 },
    ]);
  });

  it('a loop whose pieces come back turned takes two or three trips', () => {
    // Three corners cycle and each arrives twisted the same way: back in place after 3, right after 9.
    const corners = buildEffect({
      cornerCycles: [['URF', 'UFL', 'ULB']],
      cornerTwists: { URF: 'clockwise', UFL: 'clockwise', ULB: 'clockwise', DFR: 'clockwise', DLF: 'counterclockwise' },
    });
    expect(shape(cycleStructure(corners))).toEqual(['corner 1 turned -> 3', 'corner 1 turned -> 3', 'corner 3 -> 3']);
    // The three twists add up to a whole turn, so that loop is NOT turned after one trip.
    const oneTwist = buildEffect({ cornerCycles: [['URF', 'UFL', 'ULB']], cornerTwists: { URF: 'clockwise', DFR: 'counterclockwise' } });
    expect(shape(cycleStructure(oneTwist))).toEqual(['corner 1 turned -> 3', 'corner 3 turned -> 9']);
    // Two edges swap and one of them is flipped on the way: 4 repeats.
    const edges = buildEffect({ edgeCycles: [['UF', 'UB']], cornerCycles: [['URF', 'UBR']], edgeFlips: ['UF', 'DF'] });
    expect(shape(cycleStructure(edges))).toEqual(['corner 2 -> 2', 'edge 1 turned -> 2', 'edge 2 turned -> 4']);
  });

  it('works for a cube that turning faces cannot reach', () => {
    const oneFlip = buildEffect({ edgeFlips: ['UF'] }, { allowUnreachable: true });
    expect(cycleStructure(oneFlip)).toEqual([{ kind: 'edge', places: ['UF'], turned: true, order: 2 }]);
    expect(orderOfState(oneFlip)).toBe(2);
  });

  it('what the two commutator-like sequences everyone quotes do to the pieces', () => {
    expect(shape(cycleStructure(after("R U R' U'")))).toEqual(['corner 2 turned -> 6', 'corner 2 turned -> 6', 'edge 3 -> 3']);
    expect(shape(cycleStructure(after('R U')))).toEqual(['corner 1 turned -> 3', 'corner 5 turned -> 15', 'edge 7 -> 7']);
  });
});

describe('the order, computed two independent ways', () => {
  it('least common multiple', () => {
    expect(leastCommonMultiple([])).toBe(1);
    expect(leastCommonMultiple([4])).toBe(4);
    expect(leastCommonMultiple([4, 6])).toBe(12);
    expect(leastCommonMultiple([15, 3, 7])).toBe(105);
    expect(leastCommonMultiple([2, 3, 4, 5, 6])).toBe(60);
  });

  it('from the cycles and by repeating agree for simple sequences', () => {
    for (const sequence of ['', 'R', 'R2', "R L'", 'R2 L2', 'U D', 'R U', "R U R' U'", "R U'", 'R2 U2', "R U2 D' B D'"]) {
      expect(orderOfState(after(sequence)), sequence).toBe(orderByRepeating(sequence));
    }
  });

  it('agree for 500 seeded sequences of 1 to 25 moves', () => {
    const orders = new Set<number>();
    for (let seed = 1; seed <= 500; seed++) {
      const sequence = randomScramble(1 + (seed % 25), seed);
      const byRepeating = orderByRepeating(sequence);
      expect(orderOfState(after(sequence)), sequence).toBe(byRepeating);
      orders.add(byRepeating);
    }
    // Not a test of a few lucky values: many different orders turn up.
    expect(orders.size).toBeGreaterThan(40);
  });

  it('agree for random states, repeated by composing the state with itself', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const state = randomState(seed);
      const order = orderOfState(state);
      let current = state;
      let repeats = 1;
      while (current.join('') !== solved.join('')) {
        current = composeStates(current, state);
        repeats++;
        if (repeats > 5000) throw new Error('did not return');
      }
      expect(repeats, `seed ${seed}`).toBe(order);
    }
  });

  it('every cycle is back after its own order and not before', () => {
    // Follow the pieces of each cycle of R U through the repeats.
    const state = after('R U');
    for (const cycle of cycleStructure(state)) {
      const home = (current: typeof state) =>
        cycleStructure(current).every((c) => c.kind !== cycle.kind || !c.places.some((place) => cycle.places.includes(place)));
      let current = state;
      for (let n = 1; n <= cycle.order; n++) {
        expect(home(current), `${cycle.kind} ${cycle.places.join(' ')} after ${n}`).toBe(n === cycle.order);
        current = composeStates(current, state);
      }
    }
  });
});

describe('describeCycles', () => {
  it('says what moves, in plain words, and how the answer follows', () => {
    expect(describeCycles(cycleStructure(after('R U')))).toEqual([
      '5 corners move round in a loop. After 5 repeats each is back in its place but twisted, so they need 3 times as many: 15 repeats.',
      '1 corner stays where it is but is given a third of a turn every time, so it comes right after 3 repeats.',
      '7 edges move round in a loop: 7 repeats bring them back.',
      'The cube is solved again at the first moment all of these are back together: the smallest number that 15, 3 and 7 all divide, which is 105.',
    ]);
  });

  it('groups cycles of the same kind and size, and says "both" for two numbers', () => {
    expect(describeCycles(cycleStructure(after("R U R' U'")))).toEqual([
      '2 separate pairs of corners swap places. After 2 repeats each is back in its place but twisted, so they need 3 times as many: 6 repeats.',
      '3 edges move round in a loop: 3 repeats bring them back.',
      'The cube is solved again at the first moment all of these are back together: the smallest number that 6 and 3 both divide, which is 6.',
    ]);
    expect(describeCycles(cycleStructure(after("R L'")))).toEqual([
      '2 separate loops of 4 corners each move round: 4 repeats bring them back.',
      '2 separate loops of 4 edges each move round: 4 repeats bring them back.',
      'Nothing else moves, so the cube is solved again after 4 repeats.',
    ]);
  });

  it('pieces turned where they sit, and flipped edges', () => {
    const state = buildEffect({ cornerTwists: { URF: 'clockwise', UBR: 'counterclockwise' }, edgeFlips: ['UF', 'UB'] });
    expect(describeCycles(cycleStructure(state))).toEqual([
      '2 corners stay where they are but are each given a third of a turn every time, so they come right after 3 repeats.',
      '2 edges stay where they are but are each flipped over every time, so they come right after 2 repeats.',
      'The cube is solved again at the first moment all of these are back together: the smallest number that 3 and 2 both divide, which is 6.',
    ]);
    const swapFlip = buildEffect({ edgeCycles: [['UF', 'UB']], cornerCycles: [['URF', 'UBR']], edgeFlips: ['UF', 'DF'] });
    expect(describeCycles(cycleStructure(swapFlip))).toContain(
      '2 edges swap places. After 2 repeats each is back in its place but flipped, so they need 2 times as many: 4 repeats.',
    );
  });

  it('the solved cube', () => {
    expect(describeCycles([])).toEqual(['No piece moves or turns, so the cube is solved after every repeat.']);
  });

  it('the last sentence always names the order', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const cycles = cycleStructure(after(randomScramble(1 + (seed % 12), seed)));
      const sentences = describeCycles(cycles);
      expect(sentences[sentences.length - 1]).toMatch(new RegExp(`\\b${orderFromCycles(cycles)}\\b`));
    }
  });
});
