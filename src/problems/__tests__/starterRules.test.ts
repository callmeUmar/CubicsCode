/**
 * The validator rules added with the starter sets (Stage 3, Step 1.8b), each
 * with a fixture broken in one way and the message it must fail with:
 *
 *   - a problem with no move target (target: "none");
 *   - an impossible position must name the rule it breaks, in the checker's words;
 *   - every title on the site must be different.
 *
 * (The rule that a cycle problem has one answer however it is judged is tested
 * with the other rules for cycle problems, in puzzleProblems.test.ts.)
 */
import { describe, expect, it } from 'vitest';
import { ALL_PROBLEMS, PROBLEMS, summaryRow, validateProblem, validateSet, validateTitles, type MatchProblem, type PossibleProblem, type Problem } from '..';
import { brokenRuleName, brokenRuleSays, brokenRulesName, resolvePuzzleMatch } from '../resolvePuzzle';
// The rules for puzzles other than the 3x3 install themselves when imported.
import '../validatePuzzle';

const byNumber = (number: number) => ALL_PROBLEMS.find((problem) => problem.number === number)!;
const match = (number: number) => byNumber(number) as MatchProblem;
const possible = (number: number) => byNumber(number) as PossibleProblem;
const reasonsFor = <P extends Problem>(good: P, changes: Record<string, unknown>) => validateProblem({ ...good, ...changes } as P);

describe('a problem with no move target', () => {
  it('the four full solves of the bigger cubes are such problems, and pass', () => {
    for (const number of [70, 75, 79, 83]) {
      expect(match(number).target, String(number)).toBe('none');
      expect(validateProblem(match(number)), String(number)).toEqual([]);
      expect(resolvePuzzleMatch(match(number)).showsTarget).toBe(false);
    }
    expect(resolvePuzzleMatch(match(66)).showsTarget).toBe(true);
  });

  it('is listed with its reference marked as no target', () => {
    expect(summaryRow(match(75))).toMatchObject({ bestKnownMoves: '60 (no target)', provenOptimal: 'no' });
    expect(summaryRow(match(70)).bestKnownMoves).toMatch(/^\d+ \(no target\)$/);
    expect(summaryRow(match(66))).toMatchObject({ bestKnownMoves: '3', provenOptimal: 'yes' });
  });

  it('cannot claim that its reference is the shortest', () => {
    expect(reasonsFor(match(75), { provenOptimal: true })).toEqual(['a problem with no move target (target: "none") cannot claim that its reference is the shortest']);
  });

  it('must still have a reference that solves it, counted correctly', () => {
    expect(reasonsFor(match(75), { referenceSolution: 'R U' })).toContain('the reference solution does not take the start to the goal');
    expect(reasonsFor(match(75), { bestKnownMoves: 59 })).toEqual(['bestKnownMoves is 59 but the reference solution has 60 moves (block-turn metric)']);
  });

  it('is refused where the reference can be compared with the shortest solution: by search on the bigger cubes', () => {
    // A three-move warm-up cannot hide its target.
    expect(reasonsFor(match(66), { target: 'none', provenOptimal: undefined })).toEqual([
      'a reference of 3 moves on the 4x4 cube can be compared with the shortest solution, so the problem must show its move target (remove target: "none")',
    ]);
    expect(reasonsFor(match(81), { target: 'none', provenOptimal: undefined })).toEqual([
      'a reference of 4 moves on the 7x7 cube can be compared with the shortest solution, so the problem must show its move target (remove target: "none")',
    ]);
  });

  it('is refused on the 2x2 whatever the length, because its solver is exact', () => {
    expect(reasonsFor(match(65), { target: 'none', provenOptimal: undefined })).toEqual([
      'a reference of 8 moves on the 2x2 cube can be compared with the shortest solution, so the problem must show its move target (remove target: "none")',
    ]);
  });

  it('and that holds for a 2x2 reference of any length, long ones included', () => {
    // The shortest solution, and then a sequence that changes nothing, done six times: 32 moves. No search
    // could compare that with the shortest, but the exact solver can, so the target may still not be hidden.
    const long = `${match(65).referenceSolution} ${Array.from({ length: 6 }, () => "R U R' U'").join(' ')}`;
    expect(reasonsFor(match(65), { target: 'none', provenOptimal: undefined, referenceSolution: long, bestKnownMoves: 32 })).toEqual([
      'a reference of 32 moves on the 2x2 cube can be compared with the shortest solution, so the problem must show its move target (remove target: "none")',
    ]);
    // Without the marker the same long reference is refused for what it is: not the shortest.
    expect(reasonsFor(match(65), { provenOptimal: undefined, referenceSolution: long, bestKnownMoves: 32 })[0]).toMatch(/^the reference solution is not the shortest: .* \(8 moves\) also reaches the goal$/);
  });

  it('target can only be "none"', () => {
    expect(reasonsFor(match(75), { target: 'best known' })).toContain('target must be "none" or be left out (got "best known")');
    expect(reasonsFor(match(75), { target: false })).toContain('target must be "none" or be left out (got false)');
  });

  it('without the marker, a long reference is an ordinary best-known solution: allowed, and not what these problems are', () => {
    // The validator cannot prove or refute 60 moves, so it accepts the claim "best known". The marker is what
    // says the number is nothing to aim for.
    expect(reasonsFor(match(75), { target: undefined })).toEqual([]);
    expect(resolvePuzzleMatch({ ...match(75), target: undefined }).showsTarget).toBe(true);
  });
});

describe('an impossible position names the rule it breaks', () => {
  it('73 and 82 do, in the checker\'s words', () => {
    expect(validateProblem(possible(73))).toEqual([]);
    expect(validateProblem(possible(82))).toEqual([]);
    expect(summaryRow(possible(73)).answer).toBe('impossible: breaks the total twist of the 12 pieces with 2 stickers');
    expect(summaryRow(possible(82)).answer).toBe('impossible: breaks the 6 pieces with 1 sticker that are held still');
  });

  it('leaving the rule out is refused, and the message gives the checker\'s words to put in', () => {
    expect(reasonsFor(possible(73), { breaks: undefined })).toEqual([
      'an impossible position must name the rule it breaks; the checker says: breaks: "the total twist of the 12 pieces with 2 stickers"',
    ]);
    expect(reasonsFor(possible(82), { breaks: ' ' })).toEqual([
      'an impossible position must name the rule it breaks; the checker says: breaks: "the 6 pieces with 1 sticker that are held still"',
    ]);
  });

  it('naming another rule is refused: the name is worked out, not taken on trust', () => {
    expect(reasonsFor(possible(73), { breaks: possible(82).breaks })).toEqual([
      'breaks says "the 6 pieces with 1 sticker that are held still", but the checker finds that this position breaks "the total twist of the 12 pieces with 2 stickers"',
    ]);
    expect(reasonsFor(possible(82), { breaks: 'the centres' })).toEqual([
      'breaks says "the centres", but the checker finds that this position breaks "the 6 pieces with 1 sticker that are held still"',
    ]);
  });

  it('a possible position breaks no rule and cannot name one', () => {
    expect(reasonsFor(possible(74), { breaks: 'the total twist of the 12 pieces with 2 stickers' })).toEqual(['a possible position breaks no rule, so it cannot name one (remove "breaks")']);
  });

  it('the name and the sentence for the reader are made from what the checker computed', () => {
    const flip = { kind: 'twist', moveOrbit: 2, modulus: 2, pieces: 12, stickers: 2, value: 1, wanted: 0 } as const;
    const twist = { kind: 'twist', moveOrbit: 0, modulus: 3, pieces: 8, stickers: 3, value: 2, wanted: 0 } as const;
    const frame = { kind: 'frame', pieces: 6, stickers: 1 } as const;
    const sign = { kind: 'sign', moveOrbit: 1, modulus: 2, pieces: 12, stickers: 2, value: 1, wanted: 0 } as const;
    expect([flip, twist, frame, sign].map(brokenRuleName)).toEqual([
      'the total twist of the 12 pieces with 2 stickers',
      'the total twist of the 8 pieces with 3 stickers',
      'the 6 pieces with 1 sticker that are held still',
      'the shuffle of the 12 pieces with 2 stickers',
    ]);
    expect(brokenRulesName([twist, flip])).toBe('the total twist of the 8 pieces with 3 stickers and the total twist of the 12 pieces with 2 stickers');
    expect(brokenRuleSays(flip)).toBe(
      'Each of the 12 middle edge pieces sits in its place either the right way round or flipped. Every turn flips an even number of them, so the number that are flipped is always even. In this position it is odd.',
    );
    expect(brokenRuleSays(twist)).toBe(
      'Each of the 8 corners can sit in its place turned 3 ways. However the layers are turned, the turns of all 8 add up to a whole number of full turns. In this position they are off by 2 out of 3.',
    );
    expect(brokenRuleSays(frame)).toBe(
      'The 6 pieces in the very middle of the faces are fixed to the core: however the layers are turned, they never move against each other. In this position they are arranged in a way that no way of holding the cube gives.',
    );
    expect(brokenRuleSays(sign)).toMatch(/^Turning layers can only shuffle the 12 middle edge pieces in step with the other pieces/);
  });
});

describe('every title on the site is different', () => {
  const copy = (problem: Problem, changes: Partial<Problem>) => ({ ...problem, id: `${problem.id}-copy`, number: 990, ...changes }) as Problem;
  const titles = validateTitles;

  it('the 83 problems have 83 titles', () => {
    expect(titles(ALL_PROBLEMS)).toEqual([]);
    expect(new Set(ALL_PROBLEMS.map((problem) => problem.title)).size).toBe(83);
  });

  it('a second problem with a title already taken is refused, whatever its puzzle', () => {
    // The 2x2's own "Repeat Two Turns" would have had the 3x3's title: that is why it names its puzzle.
    const sameTitle = copy(byNumber(63), { title: 'Repeat Two Turns' });
    expect(titles([...ALL_PROBLEMS, sameTitle])).toEqual([
      { problemId: 'repeat-two-turns', reason: 'title "Repeat Two Turns" is shared by: repeat-two-turns, 2x2-repeat-two-turns-copy; every title must be different' },
    ]);
  });

  it('capitals and spacing do not make two titles different', () => {
    const shouting = copy(PROBLEMS[5], { title: '  the   SUNE ' });
    expect(titles([...PROBLEMS, shouting])).toEqual([{ problemId: 'the-sune', reason: 'title "The Sune" is shared by: the-sune, the-sune-copy; every title must be different' }]);
  });

  it('it is a check of its own: the checks of a set that the 3x3 track always had say nothing about titles', () => {
    // A copy under another id is reported there as the same puzzle, as it always was, and nothing more.
    const twin = copy(PROBLEMS[0], {});
    expect(validateSet([PROBLEMS[0], twin])).toEqual([{ problemId: 'one-twist-away-copy', reason: 'has the same start, goal and mask as "one-twist-away" (number 1)' }]);
    expect(titles([PROBLEMS[0], twin])).toEqual([{ problemId: 'one-twist-away', reason: 'title "One Twist Away" is shared by: one-twist-away, one-twist-away-copy; every title must be different' }]);
  });

  it('three problems with one title are reported once, with all three named', () => {
    const a = copy(byNumber(71), { id: 'a', number: 991, title: 'Three Moves Away' });
    const b = copy(byNumber(76), { id: 'b', number: 992, title: 'Three Moves Away' });
    const c = copy(byNumber(80), { id: 'c', number: 993, title: 'three moves away' });
    expect(titles([a, b, c])).toEqual([{ problemId: 'a', reason: 'title "Three Moves Away" is shared by: a, b, c; every title must be different' }]);
  });
});
