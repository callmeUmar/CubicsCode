/** The tracker's result in our own terms (types.ts). Pure, so that it can be tested without the tracker. */
import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { HandsFrame, Point, TrackedHand } from './types';

const point = ({ x, y, z }: Point): Point => ({ x, y, z });

/**
 * One frame's hands. The image given to the tracker must not be mirrored: the
 * tracker then names each hand as its owner would ("Left and Right handedness
 * correspond to the subject's hands, not the viewer", in the library's own
 * documentation). A hand whose side is not given is left out.
 */
export function toHandsFrame(
  result: Pick<HandLandmarkerResult, 'landmarks' | 'worldLandmarks' | 'handedness'>,
  t: number,
  width: number,
  height: number,
): HandsFrame {
  const hands: TrackedHand[] = [];
  result.landmarks.forEach((image, i) => {
    const best = result.handedness[i]?.[0];
    const side = best?.categoryName;
    if (side !== 'Left' && side !== 'Right') return;
    hands.push({ side, sideScore: best.score, image: image.map(point), world: (result.worldLandmarks[i] ?? []).map(point) });
  });
  return { t, width, height, hands };
}
