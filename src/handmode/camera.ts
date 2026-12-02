/**
 * The webcam: turned on only when the user asks, turned off when they are done.
 * Frames go to the hand tracker in this browser and nowhere else; nothing is
 * recorded.
 */
import { CAMERA } from './config';

export type CameraProblem = 'unsupported' | 'insecure' | 'denied' | 'missing' | 'busy' | 'other';

export interface CameraError {
  readonly problem: CameraProblem;
  /** For the user, in plain words. */
  readonly message: string;
}

const MESSAGES: Record<Exclude<CameraProblem, 'other'>, string> = {
  unsupported: 'This browser cannot use a camera here. Hand mode needs a recent version of Chrome.',
  insecure: 'The camera can only be used on a secure page (an https address, or localhost).',
  denied: 'Camera access was not allowed. To use hand mode, allow the camera for this site in the browser, then try again.',
  missing: 'No camera was found. Connect one, then try again.',
  busy: 'The camera could not be started. It may be in use by another program: close that program, then try again.',
};

/**
 * What went wrong, from the error the browser gave. The names are those of
 * getUserMedia's errors; anything else is passed on as the browser said it.
 */
export function describeCameraError(error: unknown): CameraError {
  const name = typeof error === 'object' && error !== null && 'name' in error ? String((error as { name: unknown }).name) : '';
  const said = error instanceof Error ? error.message : String(error);
  switch (name) {
    case 'NotAllowedError':
      return { problem: 'denied', message: MESSAGES.denied };
    case 'NotFoundError':
    case 'OverconstrainedError':
      return { problem: 'missing', message: MESSAGES.missing };
    case 'NotReadableError':
    case 'AbortError':
      return { problem: 'busy', message: MESSAGES.busy };
    case 'SecurityError':
      return { problem: 'insecure', message: MESSAGES.insecure };
    default:
      return { problem: 'other', message: `The camera could not be started: ${said || 'no reason given'}.` };
  }
}

/** Why a camera cannot even be asked for here, or null if it can. */
export function cameraUnavailable(context: { readonly isSecureContext: boolean; readonly hasGetUserMedia: boolean }): CameraError | null {
  if (!context.isSecureContext) return { problem: 'insecure', message: MESSAGES.insecure };
  if (!context.hasGetUserMedia) return { problem: 'unsupported', message: MESSAGES.unsupported };
  return null;
}

/** Ask for the camera and show it in `video`. Rejects with the browser's error if it cannot be had. */
export async function startCamera(video: HTMLVideoElement, settings = CAMERA): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: settings.width }, height: { ideal: settings.height }, frameRate: { ideal: settings.frameRate } },
  });
  try {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    return stream;
  } catch (error) {
    stopCamera(stream, video);
    throw error;
  }
}

/** Turn the camera off: the light goes out. */
export function stopCamera(stream: MediaStream | null, video?: HTMLVideoElement | null): void {
  stream?.getTracks().forEach((track) => track.stop());
  if (video) video.srcObject = null;
}
