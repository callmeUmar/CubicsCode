import { describe, expect, it } from 'vitest';
import { DurationMeter, RateMeter } from './rate';

describe('frames per second', () => {
  it('30 frames a second for a steady 33.3 ms apart', () => {
    const meter = new RateMeter();
    for (let i = 0; i <= 60; i++) meter.tick(i * (1000 / 30));
    expect(meter.perSecond(2000)).toBeCloseTo(30, 6);
  });

  it('counts only the last second', () => {
    const meter = new RateMeter();
    for (let i = 0; i <= 30; i++) meter.tick(i * 10); // a burst at 100 a second
    for (let i = 1; i <= 20; i++) meter.tick(300 + i * 100); // then 10 a second until 2300
    expect(meter.perSecond(2300)).toBeCloseTo(10, 6);
  });

  it('nothing to say with fewer than two frames, or none lately', () => {
    const meter = new RateMeter();
    expect(meter.perSecond(0)).toBe(0);
    meter.tick(0);
    expect(meter.perSecond(0)).toBe(0);
    meter.tick(100);
    expect(meter.perSecond(5000)).toBe(0);
  });
});

describe('durations', () => {
  it('the mean and the longest of the last second', () => {
    const meter = new DurationMeter();
    meter.add(50, 0); // falls out of the window
    meter.add(10, 1500);
    meter.add(20, 1600);
    meter.add(30, 1700);
    expect(meter.summary(1700)).toEqual({ mean: 20, max: 30, count: 3 });
  });

  it('nothing recorded gives zeros', () => {
    expect(new DurationMeter().summary(0)).toEqual({ mean: 0, max: 0, count: 0 });
  });
});
