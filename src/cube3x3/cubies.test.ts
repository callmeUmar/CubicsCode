import { describe, expect, it } from 'vitest';
import {
  FACE_NORMAL,
  STICKERS,
  applyMoves,
  pieceKind,
  randomScramble,
  seededRandom,
  solvedState,
  type CubeState,
  type Face,
} from '../engine';
import {
  CORNER_NAMES,
  CORNER_SLOTS,
  EDGE_NAMES,
  EDGE_SLOTS,
  INVARIANTS,
  INVARIANT_RULE,
  checkInvariants,
  checkReachable,
  composeCubies,
  composeStates,
  cornerIndex,
  edgeIndex,
  fromCubies,
  invertCubies,
  invertState,
  permutationParity,
  reachabilityProblems,
  readCubies,
  solvedCubies,
  toCubies,
} from '.';

const solved = solvedState();
const scrambled = (seed: number, length = 30) => applyMoves(solved, randomScramble(length, seed));

// --- Changing a cube sticker by sticker, without going through the cubie code ---

/** The sticker indices of the piece where the named faces meet. */
const stickersOf = (name: string) => {
  const cubie = [0, 1, 2].map((k) => [...name].reduce((sum, f) => sum + FACE_NORMAL[f as Face][k], 0));
  return [...name].map((f) => STICKERS.find((s) => s.face === f && s.cubie.every((x, k) => x === cubie[k]))!.index);
};
/** Move the colours on the listed stickers one place along the list (the last wraps to the first). */
const rotate = (state: CubeState, indices: number[]): CubeState => {
  const next = [...state];
  indices.forEach((index, k) => (next[indices[(k + 1) % indices.length]] = state[index]));
  return next;
};
const twistCorner = (state: CubeState, name = 'URF') => rotate(state, stickersOf(name));
const flipEdge = (state: CubeState, name = 'UF') => rotate(state, stickersOf(name));
/** Swap two pieces, keeping each one's stickers in the same order. */
const swapPieces = (state: CubeState, a: string, b: string): CubeState => {
  const next = [...state];
  const [from, to] = [stickersOf(a), stickersOf(b)];
  from.forEach((index, k) => {
    next[to[k]] = state[index];
    next[index] = state[to[k]];
  });
  return next;
};

describe('naming of pieces', () => {
  it('there are 8 corners and 12 edges, covering every sticker that is not a centre', () => {
    expect(CORNER_NAMES).toHaveLength(8);
    expect(EDGE_NAMES).toHaveLength(12);
    const covered = [...CORNER_SLOTS, ...EDGE_SLOTS].flatMap((slot) => slot.stickers).sort((a, b) => a - b);
    const expected = STICKERS.filter((s) => pieceKind(s.cubie) !== 'center').map((s) => s.index);
    expect(covered).toEqual(expected);
  });

  it('every corner name lists its faces the same way round, starting with top or bottom', () => {
    const turn = CORNER_NAMES.map((name) => {
      const [a, b, c] = [...name].map((f) => FACE_NORMAL[f as Face]);
      // The triple product has one sign for clockwise and the other for counterclockwise.
      return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    });
    expect(new Set(turn).size).toBe(1);
    // Negative means clockwise as seen from outside the cube (x, y, z in that order runs counterclockwise).
    expect(turn[0]).toBe(-1);
    expect(CORNER_NAMES.every((name) => 'UD'.includes(name[0]))).toBe(true);
  });

  it('every edge name starts with its reference face: top/bottom, or front/back in the middle layer', () => {
    for (const name of EDGE_NAMES) {
      const inMiddleLayer = !name.includes('U') && !name.includes('D');
      expect((inMiddleLayer ? 'FB' : 'UD').includes(name[0]), name).toBe(true);
    }
  });

  it('pieces can be named with their letters in any order', () => {
    expect(cornerIndex('URF')).toBe(cornerIndex('FUR'));
    expect(edgeIndex('FU')).toBe(edgeIndex('UF'));
    expect(() => cornerIndex('UDF')).toThrow(/is not a corner/);
    expect(() => edgeIndex('UD')).toThrow(/is not an edge/);
    expect(() => edgeIndex('URF')).toThrow(/is not an edge/);
  });
});

describe('stickers to cubies and back', () => {
  it('the solved cube is every piece at home and unturned', () => {
    expect(toCubies(solved)).toEqual(solvedCubies());
    expect(fromCubies(solvedCubies())).toEqual(solved);
  });

  it('round-trips for 200 scrambled cubes', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const state = scrambled(seed);
      expect(fromCubies(toCubies(state))).toEqual(state);
    }
  });

  it('reads single turns as expected: U moves pieces without turning them', () => {
    const u = toCubies(applyMoves(solved, 'U'));
    expect(u.corners.every((c) => c.twist === 0)).toBe(true);
    expect(u.edges.every((e) => e.flip === 0)).toBe(true);
    // Turning the top clockwise carries the front-right corner to the front-left.
    expect(CORNER_NAMES[u.corners[cornerIndex('UFL')].piece]).toBe('URF');
    // The bottom layer is untouched.
    expect(u.corners[cornerIndex('DFR')]).toEqual({ piece: cornerIndex('DFR'), twist: 0 });
  });

  it('a right turn twists corners and a front turn flips edges', () => {
    const r = toCubies(applyMoves(solved, 'R'));
    expect(r.corners.filter((c) => c.twist !== 0)).toHaveLength(4);
    expect(r.edges.every((e) => e.flip === 0)).toBe(true);
    const f = toCubies(applyMoves(solved, 'F'));
    expect(f.edges.filter((e) => e.flip === 1)).toHaveLength(4);
  });
});

describe('sticker pictures no physical cube could show are rejected', () => {
  const problemsOf = (state: CubeState) => {
    const reading = readCubies(state);
    return reading.ok ? [] : reading.problems;
  };

  it('a wrong centre', () => {
    const state = [...solved];
    [state[4], state[31]] = [state[31], state[4]];
    expect(problemsOf(state)).toEqual([
      'the centre of face U shows D; centres cannot move',
      'the centre of face D shows U; centres cannot move',
    ]);
  });

  it('a colour combination that is not a real piece', () => {
    // An edge showing the same colour twice.
    const twice = [...solved];
    twice[stickersOf('UF')[1]] = 'U';
    expect(problemsOf(twice)).toEqual(['the edge at UF shows U, U, which no edge piece has']);
    // An edge showing the colours of two opposite faces.
    const opposite = [...solved];
    opposite[stickersOf('UF')[1]] = 'D';
    expect(problemsOf(opposite)).toEqual(['the edge at UF shows U, D, which no edge piece has']);
    // A corner showing top and bottom colours together.
    const corner = [...solved];
    corner[stickersOf('URF')[1]] = 'D';
    expect(problemsOf(corner)).toEqual(['the corner at URF shows U, D, F, which no corner piece has']);
    // Swapping one sticker between two edges gives two real pieces again (swapped and flipped):
    // a physical cube, even though no amount of turning reaches it.
    const [uf] = stickersOf('FU');
    const [ur] = stickersOf('RU');
    const traded = [...solved];
    [traded[uf], traded[ur]] = [traded[ur], traded[uf]];
    expect(problemsOf(traded)).toEqual([]);
    expect(checkReachable(traded).reachable).toBe(false);
  });

  it('a corner with its colours in mirror-image order', () => {
    const [, r, f] = stickersOf('URF');
    const state = [...solved];
    [state[r], state[f]] = [state[f], state[r]];
    expect(problemsOf(state)).toEqual([
      'the corner at URF shows U, F, R: the colours of the URF piece, but in mirror-image order',
    ]);
  });

  it('the same piece in two places', () => {
    // Paint the DBL corner with the colours of the URF piece.
    const state = [...solved];
    stickersOf('DBL').forEach((index, k) => (state[index] = 'URF'[k] as Face));
    const problems = problemsOf(state);
    expect(problems.some((p) => p.startsWith('the corner piece URF appears 2 times'))).toBe(true);
    // And for edges.
    const edges = [...solved];
    stickersOf('DB').forEach((index, k) => (edges[index] = 'UF'[k] as Face));
    expect(problemsOf(edges)).toEqual(['the edge piece UF appears 2 times (at UF and DB)']);
  });

  it('too few stickers or an unknown colour', () => {
    expect(problemsOf(solved.slice(1))[0]).toMatch(/a cube needs 54 stickers/);
    expect(problemsOf(solved.map((c, i) => (i === 0 ? ('X' as Face) : c)))[0]).toMatch(/a cube needs 54 stickers/);
  });

  it('toCubies throws for them, and checkReachable reports them as not physical', () => {
    const state = [...solved];
    [state[4], state[31]] = [state[31], state[4]];
    expect(() => toCubies(state)).toThrow(/Not a physical cube/);
    expect(checkReachable(state)).toMatchObject({ physical: false, reachable: false });
    expect(reachabilityProblems(state)[0]).toMatch(/^is not a physical cube: the centre of face U shows D/);
  });
});

describe('invariants', () => {
  it('each has a rule written in words', () => {
    for (const invariant of INVARIANTS) expect(INVARIANT_RULE[invariant].length).toBeGreaterThan(20);
  });

  it('permutation parity counts swaps', () => {
    expect(permutationParity([0, 1, 2, 3])).toBe(0);
    expect(permutationParity([1, 0, 2, 3])).toBe(1);
    expect(permutationParity([1, 2, 0, 3])).toBe(0);
    expect(permutationParity([1, 2, 3, 0])).toBe(1);
    expect(permutationParity([1, 0, 3, 2])).toBe(0);
  });

  it('hold for the solved cube and after every single move', () => {
    expect(checkReachable(solved)).toMatchObject({ physical: true, reachable: true, failed: [] });
    for (const move of ['U', "U'", 'U2', 'R', 'F', 'D', 'L', 'B', "B'", 'F2']) {
      expect(checkReachable(applyMoves(solved, move)), move).toMatchObject({ reachable: true });
    }
  });

  it('hold for 1,000 random reachable states', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const random = seededRandom(seed);
      const report = checkReachable(scrambled(seed, 5 + Math.floor(random() * 40)));
      expect(report.reachable, `seed ${seed}`).toBe(true);
      expect(report).toMatchObject({ cornerTwistSum: 0, edgeFlipSum: 0, failed: [] });
    }
  });

  // The four classic "impossible" changes, made by moving stickers directly.
  const impossible: [string, (state: CubeState) => CubeState, string][] = [
    ['twisting one corner', (s) => twistCorner(s), 'corner-twist'],
    ['flipping one edge', (s) => flipEdge(s), 'edge-flip'],
    ['swapping two edges', (s) => swapPieces(s, 'UF', 'UR'), 'permutation-parity'],
    ['swapping two corners', (s) => swapPieces(s, 'URF', 'UBR'), 'permutation-parity'],
  ];

  it.each(impossible)('%s is reported unreachable, naming the right invariant', (_name, change, invariant) => {
    // On the solved cube, and on scrambled cubes: the answer must not depend on the rest of the cube.
    for (const base of [solved, scrambled(11), scrambled(12), scrambled(13)]) {
      const report = checkReachable(change(base));
      expect(report).toMatchObject({ physical: true, reachable: false, failed: [invariant] });
    }
    expect(reachabilityProblems(change(solved))).toEqual([
      `cannot be reached by turning a real cube: ${INVARIANT_RULE[invariant as keyof typeof INVARIANT_RULE]}`,
    ]);
  });

  it('twisting a corner the other way also breaks the twist rule, and three twists restore it', () => {
    const once = twistCorner(solved);
    const twice = twistCorner(once);
    expect(checkReachable(twice)).toMatchObject({ reachable: false, failed: ['corner-twist'] });
    expect(twistCorner(twice)).toEqual(solved);
    // One corner twisted each way is allowed.
    const two = twistCorner(twistCorner(twistCorner(solved, 'URF'), 'DBL'), 'DBL');
    expect(checkReachable(two)).toMatchObject({ reachable: true });
  });

  it('two flipped edges, or a swap of edges together with a swap of corners, are reachable', () => {
    expect(checkReachable(flipEdge(flipEdge(solved, 'UF'), 'DB'))).toMatchObject({ reachable: true });
    const both = swapPieces(swapPieces(solved, 'UF', 'UR'), 'URF', 'UBR');
    expect(checkReachable(both)).toMatchObject({ reachable: true });
  });

  it('several broken rules are all reported', () => {
    const state = swapPieces(flipEdge(twistCorner(solved), 'DB'), 'UL', 'UB');
    expect(checkInvariants(toCubies(state)).failed).toEqual(['corner-twist', 'edge-flip', 'permutation-parity']);
  });
});

describe('combining and undoing states', () => {
  it('composing the states of two sequences gives the state of one after the other', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const x = randomScramble(12, seed);
      const y = randomScramble(15, seed + 1000);
      expect(composeStates(applyMoves(solved, x), applyMoves(solved, y))).toEqual(applyMoves(solved, `${x} ${y}`));
    }
  });

  it('a state composed with its inverse is the solved cube, in either order', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const state = scrambled(seed);
      expect(composeStates(state, invertState(state))).toEqual(solved);
      expect(composeStates(invertState(state), state)).toEqual(solved);
    }
  });

  it('the inverse of a sequence\'s state is the state of the sequence undone', () => {
    expect(invertState(applyMoves(solved, "R U R' U'"))).toEqual(applyMoves(solved, "U R U' R'"));
    expect(invertState(solved)).toEqual(solved);
  });

  it('the solved cube changes nothing, and the order of composing matters', () => {
    const [a, b] = [scrambled(3), scrambled(4)];
    expect(composeStates(a, solved)).toEqual(a);
    expect(composeStates(solved, a)).toEqual(a);
    expect(composeStates(a, b)).not.toEqual(composeStates(b, a));
  });

  it('works on unreachable cubes too', () => {
    const twisted = toCubies(twistCorner(scrambled(5)));
    expect(composeCubies(twisted, invertCubies(twisted))).toEqual(solvedCubies());
    expect(composeCubies(invertCubies(twisted), twisted)).toEqual(solvedCubies());
  });
});
