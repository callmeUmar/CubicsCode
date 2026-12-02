import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react';
import { ReloadNotice } from './components/ReloadNotice';
import { Link, NavLink, Route, Routes, useLocation } from './router';
import { ProblemListPage } from './pages/ProblemListPage';

/**
 * The gallery, with the still pictures of every problem and the code that draws
 * them, is over 30 kB that the problem list does not need. So the list does not
 * wait for it: it is fetched once the list is on screen and the browser has
 * nothing else to do (see App), and opening the gallery is then as quick as it
 * was when it came with the first page.
 */
const loadGallery = () => import('./pages/GalleryPage');
const GalleryPage = lazy(() => loadGallery().then((m) => ({ default: m.GalleryPage })));
// The problem page brings in three.js, so it is loaded only when first opened.
const ProblemPage = lazy(() => import('./pages/ProblemPage').then((m) => ({ default: m.ProblemPage })));
/** Practice puzzles made on the spot. Like the problem page, it brings in three.js. */
const MixPage = lazy(() => import('./pages/MixPage').then((m) => ({ default: m.MixPage })));

/**
 * Samples of the kinds of problem that have no real problems yet. Development
 * builds only: in a production build this is `null`, and the bundler drops the
 * import along with the samples themselves.
 */
const SamplesPage = import.meta.env.DEV ? lazy(() => import('./dev/SamplesPage')) : null;
/**
 * A page for trying any puzzle of the shared core by hand. Development builds
 * only, like the samples. (It can also be put into a build on purpose, for
 * measuring it at production speed, by setting VITE_SANDBOX=1 for that build.
 * An ordinary `npm run build` leaves it out.)
 */
const SandboxPage = import.meta.env.DEV || import.meta.env.VITE_SANDBOX === '1' ? lazy(() => import('./dev/SandboxPage')) : null;
/**
 * Hand mode's lab page: a prototype (docs/hand-mode-plan.md). Development
 * builds only, or a build made with VITE_HANDMODE=1; any other build leaves out
 * the page, the tracker and its files.
 */
const LabHandsPage = import.meta.env.DEV || import.meta.env.VITE_HANDMODE === '1' ? lazy(() => import('./handmode/LabHandsPage')) : null;

/** Run a task when the browser is idle (or soon, where it cannot say). */
function whenIdle(task: () => void): () => void {
  // Safari has no requestIdleCallback.
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(task, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 1000);
  return () => window.clearTimeout(id);
}

/**
 * Catches a page that could not be shown, usually because its code did not
 * arrive, and offers to reload: a browser does not fetch a failed script again
 * for the same page. Moving to another address clears it.
 */
class PageBoundary extends Component<{ readonly resetKey: string; readonly children: ReactNode }, { readonly error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidUpdate(previous: { readonly resetKey: string }) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page narrow">
        <ReloadNotice title="This page could not be shown" message={this.state.error.message} />
      </div>
    );
  }
}

export function App() {
  const { pathname } = useLocation();

  // Once the problem list is on screen, fetch the gallery while nothing else is happening.
  useEffect(() => {
    if (pathname !== '/') return;
    return whenIdle(() => void loadGallery().catch(() => undefined));
  }, [pathname]);

  return (
    <>
      <header className="site-header">
        <Link to="/" className="logo">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <rect x="1" y="1" width="6.6" height="6.6" rx="1.2" fill="#d6282f" />
            <rect x="8.7" y="1" width="6.6" height="6.6" rx="1.2" fill="#f5d312" />
            <rect x="16.4" y="1" width="6.6" height="6.6" rx="1.2" fill="#1f9d4c" />
            <rect x="1" y="8.7" width="6.6" height="6.6" rx="1.2" fill="#1f5fd1" />
            <rect x="8.7" y="8.7" width="6.6" height="6.6" rx="1.2" fill="#f57f17" />
            <rect x="16.4" y="8.7" width="6.6" height="6.6" rx="1.2" fill="#d6282f" />
            <rect x="1" y="16.4" width="6.6" height="6.6" rx="1.2" fill="#1f9d4c" />
            <rect x="8.7" y="16.4" width="6.6" height="6.6" rx="1.2" fill="#1f5fd1" />
            <rect x="16.4" y="16.4" width="6.6" height="6.6" rx="1.2" fill="#f5d312" />
          </svg>
          CubeCode
        </Link>
        <nav className="site-nav" aria-label="Main">
          <NavLink to="/" end>
            Problems
          </NavLink>
          <NavLink to="/gallery">Gallery</NavLink>
          <NavLink to="/mix">Mix</NavLink>
          {SamplesPage && (
            <NavLink to="/samples" title="Development builds only">
              Samples
            </NavLink>
          )}
          {SandboxPage && (
            <NavLink to="/sandbox" title="Development builds only">
              Sandbox
            </NavLink>
          )}
          {LabHandsPage && (
            <NavLink to="/lab/hands" title="Hand mode prototype">
              Hands
            </NavLink>
          )}
        </nav>
      </header>
      <main>
        <PageBoundary resetKey={pathname}>
        <Suspense fallback={<p className="page muted">Loading…</p>}>
        <Routes>
          <Route path="/" element={<ProblemListPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/problems/:id" element={<ProblemPage />} />
          <Route path="/mix" element={<MixPage />} />
          {SamplesPage && <Route path="/samples/*" element={<SamplesPage />} />}
          {SandboxPage && <Route path="/sandbox" element={<SandboxPage />} />}
          {LabHandsPage && <Route path="/lab/hands" element={<LabHandsPage />} />}
          <Route
            path="*"
            element={
              <div className="page narrow">
                <h1>Page not found</h1>
                <p>
                  <Link to="/">Back to the problem list</Link>
                </p>
              </div>
            }
          />
        </Routes>
        </Suspense>
        </PageBoundary>
      </main>
    </>
  );
}
