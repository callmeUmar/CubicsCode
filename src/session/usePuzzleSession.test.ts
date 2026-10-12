import { describe, expect, it } from 'vitest';
import { replayStepMs } from './usePuzzleSession';

describe('replayStepMs: how fast a replay goes', () => {
  it('a short sequence is played at the pace of the 3x3 pages', () => {
    for (const length of [1, 3, 12, 38]) expect(replayStepMs(length)).toBe(520);
  });

  it('a long one is played faster, so that the whole takes about twenty seconds', () => {
    expect(replayStepMs(60)).toBe(333);
    expect(replayStepMs(100)).toBe(200);
    expect(replayStepMs(160)).toBe(125);
    for (const length of [40, 60, 80, 100, 160, 250]) {
      const whole = replayStepMs(length) * length;
      expect(whole).toBeGreaterThan(19_000);
      expect(whole).toBeLessThanOrEqual(20_100);
    }
  });

  it('but never faster than the view can turn a layer', () => {
    expect(replayStepMs(251)).toBe(80);
    expect(replayStepMs(600)).toBe(80);
    expect(replayStepMs(100_000)).toBe(80);
  });

  it('never slower as the sequence gets longer, and safe for an empty one', () => {
    let previous = Infinity;
    for (let length = 1; length <= 700; length++) {
      const step = replayStepMs(length);
      expect(step).toBeLessThanOrEqual(previous);
      previous = step;
    }
    expect(replayStepMs(0)).toBe(520);
  });
});
