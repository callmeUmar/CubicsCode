/**
 * What the first page loads (Stage 3, rule R9): the code of the puzzles of the
 * shared core, their solvers, and three.js must stay out of it. They are
 * fetched when a page that needs them is first opened.
 *
 * The test follows the imports of the entry file the way a bundler does: an
 * ordinary import is followed; a dynamic `import(...)` and a type-only import
 * are not, because neither puts code in the first load. (`npm run build`
 * measures the real size; this catches the mistake before a build does.)
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname);

/** The file a relative import names, with the endings TypeScript allows left off. */
function fileOf(from: string, specifier: string): string | null {
  const base = resolve(dirname(from), specifier);
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(candidate) && /\.(tsx?|css)$/.test(candidate)) return candidate;
  }
  return null;
}

/** The modules a file imports with ordinary imports: [relative imports as files, package names]. */
function staticImports(file: string): { files: string[]; packages: string[] } {
  const code = readFileSync(file, 'utf8')
    // Comments may talk about imports without making any.
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const files: string[] = [];
  const packages: string[] = [];
  const add = (specifier: string) => {
    if (specifier.startsWith('.')) {
      const found = fileOf(file, specifier);
      if (found) files.push(found);
    } else {
      packages.push(specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/'));
    }
  };
  // `import a, { b } from 'x'`, `export { a } from 'x'`, `export * from 'x'`.
  for (const [, typeOnly, names, specifier] of code.matchAll(/^\s*(?:import|export)\s+(type\s+)?([^'";]+?)\s+from\s*['"]([^'"]+)['"]/gm)) {
    if (typeOnly) continue;
    // `import { type A, type B } from` brings in no code either.
    const braces = /^\{([^}]*)\}$/.exec(names.trim());
    if (braces && braces[1].split(',').every((name) => name.trim() === '' || name.trim().startsWith('type '))) continue;
    add(specifier);
  }
  // `import 'x'`: imported for what it does when it loads.
  for (const [, specifier] of code.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)) add(specifier);
  return { files, packages };
}

/** Everything reachable from `entry` by ordinary imports, as paths inside src, and the packages used on the way. */
function reachableFrom(entry: string): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const todo = [resolve(SRC, entry)];
  while (todo.length > 0) {
    const file = todo.pop()!;
    const name = relative(SRC, file);
    if (files.has(name)) continue;
    files.add(name);
    if (file.endsWith('.css')) continue;
    const found = staticImports(file);
    found.packages.forEach((name) => packages.add(name));
    todo.push(...found.files);
  }
  return { files, packages };
}

/** Code that must never be part of the first load. */
const LAZY_ONLY = [
  // The problems themselves: the first page has the generated index only (Step 1.8a).
  'problems/index.ts',
  'problems/tracks/3x3.ts',
  'problems/tracks/4x4.ts',
  'problems/data/4x4/69-one-flipped-edge.ts',
  'problems/data/01-one-twist-away.ts',
  'problems/data/60-mosaic-smiley.ts',
  'problems/indexBuilder.ts',
  'problems/validate.ts',
  'core/model.ts',
  'core/goals.ts',
  'core/group/toolkit.ts',
  'core/group/chain.ts',
  'core/solvers/search.ts',
  'core/solvers/optimal.ts',
  'core/solvers/threeCycles.ts',
  'core/solvers/cubes.ts',
  'puzzles/cubeKit.ts',
  'problems/resolvePuzzle.ts',
  'problems/validatePuzzle.ts',
  'mix/puzzleMix.ts',
  'mix/PuzzleMixView.tsx',
  'solvers/service.ts',
  'solvers/browser.ts',
  'session/puzzleSession.ts',
  'components/PuzzlePlay.tsx',
  'components/PuzzleCardBody.tsx',
  'components/Puzzle3D.tsx',
  'components/CubeNet.tsx',
  'pages/PuzzleProblemPage.tsx',
  'pages/ProblemPage.tsx',
  'pages/MixPage.tsx',
  'render/PuzzleScene.ts',
  'render/CubeScene.ts',
  'dev/SamplesPage.tsx',
  'dev/SandboxPage.tsx',
  'dev/puzzleSamples.ts',
  // The gallery and the still pictures of its cards: fetched when the gallery is first opened.
  'pages/GalleryPage.tsx',
  'components/ProblemCard.tsx',
  'render/staticCube.ts',
  // Only the gallery and the problem pages fetch problem data; the list needs the index alone.
  'problems/load.ts',
  // Hand mode, a prototype: only its own page fetches it.
  'handmode/LabHandsPage.tsx',
  'handmode/tracker.ts',
  'handmode/trackerClient.ts',
  'handmode/tracker.worker.ts',
  'handmode/camera.ts',
  'handmode/clutch.ts',
  'handmode/drawHands.ts',
];

describe('what the first page loads', () => {
  const first = reachableFrom('main.tsx');

  it('includes the pages that open first, the problem index and the puzzle registry', () => {
    for (const expected of ['App.tsx', 'router/index.tsx', 'pages/ProblemListPage.tsx', 'problems/catalog.ts', 'problems/problemIndex.ts', 'puzzles/registry.ts', 'puzzles/kits.ts']) {
      expect(first.files, expected).toContain(expected);
    }
  });

  it.each(LAZY_ONLY)('does not include %s', (file) => {
    expect(existsSync(join(SRC, file)), `${file} exists`).toBe(true);
    expect(first.files.has(file)).toBe(false);
  });

  it('does not include any problem\'s full data', () => {
    expect([...first.files].filter((file) => /^problems\/(data|tracks)\//.test(file))).toEqual([]);
  });

  it('does not include three.js or the 3x3 solver', () => {
    expect([...first.packages].filter((name) => name === 'three' || name === 'cubejs')).toEqual([]);
  });

  it('does not include the hand tracker or anything of hand mode', () => {
    expect(first.packages.has('@mediapipe/tasks-vision')).toBe(false);
    expect([...first.files].filter((file) => file.startsWith('handmode/'))).toEqual([]);
  });

  it('the walk does see such code where it really is imported', () => {
    // The same walk from a page that plays a puzzle finds what the first page must not have.
    const mix = reachableFrom('mix/PuzzleMixView.tsx');
    for (const expected of ['core/model.ts', 'components/PuzzlePlay.tsx', 'components/Puzzle3D.tsx', 'render/PuzzleScene.ts', 'session/puzzleSession.ts']) {
      expect(mix.files, expected).toContain(expected);
    }
    expect(mix.packages).toContain('three');
    // And the worker is where puzzles are made and solved.
    const worker = reachableFrom('solvers/solver.worker.ts');
    for (const expected of ['mix/puzzleMix.ts', 'solvers/service.ts', 'core/solvers/optimal.ts', 'core/solvers/threeCycles.ts', 'core/group/toolkit.ts']) {
      expect(worker.files, expected).toContain(expected);
    }
    // The worker draws nothing.
    expect(worker.packages.has('three') || worker.packages.has('react')).toBe(false);
  });
});

describe('problem data is fetched, never carried', () => {
  // The pages that are themselves fetched later must not bring the problems with them either: a problem page
  // opens, shows that it is loading, and then fetches the track it needs.
  it.each(['pages/ProblemPage.tsx', 'pages/GalleryPage.tsx', 'pages/ProblemListPage.tsx', 'pages/MixPage.tsx', 'pages/PuzzleProblemPage.tsx', 'components/PuzzleCardBody.tsx', 'mix/PuzzleMixView.tsx'])(
    '%s does not import the problems outright',
    (page) => {
      const reached = reachableFrom(page).files;
      expect([...reached].filter((file) => /^problems\/(data|tracks)\//.test(file) || file === 'problems/index.ts')).toEqual([]);
    },
  );

  it('the loader reaches a track only by fetching it', () => {
    const reached = reachableFrom('problems/load.ts').files;
    expect([...reached].filter((file) => /^problems\/(data|tracks)\//.test(file))).toEqual([]);
    // It does name each track's file, in a dynamic import.
    const loader = readFileSync(join(SRC, 'problems/load.ts'), 'utf8');
    for (const track of ['2x2', '3x3', '4x4', '5x5', '6x6', '7x7']) expect(loader).toContain(`import('./tracks/${track}')`);
  });

  it('the walk does see the problems where they really are imported', () => {
    const all = reachableFrom('problems/index.ts').files;
    expect(all).toContain('problems/tracks/3x3.ts');
    for (const track of ['2x2', '3x3', '4x4', '5x5', '6x6', '7x7']) expect(all).toContain(`problems/tracks/${track}.ts`);
    expect([...all].filter((file) => file.startsWith('problems/data/'))).toHaveLength(83);
  });
});
