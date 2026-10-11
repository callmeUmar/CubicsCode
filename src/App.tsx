import { Suspense, lazy } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { GalleryPage } from './pages/GalleryPage';
import { ProblemListPage } from './pages/ProblemListPage';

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

export function App() {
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
        </nav>
      </header>
      <main>
        <Suspense fallback={<p className="page muted">Loading…</p>}>
        <Routes>
          <Route path="/" element={<ProblemListPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/problems/:id" element={<ProblemPage />} />
          <Route path="/mix" element={<MixPage />} />
          {SamplesPage && <Route path="/samples/*" element={<SamplesPage />} />}
          {SandboxPage && <Route path="/sandbox" element={<SandboxPage />} />}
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
      </main>
    </>
  );
}
