/**
 * Reading a source map far enough to say how many bytes of a built script
 * come from each source file. Used by `npm run bundle-report`. Dev-only.
 */

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** The numbers of one segment of a source map's `mappings` (base64 VLQ). */
export function decodeSegment(segment: string): number[] {
  const numbers: number[] = [];
  let value = 0;
  let shift = 0;
  for (const letter of segment) {
    const digit = BASE64.indexOf(letter);
    if (digit < 0) throw new Error(`"${letter}" is not a base64 digit`);
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
    } else {
      numbers.push(value & 1 ? -(value >> 1) : value >> 1);
      value = 0;
      shift = 0;
    }
  }
  return numbers;
}

export interface SourceMap {
  readonly sources: readonly string[];
  readonly mappings: string;
}

/**
 * How many bytes of a script come from each of its sources. A stretch of the
 * script belongs to the source of the mapping that starts it, up to the next
 * mapping. Bytes no mapping covers (what the bundler adds itself) are given to
 * the name "" .
 */
export function bytesBySource(code: string, map: SourceMap): Map<string, number> {
  const bytes = new Map<string, number>();
  const add = (source: string, text: string) => {
    if (text.length > 0) bytes.set(source, (bytes.get(source) ?? 0) + Buffer.byteLength(text));
  };
  const lines = code.split('\n');
  const mapped = map.mappings.split(';');
  let sourceIndex = 0;
  lines.forEach((line, lineNumber) => {
    // Every line but the last ends with the line break that `split` took away.
    const text = lineNumber < lines.length - 1 ? `${line}\n` : line;
    const segments: { column: number; source: string }[] = [];
    let column = 0;
    for (const segment of (mapped[lineNumber] ?? '').split(',')) {
      if (segment === '') continue;
      const numbers = decodeSegment(segment);
      column += numbers[0];
      if (numbers.length >= 4) {
        sourceIndex += numbers[1];
        segments.push({ column, source: map.sources[sourceIndex] ?? '' });
      } else {
        segments.push({ column, source: '' });
      }
    }
    segments.sort((a, b) => a.column - b.column);
    add('', text.slice(0, segments[0]?.column ?? text.length));
    segments.forEach((segment, i) => add(segment.source, text.slice(segment.column, segments[i + 1]?.column ?? text.length)));
  });
  return bytes;
}
