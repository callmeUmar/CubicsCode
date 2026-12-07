import { describe, expect, it } from 'vitest';
import { DEFAULT_FEEL } from './feel';
import { LEFT_HANDED, RIGHT_HANDED, START, stepHands } from './pipeline';
import { IDENTITY, angleOf } from './quat';
import { allFixtures, fixtureFrames, type Fixture } from './testing/fixtures';

/**
 * Each fixture's frames through the lab page's own step, smoothing on, at the
 * default feel: the moves the user ends up with (a roll on to a half turn makes
 * the move just made R2, as on the page), whether a roll was ever under way,
 * and how far the whole cube turned.
 */
function detect(fixture: Fixture) {
  let state = START;
  const moves: string[] = [];
  let twisted = false;
  const roles = fixture.swapped ? LEFT_HANDED : RIGHT_HANDED;
  for (const frame of fixtureFrames(fixture)) {
    const stepped = stepHands(state, frame, { smooth: true, feel: DEFAULT_FEEL, camera: IDENTITY, roles });
    state = stepped.state;
    const outcome = stepped.outcome;
    if (outcome?.move && outcome.double) moves[moves.length - 1] = `${outcome.move.replace("'", '')}2`;
    else if (outcome?.move) moves.push(outcome.move);
    if (state.twist.phase === 'twisting') twisted = true;
  }
  return { moves, twisted, cubeTurned: angleOf(state.view.cube) / (Math.PI / 180) };
}

describe('hand roles on their fixtures', () => {
  const fixtures = allFixtures();

  it('has fixtures to run: moves, and the cases of no move (coming back, resting, the left hand turning the cube, waving, scratching your face)', () => {
    const names = fixtures.map((f) => f.name);
    for (const name of ['r.json', 'r-prime.json', 'r2.json', 'rest.json', 'left-turns-cube.json', 'wave.json', 'scratch-face.json', 'handover.json', 'swapped-r.json']) {
      expect(names).toContain(name);
    }
  });

  for (const { name, fixture } of fixtures) {
    it(`${name}: ${fixture.description}`, () => {
      const { moves, twisted, cubeTurned } = detect(fixture);
      expect(moves).toEqual(fixture.expected);
      if (fixture.neverTwisting) expect(twisted).toBe(false);
      // Only the hand that turns the cube turns it (it may creep within the dead zone, 4.2 degrees at the default 2x, when it is held).
      if (fixture.cubeTurns) expect(cubeTurned).toBeGreaterThan(30);
      else expect(cubeTurned).toBeLessThan(4.3);
    });
  }
});
