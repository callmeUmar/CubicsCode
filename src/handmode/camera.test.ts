import { describe, expect, it } from 'vitest';
import { cameraUnavailable, describeCameraError } from './camera';

const named = (name: string, message = 'details') => Object.assign(new Error(message), { name });

describe('what went wrong with the camera, in plain words', () => {
  it('denied, missing, busy and insecure, from the names getUserMedia uses', () => {
    expect(describeCameraError(named('NotAllowedError')).problem).toBe('denied');
    expect(describeCameraError(named('NotFoundError')).problem).toBe('missing');
    expect(describeCameraError(named('OverconstrainedError')).problem).toBe('missing');
    expect(describeCameraError(named('NotReadableError')).problem).toBe('busy');
    expect(describeCameraError(named('AbortError')).problem).toBe('busy');
    expect(describeCameraError(named('SecurityError')).problem).toBe('insecure');
  });

  it('a denied camera says how to allow it', () => {
    expect(describeCameraError(named('NotAllowedError')).message).toMatch(/allow the camera/);
  });

  it("anything else passes on the browser's own words", () => {
    expect(describeCameraError(named('WeirdError', 'the driver crashed'))).toEqual({ problem: 'other', message: 'The camera could not be started: the driver crashed.' });
    expect(describeCameraError('not even an error').message).toBe('The camera could not be started: not even an error.');
  });

  it('before asking: an insecure page, or a browser with no camera support', () => {
    expect(cameraUnavailable({ isSecureContext: false, hasGetUserMedia: true })?.problem).toBe('insecure');
    expect(cameraUnavailable({ isSecureContext: true, hasGetUserMedia: false })?.problem).toBe('unsupported');
    expect(cameraUnavailable({ isSecureContext: true, hasGetUserMedia: true })).toBeNull();
  });
});
