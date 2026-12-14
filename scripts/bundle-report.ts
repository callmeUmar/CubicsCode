/**
 * `npm run bundle-report`: what is in the production build, file by file and
 * source by source, and what the first page has to load. Dev-only.
 *
 * It makes a production build with source maps into a temporary folder (the
 * real `dist` is not touched), and then gives every byte of every script to
 * the source file it was made from, by reading the source maps. So the sizes
 * are the minified sizes that are shipped, not the sizes of the source files.
 *
 * "First load" is the script named in index.html together with everything it
 * imports with an ordinary import, followed all the way down. A dynamic
 * `import(...)` is not followed: that code is fetched later, when it is wanted.
 *
 *   npm run bundle-report            the summary
 *   npm run bundle-report -- --json  every source file of every script, as JSON
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize, relative, resolve } from 'node:path';
import { build } from 'vite';
import { bytesBySource, type SourceMap } from './sourceMapBytes';

const ROOT = resolve(import.meta.dirname, '..');

// --- What belongs together -------------------------------------------------------

/** The part of the site a source file belongs to, for the summary. First match wins. */
const AREAS: readonly (readonly [string, RegExp])[] = [
  ['Problem data (the problems themselves)', /^src\/problems\/(data|tracks)\//],
  ['Problem index (generated)', /^src\/problems\/problemIndex\.ts$/],
  ['Validator', /^src\/problems\/validate/],
  ['Problem code (reading a problem: resolve, types, loading)', /^src\/problems\//],
  ['3x3 solver bridge', /^src\/cube3x3\/solver/],
  ['3x3 toolkit (pieces, patterns, effects)', /^src\/cube3x3\//],
  ['3x3 engine', /^src\/engine\//],
  ['Shared core', /^src\/core\//],
  ['3D renderer: three.js', /^node_modules\/three\//],
  ['3D renderer and still pictures (our code)', /^src\/render\//],
  ['React', /^node_modules\/(react|react-dom|scheduler)\//],
  ['Router', /^(node_modules\/(react-router|react-router-dom|@remix-run\/router|cookie|set-cookie-parser)|src\/router)\//],
  ['cubejs (the 3x3 solver)', /^node_modules\/cubejs\//],
  ['Other packages', /^node_modules\//],
  ['Pages', /^src\/pages\//],
  ['Components', /^src\/components\//],
  ['Sessions, storage, puzzles, Mix, solvers', /^src\/(session|storage|puzzles|mix|solvers)\//],
  ['Dev-only pages', /^src\/(dev|review)\//],
  ['App shell', /^src\//],
  ["The bundler's own code", /^$/],
];

const areaOf = (source: string) => AREAS.find(([, pattern]) => pattern.test(source))?.[0] ?? 'Other';
const kB = (bytes: number) => (bytes / 1000).toFixed(2).padStart(8);

interface Script {
  readonly file: string;
  readonly bytes: number;
  /** Bytes by source file, with paths from the project root. */
  readonly sources: Map<string, number>;
  /** The scripts it imports with an ordinary import. */
  readonly imports: string[];
}

function readScripts(dist: string): Map<string, Script> {
  const scripts = new Map<string, Script>();
  const assets = join(dist, 'assets');
  for (const name of readdirSync(assets).filter((file) => file.endsWith('.js'))) {
    const path = join(assets, name);
    // The build adds one line that points at the source map. It is not shipped by `npm run build`, so it is not counted.
    const code = readFileSync(path, 'utf8').replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '');
    const sources = new Map<string, number>();
    if (existsSync(`${path}.map`)) {
      const map = JSON.parse(readFileSync(`${path}.map`, 'utf8')) as SourceMap;
      for (const [source, bytes] of bytesBySource(code, map)) {
        const from = source === '' ? '' : relative(ROOT, resolve(dirname(path), source)).replace(/^(\.\.\/)+/, '');
        sources.set(from, (sources.get(from) ?? 0) + bytes);
      }
    } else {
      // A script that is copied in whole (a worker of a package) comes without a map.
      sources.set(`(no source map) ${name.replace(/-[\w-]{8}\.js$/, '.js')}`, Buffer.byteLength(code));
    }
    const imports = [...code.matchAll(/(?:import|export)\s*(?:[^"'()]*?\sfrom\s*)?["'](\.\/[^"']+\.js)["']/g)].map((match) => normalize(join('assets', match[1])));
    scripts.set(`assets/${name}`, { file: `assets/${name}`, bytes: Buffer.byteLength(code), sources, imports });
  }
  return scripts;
}

/** The scripts of the first load: those of index.html and everything they import outright. */
function firstLoad(dist: string, scripts: Map<string, Script>): Script[] {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const start = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="\/?(assets\/[^"]+\.js)"/g)].map((match) => match[1]);
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file) || !scripts.has(file)) return;
    seen.add(file);
    scripts.get(file)!.imports.forEach(visit);
  };
  start.forEach(visit);
  return [...seen].map((file) => scripts.get(file)!);
}

function total(scripts: readonly Script[], pick: (source: string) => boolean = () => true): number {
  let sum = 0;
  for (const script of scripts) for (const [source, bytes] of script.sources) if (pick(source)) sum += bytes;
  return sum;
}

async function main() {
  const dist = mkdtempSync(join(tmpdir(), 'cubecode-bundle-report-'));
  try {
    await build({ root: ROOT, logLevel: 'silent', build: { outDir: dist, emptyOutDir: true, sourcemap: true } });
    const scripts = readScripts(dist);
    const first = firstLoad(dist, scripts);
    const later = [...scripts.values()].filter((script) => !first.includes(script));

    // Every byte must have been given to something.
    for (const script of scripts.values()) {
      const given = [...script.sources.values()].reduce((a, b) => a + b, 0);
      if (given !== script.bytes) throw new Error(`${script.file}: ${given} bytes were attributed, but the file has ${script.bytes}`);
    }

    if (process.argv.includes('--json')) {
      const dump = [...scripts.values()].map((script) => ({
        file: script.file.replace(/-[\w-]{8}\.js$/, '.js'),
        firstLoad: first.includes(script),
        bytes: script.bytes,
        sources: Object.fromEntries([...script.sources].sort((a, b) => b[1] - a[1])),
      }));
      console.log(JSON.stringify(dump, null, 1));
      return;
    }

    const firstBytes = first.reduce((sum, script) => sum + script.bytes, 0);
    console.log(`First load: ${kB(firstBytes).trim()} kB of JavaScript in ${first.length} file(s)\n`);
    for (const script of first) console.log(`  ${kB(script.bytes)} kB  ${script.file}`);

    console.log('\nWhat the first load is made of:\n');
    const byArea = new Map<string, number>();
    for (const script of first) for (const [source, bytes] of script.sources) byArea.set(areaOf(source), (byArea.get(areaOf(source)) ?? 0) + bytes);
    for (const [area, bytes] of [...byArea].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${kB(bytes)} kB  ${((100 * bytes) / firstBytes).toFixed(1).padStart(5)}%  ${area}`);
    }

    console.log('\nThe 25 largest source files in the first load:\n');
    const bySource = new Map<string, number>();
    for (const script of first) for (const [source, bytes] of script.sources) bySource.set(source, (bySource.get(source) ?? 0) + bytes);
    for (const [source, bytes] of [...bySource].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${kB(bytes)} kB  ${source || "(the bundler's own code)"}`);

    console.log('\nFetched later, when first wanted:\n');
    for (const script of later.sort((a, b) => b.bytes - a.bytes)) {
      const biggest = [...script.sources].sort((a, b) => b[1] - a[1])[0];
      console.log(`  ${kB(script.bytes)} kB  ${script.file.padEnd(46)} mostly ${areaOf(biggest[0])}`);
    }
    console.log(`\n  ${kB(total(later))} kB in ${later.length} file(s)`);
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
}

await main();
