/**
 * The reading of source maps behind `npm run bundle-report`, which says how
 * many bytes of the first load come from each source file.
 */
import { describe, expect, it } from 'vitest';
import { bytesBySource, decodeSegment } from '../scripts/sourceMapBytes';

describe('decodeSegment: the numbers in a source map', () => {
  it('reads small numbers, negative ones, and numbers that need two digits', () => {
    expect(decodeSegment('A')).toEqual([0]);
    expect(decodeSegment('C')).toEqual([1]);
    expect(decodeSegment('D')).toEqual([-1]);
    expect(decodeSegment('gB')).toEqual([16]);
    expect(decodeSegment('2H')).toEqual([123]);
    expect(decodeSegment('3H')).toEqual([-123]);
  });

  it('reads the four or five numbers of a segment', () => {
    expect(decodeSegment('AAAA')).toEqual([0, 0, 0, 0]);
    expect(decodeSegment('KCAA')).toEqual([5, 1, 0, 0]);
    expect(decodeSegment('ODAAC')).toEqual([7, -1, 0, 0, 1]);
  });

  it('refuses what is not a source map digit', () => {
    expect(() => decodeSegment('A!')).toThrow('"!" is not a base64 digit');
  });
});

describe('bytesBySource: which source every byte of a script comes from', () => {
  const sources = ['a.ts', 'b.ts'];
  const sum = (bytes: Map<string, number>) => [...bytes.values()].reduce((total, n) => total + n, 0);

  it('gives each stretch to the source of the mapping that starts it', () => {
    // Line 1: a.ts from column 0, b.ts from 5, a.ts from 12. Line 2: b.ts from 0.
    const code = 'aaaa;bbbbbb;c\nDDD';
    const bytes = bytesBySource(code, { sources, mappings: 'AAAA,KCAA,ODAA;ACAA' });
    expect(Object.fromEntries(bytes)).toEqual({ 'a.ts': 7, 'b.ts': 10 });
    expect(sum(bytes)).toBe(Buffer.byteLength(code));
  });

  it('gives what no mapping covers to no source', () => {
    // The first mapping starts at column 3; the second has no source.
    const bytes = bytesBySource('xxxaaaa??', { sources, mappings: 'GAAA,I' });
    expect(Object.fromEntries(bytes)).toEqual({ '': 5, 'a.ts': 4 });
    expect(Object.fromEntries(bytesBySource('one\ntwo', { sources, mappings: '' }))).toEqual({ '': 7 });
  });

  it('counts bytes, not letters', () => {
    const code = 'é–x';
    const bytes = bytesBySource(code, { sources, mappings: 'AAAA' });
    expect(Object.fromEntries(bytes)).toEqual({ 'a.ts': 6 });
    expect(sum(bytes)).toBe(Buffer.byteLength(code));
  });

  it('every byte is given to something, whatever the mappings', () => {
    const code = 'function f(){return 1}\nconst a=f();\n//end';
    for (const mappings of ['AAAA;AACA', 'EAAA,GCAA;;AAAA', ';;', 'AAAA,CAAA,CAAA,CAAA']) {
      expect(sum(bytesBySource(code, { sources, mappings })), mappings).toBe(Buffer.byteLength(code));
    }
  });
});
