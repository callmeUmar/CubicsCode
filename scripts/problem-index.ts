/**
 * `npm run problem-index`: writes src/problems/problemIndex.ts, the small index
 * of every problem that the first page loads, from the problem files. It is
 * also the first thing `npm run build` does, so a build never ships a stale
 * index. With `--check` it writes nothing and fails if the file is stale.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_PROBLEMS as PROBLEMS } from '../src/problems';
import { renderIndexFile } from '../src/problems/indexBuilder';

const file = resolve(import.meta.dirname, '../src/problems/problemIndex.ts');
const wanted = renderIndexFile(PROBLEMS);
const current = existsSync(file) ? readFileSync(file, 'utf8') : null;

if (current === wanted) {
  console.log(`The problem index is up to date (${PROBLEMS.length} problems).`);
} else if (process.argv.includes('--check')) {
  console.error('The problem index is stale: src/problems/problemIndex.ts is not what the problem files give. Run "npm run problem-index".');
  process.exit(1);
} else {
  writeFileSync(file, wanted);
  console.log(`Wrote the problem index: ${PROBLEMS.length} problems, ${Buffer.byteLength(wanted)} bytes of source.`);
}
