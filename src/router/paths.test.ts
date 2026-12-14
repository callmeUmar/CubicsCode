/**
 * The router's rules. They were checked once against react-router 7.18.4
 * itself, which the site used before (its Routes rendered for real, and its
 * NavLink, on the same paths: every route chosen, every parameter and every
 * active link agreed). These tests keep them as they were.
 */
import { describe, expect, it } from 'vitest';
import { baseOf, isActiveLink, isPlainLeftClick, matchRoute, pathnameOf, resolveTarget, searchParamsFrom, withBase, withoutBase } from './paths';

/** The app's routes, in the order App.tsx writes them. */
const APP = ['/', '/gallery', '/problems/:id', '/mix', '/samples/*', '/sandbox', '*'];
const shown = (pathname: string) => APP.find((pattern) => matchRoute(pattern, pathname));

describe('which route a path shows', () => {
  it('each page at its own path, and "Page not found" for any other', () => {
    expect(shown('/')).toBe('/');
    expect(shown('/gallery')).toBe('/gallery');
    expect(shown('/problems/one-twist-away')).toBe('/problems/:id');
    expect(shown('/mix')).toBe('/mix');
    expect(shown('/samples')).toBe('/samples/*');
    expect(shown('/samples/sample-predict')).toBe('/samples/*');
    expect(shown('/sandbox')).toBe('/sandbox');
    for (const other of ['/nothing', '/problems', '/problems/a/b', '/galleryx', '/gallery/x', '/mixer', '//gallery']) expect(shown(other), other).toBe('*');
  });

  it('ignores the case of the path and a slash at its end', () => {
    expect(shown('/Gallery')).toBe('/gallery');
    expect(shown('/GALLERY/')).toBe('/gallery');
    expect(shown('/mix/')).toBe('/mix');
    expect(shown('/problems/x/')).toBe('/problems/:id');
  });

  it('hands over parameters decoded, keeping their case', () => {
    expect(matchRoute('/problems/:id', '/problems/One-Twist-Away')?.params).toEqual({ id: 'One-Twist-Away' });
    expect(matchRoute('/problems/:id', '/problems/a%20b')?.params).toEqual({ id: 'a b' });
    expect(matchRoute('/problems/:id', '/problems/a%2Fb')?.params).toEqual({ id: 'a/b' });
    expect(matchRoute('/problems/:id', '/problems/%zz')?.params).toEqual({ id: '%zz' });
  });

  it('a route ending in "*" leaves the rest of the path to the routes inside it', () => {
    expect(matchRoute('/samples/*', '/samples')?.rest).toBe('/');
    expect(matchRoute('/samples/*', '/samples/')?.rest).toBe('/');
    expect(matchRoute('/samples/*', '/samples/sample-predict')).toEqual({ params: { '*': 'sample-predict' }, rest: '/sample-predict' });
    expect(matchRoute('*', '/a/b')?.params).toEqual({ '*': 'a/b' });
  });

  it('inside it, the index route takes the bare path and ":id" one segment more', () => {
    const inner = (rest: string) => [null, ':id'].findIndex((pattern) => matchRoute(pattern, rest));
    expect(inner('/')).toBe(0);
    expect(inner('/sample-predict')).toBe(1);
    expect(matchRoute(':id', '/sample-predict')?.params).toEqual({ id: 'sample-predict' });
    expect(inner('/a/b')).toBe(-1);
  });
});

describe('when a navigation link is active', () => {
  it('"/" with `end` only at "/"', () => {
    expect(isActiveLink('/', '/', true)).toBe(true);
    expect(isActiveLink('/gallery', '/', true)).toBe(false);
  });

  it('other links at their own path and below it, but not at a longer name', () => {
    expect(isActiveLink('/mix', '/mix', false)).toBe(true);
    expect(isActiveLink('/mix/', '/mix', false)).toBe(true);
    expect(isActiveLink('/mix/x', '/mix', false)).toBe(true);
    expect(isActiveLink('/mixer', '/mix', false)).toBe(false);
    expect(isActiveLink('/gallery', '/mix', false)).toBe(false);
  });

  it('whatever the case, and whatever the query of the link', () => {
    expect(isActiveLink('/Gallery', '/gallery', false)).toBe(true);
    expect(isActiveLink('/mix', '/mix?puzzle=4x4', false)).toBe(true);
  });

  it('"/" without `end` is active at "/" only, as react-router has it', () => {
    expect(isActiveLink('/', '/', false)).toBe(true);
    expect(isActiveLink('/gallery', '/', false)).toBe(false);
  });

  it('with `end`, not below its own path', () => {
    expect(isActiveLink('/gallery/x', '/gallery', true)).toBe(false);
  });
});

describe('which clicks the router takes over', () => {
  const plain = { button: 0, metaKey: false, altKey: false, ctrlKey: false, shiftKey: false };
  it('a plain left click on a link that opens in the same tab', () => {
    expect(isPlainLeftClick(plain, undefined)).toBe(true);
    expect(isPlainLeftClick(plain, '_self')).toBe(true);
  });

  it('not a click with a modifier key, another button, or a link that opens elsewhere', () => {
    for (const key of ['metaKey', 'altKey', 'ctrlKey', 'shiftKey'] as const) expect(isPlainLeftClick({ ...plain, [key]: true }, undefined), key).toBe(false);
    expect(isPlainLeftClick({ ...plain, button: 1 }, undefined)).toBe(false);
    expect(isPlainLeftClick(plain, '_blank')).toBe(false);
  });
});

describe('addresses', () => {
  it('a query on its own keeps the path and drops the fragment; an empty one leaves no "?"', () => {
    expect(resolveTarget('?tag=Cycles', '/gallery?puzzle=2x2#top')).toBe('/gallery?tag=Cycles');
    expect(resolveTarget('?', '/gallery?tag=x')).toBe('/gallery');
    expect(resolveTarget('/mix?puzzle=4x4', '/problems/x')).toBe('/mix?puzzle=4x4');
  });

  it('query parameters from a record, a string or another set', () => {
    expect(String(searchParamsFrom({ puzzle: '4x4' }))).toBe('puzzle=4x4');
    expect(String(searchParamsFrom({}))).toBe('');
    expect(String(searchParamsFrom('a=1&b=2'))).toBe('a=1&b=2');
    const params = new URLSearchParams('tag=Cycles');
    expect(String(searchParamsFrom(params))).toBe('tag=Cycles');
    expect(searchParamsFrom(params)).not.toBe(params);
  });

  it('the path of a link target', () => {
    expect(pathnameOf('/mix?puzzle=4x4')).toBe('/mix');
    expect(pathnameOf('/gallery#x')).toBe('/gallery');
    expect(pathnameOf('/')).toBe('/');
  });
});

describe('a site served from a path of its own (GitHub Pages: /CubicsCode/)', () => {
  const base = baseOf('/CubicsCode/');

  it('the base is kept without a slash at its end, and is nothing at the root', () => {
    for (const given of ['/CubicsCode/', '/CubicsCode', 'CubicsCode']) expect(baseOf(given), given).toBe('/CubicsCode');
    for (const given of ['/', '']) expect(baseOf(given), given).toBe('');
  });

  it('each page at its own path under it, as at the root', () => {
    const under = (pathname: string) => shown(withoutBase(pathname, base));
    expect(under('/CubicsCode/')).toBe('/');
    expect(under('/CubicsCode')).toBe('/');
    expect(under('/cubicscode/gallery')).toBe('/gallery');
    expect(under('/CubicsCode/problems/one-twist-away')).toBe('/problems/:id');
    expect(under('/CubicsCode/nothing')).toBe('*');
    // Not under the site's path, or only beginning with the same letters.
    expect(withoutBase('/gallery', base)).toBe('/gallery');
    expect(withoutBase('/CubicsCodeX/gallery', base)).toBe('/CubicsCodeX/gallery');
  });

  it('links and the address bar have it, queries on their own do not', () => {
    expect(withBase('/', base)).toBe('/CubicsCode/');
    expect(withBase('/mix?puzzle=4x4', base)).toBe('/CubicsCode/mix?puzzle=4x4');
    expect(withBase('?tag=x', base)).toBe('?tag=x');
    // A query on its own keeps the page it is on: from the list, and from the list without its last slash.
    for (const at of ['/CubicsCode/', '/CubicsCode']) expect(withBase(resolveTarget('?tag=x', withoutBase(at, base)), base)).toBe('/CubicsCode/?tag=x');
  });

  it('changes nothing at the root', () => {
    for (const path of ['/', '/mix', '/problems/x']) {
      expect(withoutBase(path, '')).toBe(path);
      expect(withBase(path, '')).toBe(path);
    }
  });
});
