/**
 * The site's router: the address bar and the page shown, kept in step.
 *
 * It replaces react-router, of which the site used only what is here:
 * BrowserRouter, Routes and Route, Link and NavLink, useParams and
 * useSearchParams. They are written to behave as react-router's did, so the
 * pages did not change, and they add about 3 kB to the first page where
 * react-router added 38 kB. The rules that need no React are in paths.ts.
 *
 * As with react-router:
 *   - Every change of address is a React transition. A page that is still
 *     being fetched therefore leaves the current page on screen until it
 *     arrives, instead of blanking it with a loading message.
 *   - A link to the address already shown replaces the history entry instead
 *     of adding one.
 *   - Routes are tried in the order they are written, and the first that
 *     matches is shown.
 *   - Nothing is done about scrolling.
 *
 * Link targets are absolute paths ("/problems/x", "/mix?puzzle=4x4") or a query
 * on its own ("?tag=x"), which keeps the current path.
 *
 * The site may be served from a path of its own (GitHub Pages: "/CubicsCode/").
 * Only the address bar and the href of links have that path in them: every
 * other path here, in the pages and in the routes is within the site.
 */
import {
  Children,
  createContext,
  isValidElement,
  startTransition,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { baseOf, isActiveLink, isPlainLeftClick, matchRoute, resolveTarget, searchParamsFrom, withBase, withoutBase, type Params, type SearchInit } from './paths';

export interface Location {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

interface NavigateOptions {
  readonly replace?: boolean;
}

interface RouterState {
  /** The address shown, within the site. */
  readonly location: Location;
  /** The site's own path ('' at the root). */
  readonly base: string;
  navigate(to: string, options?: NavigateOptions): void;
}

const RouterContext = createContext<RouterState | null>(null);
/** The parameters of the routes matched so far, and the path routes nested inside them match against. */
const RouteContext = createContext<{ readonly params: Params; readonly rest: string } | null>(null);

const here = (base: string): Location => ({ pathname: withoutBase(window.location.pathname, base), search: window.location.search, hash: window.location.hash });
const pathOf = (location: Location) => location.pathname + location.search + location.hash;

function useRouter(): RouterState {
  const router = useContext(RouterContext);
  if (!router) throw new Error('This part of the page needs to be inside <BrowserRouter>.');
  return router;
}

/** Keeps the page in step with the address bar. Put it around the whole app. `basename` is the path the site is served from. */
export function BrowserRouter({ basename = '/', children }: { basename?: string; children?: ReactNode }) {
  const base = baseOf(basename);
  const [location, setLocation] = useState(() => here(base));

  // Back and Forward.
  useLayoutEffect(() => {
    const onPop = () => startTransition(() => setLocation(here(base)));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [base]);

  const navigate = useCallback((to: string, options: NavigateOptions = {}) => {
    const target = withBase(resolveTarget(to, pathOf(here(base))), base);
    try {
      if (options.replace) window.history.replaceState(null, '', target);
      else window.history.pushState(null, '', target);
    } catch {
      // A browser may refuse too many history entries; then go there the ordinary way.
      if (options.replace) window.location.replace(target);
      else window.location.assign(target);
      return;
    }
    startTransition(() => setLocation(here(base)));
  }, [base]);

  const router = useMemo(() => ({ location, base, navigate }), [location, base, navigate]);
  return <RouterContext.Provider value={router}>{children}</RouterContext.Provider>;
}

export interface RouteProps {
  /** "/problems/:id", ":id", "/samples/*", "*". Leave it out on an index route. */
  readonly path?: string;
  /** The route for the path of the routes around it, with nothing more. */
  readonly index?: boolean;
  readonly element?: ReactNode;
}

/** One route of a <Routes>. It shows nothing by itself: <Routes> reads it. */
export function Route(_props: RouteProps): null {
  return null;
}

/** Shows the element of the first of its <Route>s that matches the address, or nothing if none does. */
export function Routes({ children }: { children?: ReactNode }) {
  const { location } = useRouter();
  const outer = useContext(RouteContext);
  const path = outer ? outer.rest : location.pathname;
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child) || child.type !== Route) continue;
    const { path: pattern, index, element } = (child as ReactElement<RouteProps>).props;
    const match = matchRoute(index ? null : (pattern ?? null), path);
    if (match) {
      const params = { ...outer?.params, ...match.params };
      return <RouteContext.Provider value={{ params, rest: match.rest }}>{element}</RouteContext.Provider>;
    }
  }
  return null;
}

/** The parameters of the routes that matched: `id` for "/problems/:id". */
export function useParams(): Params {
  return useContext(RouteContext)?.params ?? {};
}

/** The address now shown. */
export function useLocation(): Location {
  return useRouter().location;
}

/**
 * The query of the address, and a function that changes it (and only it).
 * Pass `{ replace: true }` to change the address without adding a history entry.
 */
export function useSearchParams(): [URLSearchParams, (next: SearchInit, options?: NavigateOptions) => void] {
  const { location, navigate } = useRouter();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const setParams = useCallback((next: SearchInit, options?: NavigateOptions) => navigate(`?${searchParamsFrom(next)}`, options), [navigate]);
  return [params, setParams];
}

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  readonly to: string;
  /** Change the address without adding a history entry. By default only a link to the address already shown does. */
  readonly replace?: boolean;
}

/** A link that changes the page without reloading it. A click with a modifier key is left to the browser. */
export function Link({ to, replace, onClick, target, ...rest }: LinkProps) {
  const { location, base, navigate } = useRouter();
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || !isPlainLeftClick(event, target)) return;
    event.preventDefault();
    const current = pathOf(location);
    navigate(to, { replace: replace ?? resolveTarget(to, current) === current });
  };
  return <a {...rest} href={withBase(to, base)} target={target} onClick={handleClick} />;
}

export interface NavLinkProps extends LinkProps {
  /** Active only at its own path, not at the paths below it. */
  readonly end?: boolean;
}

/** A link in a navigation bar: while its page is shown it has the class "active" and aria-current="page". */
export function NavLink({ to, end = false, className = '', ...rest }: NavLinkProps) {
  const { location } = useRouter();
  const active = isActiveLink(location.pathname, to, end);
  return <Link {...rest} to={to} aria-current={active ? 'page' : undefined} className={[className, active ? 'active' : null].filter(Boolean).join(' ')} />;
}
