/**
 * The last moments of hand data, for the owner to save as a file and send:
 * real recordings become the detector's test fixtures (spec, section 8).
 * Landmarks only (21 points per hand, as the tracker gave them), never an
 * image; kept in memory, and written to a file only when the user asks. Pure,
 * apart from the class's own buffer.
 */
import type { HandsFrame } from './types';

/** The file's format: what fixtures are read from (testing/fixtures.ts). */
export interface HandsRecording {
  readonly format: 'cubecode-hands-1';
  /** What it is: for a fixture, what happens in it and what the detector should say. */
  readonly description: string;
  /** For a fixture: the view-relative moves the detector must make, in order (empty: none at all). */
  readonly expected?: readonly string[];
  readonly frames: readonly HandsFrame[];
}

/** Numbers to `digits` decimals, which is far finer than the tracker's own precision and keeps files small. */
function rounded(frame: HandsFrame, digits: number): HandsFrame {
  const k = 10 ** digits;
  const r = (n: number) => Math.round(n * k) / k;
  return {
    t: Math.round(frame.t * 10) / 10,
    width: frame.width,
    height: frame.height,
    hands: frame.hands.map((hand) => ({
      side: hand.side,
      sideScore: r(hand.sideScore),
      image: hand.image.map((p) => ({ x: r(p.x), y: r(p.y), z: r(p.z) })),
      world: hand.world.map((p) => ({ x: r(p.x), y: r(p.y), z: r(p.z) })),
    })),
  };
}

export function recording(frames: readonly HandsFrame[], description: string, expected?: readonly string[], digits = 5): HandsRecording {
  return { format: 'cubecode-hands-1', description, ...(expected ? { expected } : {}), frames: frames.map((f) => rounded(f, digits)) };
}

/** The frames of the last `keepMs`. */
export class HandsRecorder {
  private frames: HandsFrame[] = [];
  constructor(private readonly keepMs = 30_000) {}

  add(frame: HandsFrame): void {
    this.frames.push(frame);
    while (this.frames.length > 0 && frame.t - this.frames[0].t > this.keepMs) this.frames.shift();
  }

  get length(): number {
    return this.frames.length;
  }

  /** The seconds held. */
  seconds(): number {
    return this.frames.length < 2 ? 0 : (this.frames[this.frames.length - 1].t - this.frames[0].t) / 1000;
  }

  take(description: string): HandsRecording {
    return recording(this.frames, description);
  }
}
