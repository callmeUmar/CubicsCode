/**
 * Draws tracked hands over the video: the 21 landmarks and the bones between
 * them, and an arrow out of each palm showing the direction read from it
 * (each hand's own frame starts from it, grip.ts). The canvas is drawn in the camera's own coordinates; the page
 * mirrors the canvas and the video together, so they line up.
 */
import { handLength, handNormal, palmCentre } from './palm';
import type { HandsFrame, Side } from './types';

/** The site's orange and blue. */
const COLOUR: Record<Side, string> = { Right: '#f57f17', Left: '#1f5fd1' };
const SAYS: Record<Side, string> = { Right: 'right', Left: 'left' };

/**
 * `bones` are the pairs of landmarks to join: the tracker's skeleton (Tracker.bones), handed in so that
 * this file does not pull the tracking library into the page before the camera is turned on.
 */
export function drawHands(ctx: CanvasRenderingContext2D, frame: HandsFrame, bones: readonly (readonly [number, number])[], mirrored: boolean): void {
  const { width, height } = frame;
  const canvas = ctx.canvas;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.clearRect(0, 0, width, height);
  const scale = Math.max(1, width / 640);

  for (const hand of frame.hands) {
    const at = (i: number) => [hand.image[i].x * width, hand.image[i].y * height] as const;
    ctx.strokeStyle = COLOUR[hand.side];
    ctx.fillStyle = COLOUR[hand.side];
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    for (const [start, end] of bones) {
      ctx.moveTo(...at(start));
      ctx.lineTo(...at(end));
    }
    ctx.stroke();
    for (let i = 0; i < hand.image.length; i++) {
      ctx.beginPath();
      ctx.arc(...at(i), 4 * scale, 0, 2 * Math.PI);
      ctx.fill();
    }

    // The palm's direction, as seen from the camera: long when it lies across the image, short when it points at the camera.
    const centre = palmCentre(hand, width, height);
    const normal = handNormal(hand, width, height);
    if (normal) {
      const length = handLength(hand, width, height);
      const tip = [centre.x + normal.x * length, centre.y + normal.y * length] as const;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * scale;
      ctx.beginPath();
      ctx.moveTo(centre.x, centre.y);
      ctx.lineTo(...tip);
      ctx.stroke();
      ctx.strokeStyle = COLOUR[hand.side];
      ctx.lineWidth = 3 * scale;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(...tip, 6 * scale, 0, 2 * Math.PI);
      ctx.fill();
    }

    // The label, kept readable when the canvas is shown mirrored.
    const [x, y] = at(0);
    ctx.save();
    ctx.translate(x, y + 24 * scale);
    if (mirrored) ctx.scale(-1, 1);
    ctx.font = `${16 * scale}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = '#ffffff';
    const text = `${SAYS[hand.side]} ${hand.sideScore.toFixed(2)}`;
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}
