import { describe, expect, it } from 'vitest';
import { DEFAULT_FEEL } from './feel';
import { START, stepHands } from './pipeline';
import { IDENTITY, angleOf } from './quat';
import { allFixtures, fixtureFrames } from './testing/fixtures';

/** Each fixture's frames through the lab page's own step, smoothing on, at the default feel: the moves made, and whether a twist was ever under way. */
function detect(frames: ReturnType<typeof fixtureFrames>) {
  let state = START;
  const moves: string[] = [];
  let twisted = false;
  for (const frame of frames) {
    const stepped = stepHands(state, frame, { smooth: true, feel: DEFAULT_FEEL, camera: IDENTITY });
    state = stepped.state;
    if (stepped.outcome?.move) moves.push(stepped.outcome.move);
    if (state.twist.phase === 'twisting') twisted = true;
  }
  return { moves, twisted, cubeTurned: angleOf(state.view.cube) / (Math.PI / 180) };
}

describe('the layer-turn detector on its fixtures', () => {
  const fixtures = allFixtures();

  it('has fixtures to run: moves, and the spec\'s cases of no move (returning, resting, waving, scratching your face)', () => {
    const names = fixtures.map((f) => f.name);
    for (const name of ['r.json', 'r-prime.json', 'rest.json', 'wave.json', 'scratch-face.json', 'handover.json']) expect(names).toContain(name);
  });

  for (const { name, fixture } of fixtures) {
    it(`${name}: ${fixture.description}`, () => {
      const { moves, twisted, cubeTurned } = detect(fixtureFrames(fixture));
      expect(moves).toEqual(fixture.expected);
      if (fixture.neverTwisting) expect(twisted).toBe(false);
      // A layer turn never turns the whole cube as well (it may creep within the dead zone, 4.2 degrees at the default 2x).
      if (fixture.expected.length > 0) expect(cubeTurned).toBeLessThan(4.3);
    });
  }
});
