import { describe, expect, it, vi } from 'vitest';
import { connectTracker, type GrabFrame, type TrackerWorker } from './trackerClient';
import type { FromTracker, ToTracker, TrackerImage } from './trackerProtocol';
import type { HandsFrame } from './types';

/** A stand-in for the tracker worker: records what it is sent, answers when told to. */
class FakeWorker implements TrackerWorker {
  readonly sent: { message: ToTracker; transfer: unknown }[] = [];
  terminated = false;
  onmessage: TrackerWorker['onmessage'] = null;
  onerror: TrackerWorker['onerror'] = null;

  postMessage(message: ToTracker, transfer?: unknown): void {
    this.sent.push({ message, transfer });
  }
  terminate(): void {
    this.terminated = true;
  }
  reply(data: FromTracker): void {
    this.onmessage?.call(this as unknown as Worker, { data } as MessageEvent<FromTracker>);
  }
  breaks(message: string): void {
    this.onerror?.call(this as unknown as Worker, { message } as ErrorEvent);
  }
}

const VIDEO = { videoWidth: 640, videoHeight: 480 } as HTMLVideoElement;
const READY: FromTracker = { type: 'ready', delegate: 'GPU', loadMs: 412, bones: [[0, 1]] };
const FRAME: HandsFrame = { t: 10, width: 640, height: 480, hands: [] };

function image(): TrackerImage & { close: ReturnType<typeof vi.fn> } {
  return { close: vi.fn() } as unknown as TrackerImage & { close: ReturnType<typeof vi.fn> };
}

/** A worker, a client connected to it and ready, a clock to move, and the images grabbed. */
async function ready() {
  const worker = new FakeWorker();
  const grabbed: ReturnType<typeof image>[] = [];
  const grab: GrabFrame = () => {
    const made = image();
    grabbed.push(made);
    return made;
  };
  let clock = 1000;
  const connecting = connectTracker(worker, grab, () => clock);
  worker.reply(READY);
  const client = await connecting;
  return { worker, client, grabbed, setClock: (t: number) => (clock = t) };
}

/** Let promise callbacks run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('starting the tracker', () => {
  it('resolves when the worker says it is ready, with what it said', async () => {
    const { client } = await ready();
    expect(client.delegate).toBe('GPU');
    expect(client.loadMs).toBe(412);
    expect(client.bones).toEqual([[0, 1]]);
    expect(client.busy).toBe(false);
  });

  it('rejects with the worker\'s reason when the tracker cannot be loaded, and stops the worker', async () => {
    const worker = new FakeWorker();
    const connecting = connectTracker(worker, () => image());
    worker.reply({ type: 'failed', message: 'model not found' });
    await expect(connecting).rejects.toThrow('model not found');
    expect(worker.terminated).toBe(true);
  });

  it('rejects when the worker itself breaks while starting', async () => {
    const worker = new FakeWorker();
    const connecting = connectTracker(worker, () => image());
    worker.breaks('script error');
    await expect(connecting).rejects.toThrow('The hand tracker stopped: script error');
    expect(worker.terminated).toBe(true);
  });
});

describe('tracking frames', () => {
  it('hands the frame over with its time and size, transferring the image', async () => {
    const { worker, client, grabbed } = await ready();
    client.track(VIDEO, 33);
    await settle();
    expect(worker.sent).toHaveLength(1);
    const [{ message, transfer }] = worker.sent;
    expect(message).toEqual({ type: 'frame', image: grabbed[0], t: 33, width: 640, height: 480 });
    expect(transfer).toEqual([grabbed[0]]);
  });

  it('gives back the hands, the tracking time, and the time from handing over to the answer', async () => {
    const { worker, client, setClock } = await ready();
    setClock(2000);
    const tracking = client.track(VIDEO, 33)!;
    await settle();
    setClock(2045);
    worker.reply({ type: 'tracked', frame: FRAME, ms: 30 });
    await expect(tracking).resolves.toEqual({ frame: FRAME, trackMs: 30, roundTripMs: 45 });
  });

  it('takes one frame at a time: a frame offered while busy is skipped, not queued', async () => {
    const { worker, client, grabbed } = await ready();
    const first = client.track(VIDEO, 33);
    expect(first).not.toBeNull();
    expect(client.busy).toBe(true);
    expect(client.track(VIDEO, 66)).toBeNull();
    await settle();
    expect(worker.sent).toHaveLength(1);
    expect(grabbed).toHaveLength(1);

    worker.reply({ type: 'tracked', frame: FRAME, ms: 30 });
    await first;
    expect(client.busy).toBe(false);
    expect(client.track(VIDEO, 99)).not.toBeNull();
  });

  it('rejects a frame the tracker could not track, and goes on with the next', async () => {
    const { worker, client } = await ready();
    const tracking = client.track(VIDEO, 33)!;
    await settle();
    worker.reply({ type: 'trackFailed', message: 'bad frame' });
    await expect(tracking).rejects.toThrow('bad frame');
    expect(client.busy).toBe(false);
    expect(client.track(VIDEO, 66)).not.toBeNull();
  });

  it('rejects a frame that could not be taken from the video, and goes on with the next', async () => {
    const worker = new FakeWorker();
    let fail = true;
    const connecting = connectTracker(worker, () => {
      if (fail) throw new Error('no frame yet');
      return image();
    });
    worker.reply(READY);
    const client = await connecting;
    await expect(client.track(VIDEO, 33)).rejects.toThrow('no frame yet');
    expect(worker.sent).toHaveLength(0);
    fail = false;
    expect(client.track(VIDEO, 66)).not.toBeNull();
  });

  it('rejects the frame being tracked when the worker breaks, and takes no more', async () => {
    const { worker, client } = await ready();
    const tracking = client.track(VIDEO, 33)!;
    await settle();
    worker.breaks('out of memory');
    await expect(tracking).rejects.toThrow('The hand tracker stopped: out of memory');
    expect(worker.terminated).toBe(true);
    expect(client.track(VIDEO, 66)).toBeNull();
  });
});

describe('closing', () => {
  it('stops the worker and takes no more frames', async () => {
    const { worker, client } = await ready();
    client.close();
    expect(worker.terminated).toBe(true);
    expect(client.track(VIDEO, 33)).toBeNull();
  });

  it('closes, instead of sending, an image still being taken when the tracker closed', async () => {
    const worker = new FakeWorker();
    let finish!: (made: TrackerImage) => void;
    const connecting = connectTracker(worker, () => new Promise<TrackerImage>((resolve) => (finish = resolve)));
    worker.reply(READY);
    const client = await connecting;
    client.track(VIDEO, 33);
    client.close();
    const late = image();
    finish(late);
    await settle();
    expect(worker.sent).toHaveLength(0);
    expect(late.close).toHaveBeenCalledTimes(1);
  });
});
