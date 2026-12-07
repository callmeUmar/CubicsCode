import { describe, expect, it } from 'vitest';
import { basePath } from '../vite.config';

describe('the site\'s base path (GitHub Pages)', () => {
  it('is "/" unless set, so the dev server, the tests and an ordinary build are unchanged', () => {
    expect(basePath(undefined)).toBe('/');
    expect(basePath('')).toBe('/');
    expect(basePath('/')).toBe('/');
  });

  it('always has one slash at each end, however it is given (the Pages action gives "/cubecode")', () => {
    for (const given of ['/cubecode', 'cubecode', '/cubecode/', 'cubecode/', ' /cubecode// ']) expect(basePath(given)).toBe('/cubecode/');
    expect(basePath('/CubicsCode')).toBe('/CubicsCode/');
  });
});
