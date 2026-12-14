/**
 * The rules of the site's router that do not need React: which route a path
 * matches, when a navigation link counts as active, and which clicks on a link
 * the router takes over. They are kept apart so that they can be tested on
 * their own (paths.test.ts). index.tsx is the React side.
 *
 * The rules are those of react-router, which the site used until it was
 * replaced to make the first page smaller, for the few things the site uses:
 *
 *   - Route paths are written like "/problems/:id", "/samples/*" or "*".
 *     Static segments match whatever their case, a trailing slash on the path
 *     is ignored, and parameters are decoded.
 *   - A navigation link is active when the path is its own, or (unless it says
 *     `end`) a path below it; case does not matter.
 *   - Only a plain left click is taken over. A click with a modifier key, or on
 *     a link that opens elsewhere, is left to the browser.
 */

export type Params = Readonly<Record<string, string>>;

export interface RouteMatch {
  readonly params: Params;
  /** The path that routes nested inside this one match against: what the "*" stands for, from "/". */
  readonly rest: string;
}

/** A path with each segment decoded, as react-router decodes it before matching. */
function decodePath(pathname: string): string {
  return pathname
    .split('/')
    .map((segment) => {
      try {
        return decodeURIComponent(segment).replace(/\//g, '%2F');
      } catch {
        return segment;
      }
    })
    .join('/');
}

/** A route path as a regular expression, the way react-router compiles one, with the names of its parameters. */
function compile(pattern: string): { regexp: RegExp; names: string[] } {
  const names: string[] = [];
  let source =
    '^' +
    pattern
      .replace(/\/*\*?$/, '')
      .replace(/^\/*/, '/')
      .replace(/[\\.*+^${}|()[\]]/g, '\\$&')
      .replace(/\/:([\w-]+)/g, (_, name: string) => {
        names.push(name);
        return '/([^\\/]+)';
      });
  if (pattern.endsWith('*')) {
    names.push('*');
    source += pattern === '*' || pattern === '/*' ? '(.*)$' : '(?:\\/(.+)|\\/*)$';
  } else {
    source += '\\/*$';
  }
  return { regexp: new RegExp(source, 'i'), names };
}

/**
 * Whether a route matches a path, and with what parameters. `pattern` is the
 * route's path ("/problems/:id", ":id", "/samples/*", "*"); an index route is
 * written as `null`. A route inside another is matched against the path that
 * is left once the outer route has matched (its `rest`), so ":id" and "/:id"
 * mean the same.
 */
export function matchRoute(pattern: string | null, pathname: string): RouteMatch | null {
  const path = decodePath(pathname || '/');
  if (pattern === null) return /^\/*$/.test(path) ? { params: {}, rest: '/' } : null;
  const { regexp, names } = compile(pattern);
  const match = regexp.exec(path);
  if (!match) return null;
  const params: Record<string, string> = {};
  names.forEach((name, i) => {
    params[name] = (match[i + 1] ?? '').replace(/%2F/g, '/');
  });
  return { params, rest: `/${match[names.indexOf('*') + 1] ?? ''}` };
}

/** The path part of a link target: "/mix?puzzle=4x4" gives "/mix". */
export function pathnameOf(to: string): string {
  const end = to.search(/[?#]/);
  return end < 0 ? to : to.slice(0, end);
}

/** Whether a navigation link to `to` is active at `pathname`. */
export function isActiveLink(pathname: string, to: string, end: boolean): boolean {
  const here = pathname.toLowerCase();
  const target = pathnameOf(to).toLowerCase();
  // "/mix" is active at "/mix/..." but not at "/mixer". (So "/" without `end` is active at "/" only.)
  const slashAt = target !== '/' && target.endsWith('/') ? target.length - 1 : target.length;
  return here === target || (!end && here.startsWith(target) && here.charAt(slashAt) === '/');
}

/** What the router needs to know about a click on a link. */
export interface LinkClick {
  readonly button: number;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
}

/** True for a click the router takes over: a plain left click on a link that opens in the same tab. */
export function isPlainLeftClick(click: LinkClick, target: string | undefined): boolean {
  return click.button === 0 && (!target || target === '_self') && !(click.metaKey || click.altKey || click.ctrlKey || click.shiftKey);
}

/** What `setSearchParams` accepts: a query string, a URLSearchParams, or a record of names and values. */
export type SearchInit = string | URLSearchParams | Readonly<Record<string, string>>;

export function searchParamsFrom(init: SearchInit): URLSearchParams {
  return typeof init === 'string' || init instanceof URLSearchParams ? new URLSearchParams(init) : new URLSearchParams(Object.entries(init));
}

/** Where a link target leads from the current address, as path, query and fragment ("?tag=x" keeps the path). */
export function resolveTarget(to: string, current: string): string {
  const url = new URL(to, new URL(current, 'http://site.invalid'));
  return url.pathname + url.search + url.hash;
}

/**
 * The site's own path, as the router keeps it: no slash at the end, and '' for
 * a site at the root of its address. "/CubicsCode/" gives "/CubicsCode".
 */
export function baseOf(basename: string): string {
  const trimmed = basename.replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '' : `/${trimmed}`;
}

/**
 * The path within the site of a path in the address bar: "/CubicsCode/mix"
 * gives "/mix" on a site at "/CubicsCode". A path that is not under the site's
 * is left as it is. Case does not matter, as for routes.
 */
export function withoutBase(pathname: string, base: string): string {
  if (base === '' || !pathname.toLowerCase().startsWith(base.toLowerCase())) return pathname;
  const rest = pathname.slice(base.length);
  if (rest === '') return '/';
  return rest.startsWith('/') ? rest : pathname;
}

/** The other way round: what the address bar, and a link's href, say for a target within the site. "?tag=x" is left as it is. */
export function withBase(to: string, base: string): string {
  return to.startsWith('/') ? base + to : to;
}
