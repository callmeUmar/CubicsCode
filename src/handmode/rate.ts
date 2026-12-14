/** Frames per second and durations over the last moment, for the lab page's readouts. Pure. */

/** Events per second over the last `windowMs`, from the times at which they happened. */
export class RateMeter {
  private readonly times: number[] = [];
  constructor(private readonly windowMs = 1000) {}

  tick(t: number): void {
    this.times.push(t);
    this.drop(t);
  }

  /** Events per second, or 0 with fewer than two events in the window. */
  perSecond(now: number): number {
    this.drop(now);
    if (this.times.length < 2) return 0;
    const span = this.times[this.times.length - 1] - this.times[0];
    return span > 0 ? ((this.times.length - 1) * 1000) / span : 0;
  }

  private drop(now: number): void {
    while (this.times.length > 0 && now - this.times[0] > this.windowMs) this.times.shift();
  }
}

/** The mean and the longest of durations recorded over the last `windowMs`. */
export class DurationMeter {
  private readonly entries: { readonly t: number; readonly ms: number }[] = [];
  constructor(private readonly windowMs = 1000) {}

  add(ms: number, t: number): void {
    this.entries.push({ t, ms });
    this.drop(t);
  }

  summary(now: number): { readonly mean: number; readonly max: number; readonly count: number } {
    this.drop(now);
    if (this.entries.length === 0) return { mean: 0, max: 0, count: 0 };
    let sum = 0;
    let max = 0;
    for (const { ms } of this.entries) {
      sum += ms;
      max = Math.max(max, ms);
    }
    return { mean: sum / this.entries.length, max, count: this.entries.length };
  }

  private drop(now: number): void {
    while (this.entries.length > 0 && now - this.entries[0].t > this.windowMs) this.entries.shift();
  }
}
