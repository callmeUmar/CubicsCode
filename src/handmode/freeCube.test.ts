import { describe, expect, it } from 'vitest';
import { applyMove, parseMoves, solvedState } from '../engine';
import { FRESH, freeCubeReducer, type FreeCube, type FreeCubeAction } from './freeCube';
import { HandsRecorder, recording } from './recorder';
import { syntheticFrame } from './testing/syntheticHands';

const run = (actions: readonly FreeCubeAction[], from: FreeCube = FRESH) => actions.reduce(freeCubeReducer, from);
const [R, U] = parseMoves('R U');

describe("the lab page's cube", () => {
  it('makes moves, animating each, and keeps them in order', () => {
    const cube = run([
      { type: 'move', move: R },
      { type: 'move', move: U },
    ]);
    expect(cube.state).toEqual(applyMove(applyMove(solvedState(), R), U));
    expect(cube.made).toEqual([R, U]);
    expect(cube.transition).toEqual({ seq: 2, kind: 'turn', move: U });
  });

  it('undo takes the last move back, animated the other way; with nothing made, it does nothing', () => {
    const cube = run([{ type: 'move', move: R }, { type: 'move', move: U }, { type: 'undo' }]);
    expect(cube.made).toEqual([R]);
    expect(cube.state).toEqual(applyMove(solvedState(), R));
    expect(cube.transition).toEqual({ seq: 3, kind: 'turn', move: { face: 'U', turns: 3 } });
    expect(run([{ type: 'undo' }])).toBe(FRESH);
    expect(run([{ type: 'move', move: R }, { type: 'undo' }, { type: 'undo' }]).state).toEqual(solvedState());
  });

  it('"2" makes the last turn a half turn, which undo then takes back whole', () => {
    const cube = run([{ type: 'move', move: R }, { type: 'double' }]);
    expect(cube.made).toEqual([{ face: 'R', turns: 2 }]);
    expect(cube.state).toEqual(applyMove(solvedState(), { face: 'R', turns: 2 }));
    expect(run([{ type: 'undo' }], cube).state).toEqual(solvedState());
    expect(run([{ type: 'double' }], cube)).toBe(cube);
    expect(run([{ type: 'double' }])).toBe(FRESH);
  });

  it('"solved again" starts afresh, redrawn rather than animated', () => {
    const cube = run([{ type: 'move', move: R }, { type: 'reset' }]);
    expect(cube.state).toEqual(solvedState());
    expect(cube.made).toEqual([]);
    expect(cube.transition).toEqual({ seq: 2, kind: 'jump' });
  });
});

describe('recording the hands', () => {
  it('keeps only the last moments', () => {
    const recorder = new HandsRecorder(1000);
    for (let i = 0; i <= 60; i++) recorder.add(syntheticFrame(i * 50, { side: 'Right', at: { x: 0.5, y: 0.5 } }));
    expect(recorder.length).toBe(21);
    expect(recorder.seconds()).toBeCloseTo(1, 9);
  });

  it('writes landmarks only, rounded, in the fixtures\' format', () => {
    const frame = syntheticFrame(12.3456, { side: 'Left', at: { x: 0.123456789, y: 0.5 } });
    const saved = recording([frame], 'a test', ['R']);
    expect(saved.format).toBe('cubecode-hands-1');
    expect(saved.expected).toEqual(['R']);
    expect(saved.frames[0].t).toBe(12.3);
    expect(saved.frames[0].hands[0].image[0].x).toBe(0.12346);
    expect(Object.keys(saved.frames[0].hands[0]).sort()).toEqual(['image', 'side', 'sideScore', 'world']);
    expect(JSON.parse(JSON.stringify(saved))).toEqual(saved);
  });
});
