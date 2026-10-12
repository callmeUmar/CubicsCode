/**
 * Old against new. The 3x3 engine in src/engine is now a facade over the shared
 * core; the files beside this test are its layout and move tables as they were
 * before that, frozen. Everything the facade took over must be the same as it
 * was: the sticker layout, the 18 move tables, and every helper that reads them.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CUBE_FACES } from '../../core';
import * as engine from '../../engine';
import { randomScramble, parseMoves, seededRandom, stateToString, type CubeState, type Move, type Turns } from '../../engine';
import * as old from '.';

const EVERY_FACE_TURN: readonly Move[] = old.FACES.flatMap((face) => ([1, 2, 3] as Turns[]).map((turns) => ({ face, turns })));
const UNITS = [-1, 0, 1];
const EVERY_CUBIE = UNITS.flatMap((x) => UNITS.flatMap((y) => UNITS.map((z) => [x, y, z] as const)));
/** Equal as numbers. A zero and a "minus zero" are the same number. */
const sameNumbers = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

describe('3x3 facade against the frozen old engine: vocabulary', () => {
  it('has the same faces in the same order, in the engine and in the core', () => {
    expect([...engine.FACES]).toEqual([...old.FACES]);
    expect([...CUBE_FACES]).toEqual([...old.FACES]);
    expect(engine.STICKER_COUNT).toBe(old.STICKER_COUNT);
    expect(engine.OPPOSITE_FACE).toEqual(old.OPPOSITE_FACE);
  });
});

describe('3x3 facade against the frozen old engine: layout', () => {
  it('has the same 54 stickers, field for field', () => {
    expect(engine.STICKERS.length).toBe(54);
    expect(engine.STICKERS).toEqual(old.STICKERS);
  });

  it('has no "minus zero" among its coordinates', () => {
    for (const sticker of engine.STICKERS) {
      for (const v of [...sticker.cubie, ...sticker.normal]) expect(Object.is(v, -0)).toBe(false);
    }
  });

  it('has the same face directions, sticker numbers and centre stickers', () => {
    expect(engine.FACE_NORMAL).toEqual(old.FACE_NORMAL);
    expect(engine.CENTER_INDICES).toEqual(old.CENTER_INDICES);
    for (const face of old.FACES) {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) expect(engine.stickerIndex(face, row, col)).toBe(old.stickerIndex(face, row, col));
      }
    }
  });

  it('sorts cubies into layers and kinds the same way', () => {
    for (const cubie of EVERY_CUBIE) {
      if (cubie.every((v) => v === 0)) continue;
      expect(engine.pieceKind(cubie)).toBe(old.pieceKind(cubie));
      for (const face of old.FACES) expect(engine.inLayer(cubie, face)).toBe(old.inLayer(cubie, face));
    }
  });
});

describe('3x3 facade against the frozen old engine: moves', () => {
  it('has the same 18 move tables, as plain arrays', () => {
    expect(EVERY_FACE_TURN.length).toBe(18);
    for (const { face, turns } of EVERY_FACE_TURN) {
      const table = engine.MOVE_TABLES[face][turns];
      expect(Array.isArray(table)).toBe(true);
      expect(table, `${face}${turns}`).toEqual(old.MOVE_TABLES[face][turns]);
    }
    expect(Object.keys(engine.MOVE_TABLES)).toEqual(Object.keys(old.MOVE_TABLES));
  });

  it('rotates vectors the same way for every face', () => {
    for (const face of old.FACES) {
      for (const v of EVERY_CUBIE) {
        const now = engine.rotateQuarter(v, face);
        expect(sameNumbers(now, old.rotateQuarter(v, face)), `${face} on ${v.join(',')}`).toBe(true);
        expect(now.some((x) => Object.is(x, -0))).toBe(false);
      }
    }
  });

  it('applies every face turn the same way to 300 random cubes', () => {
    const random = seededRandom(5150);
    for (let i = 0; i < 300; i++) {
      // A state with 54 different labels shows any sticker out of place, where colours could hide one.
      const labelled = Array.from({ length: 54 }, (_, index) => `s${index}`) as unknown as CubeState;
      let now = labelled;
      let before = labelled;
      for (const move of parseMoves(randomScramble(1 + Math.floor(random() * 40), 7000 + i))) {
        now = engine.applyMove(now, move);
        before = old.applyMove(before, move);
      }
      expect(now).toEqual(before);
      for (const move of EVERY_FACE_TURN) expect(engine.applyMove(now, move)).toEqual(old.applyMove(before, move));
    }
  });

  it('gives the same cube after 300 seeded scrambles', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const moves = parseMoves(randomScramble(30, seed));
      const now = moves.reduce((state, move) => engine.applyMove(state, move), engine.solvedState());
      const before = moves.reduce((state, move) => old.applyMove(state, move), engine.solvedState());
      expect(stateToString(now)).toBe(stateToString(before));
    }
  });
});

describe('the oracle stays out of the app', () => {
  const root = join(__dirname, '..', '..', '..');
  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
  const imports = (path: string) => [...readFileSync(path, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);

  it('no file outside tests imports it', () => {
    const offenders = [...sources(join(root, 'src')), ...sources(join(root, 'scripts'))]
      .filter((path) => !/\.test\.tsx?$/.test(path) && !path.includes(join('src', 'oracle')))
      .filter((path) => imports(path).some((from) => from.includes('oracle')))
      .map((path) => relative(root, path));
    expect(offenders).toEqual([]);
  });

  it('it imports nothing but itself, so it cannot follow the engine it is compared with', () => {
    const oracleFiles = sources(join(root, 'src', 'oracle')).filter((path) => !/\.test\.ts$/.test(path));
    expect(oracleFiles.length).toBeGreaterThan(0);
    for (const path of oracleFiles) {
      for (const from of imports(path)) expect(from.startsWith('./'), `${relative(root, path)} imports ${from}`).toBe(true);
    }
  });

  it('the engine really is built on the core now', () => {
    const engineImports = (file: string) => imports(join(root, 'src', 'engine', file));
    expect(engineImports('moves.ts').some((from) => from.startsWith('../core/'))).toBe(true);
    expect(engineImports('layout.ts').some((from) => from.startsWith('../core/'))).toBe(true);
    // And the core still knows nothing of the engine.
    const coreFiles = sources(join(root, 'src', 'core')).filter((path) => !/\.test\.ts$/.test(path));
    for (const path of coreFiles) {
      for (const from of imports(path)) expect(/engine|oracle|problems|components|pages/.test(from), `${relative(root, path)} imports ${from}`).toBe(false);
    }
  });
});
