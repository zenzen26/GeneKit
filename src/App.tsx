import { lazy, Suspense, useEffect, useState } from 'react';
import { Disclaimer } from './components/layout/Disclaimer';
import { Sidebar } from './components/layout/Sidebar';
import { useHashRoute } from './lib/useHashRoute';
const AboutPage = lazy(() => import('./pages/AboutPage'));
const FileCheckPage = lazy(() => import('./pages/FileCheckPage'));
import Home from './pages/Home';
const CodonLookupPage = lazy(() => import('./pages/LookupPage').then((m) => ({ default: m.CodonLookupPage })));
const AminoAcidLookupPage = lazy(() => import('./pages/LookupPage').then((m) => ({ default: m.AminoAcidLookupPage })));
const MtDnaPage = lazy(() => import('./pages/MtDnaPage'));
const ToolPage = lazy(() => import('./pages/ToolPage'));
const WorkflowsPage = lazy(() => import('./pages/WorkflowsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const SequenceMapPage = lazy(() => import('./pages/SequenceMapPage'));
import { getToolInfo } from './tools/catalog';

function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Page Not Found</h1>
      <p className="mt-2">
        That page doesn’t exist. <a href="#/" className="text-accent-strong underline">Go to the home page</a>.
      </p>
    </>
  );
}

function Page({ route, query, onQueryChange }: { route: string[]; query: string; onQueryChange(query: string): void }) {
  const [section, id] = route;
  if (!section) return <Home query={query} onQueryChange={onQueryChange} />;
  if (section === 'tools') {
    const tool = id ? getToolInfo(id) : undefined;
    return tool ? <ToolPage key={tool.id} tool={tool} /> : <NotFound />;
  }
  if (section === 'file-check') return <FileCheckPage />;
  if (section === 'workflows') return <WorkflowsPage recipeId={id} encoded={route[2]} />;
  if (section === 'about') return <AboutPage sectionId={id} />;
  if (section === 'mtdna') return <MtDnaPage />;
  if (section === 'settings') return <SettingsPage />;
  if (section === 'viewer') return <SequenceMapPage />;
  if (section === 'codons') return <CodonLookupPage codeKey={id} alphabetKey={route[2]} />;
  if (section === 'amino-acids') return <AminoAcidLookupPage codeKey={id} alphabetKey={route[2]} />;
  return <NotFound />;
}

export default function App() {
  const route = useHashRoute();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (route[0] === 'reference' || route[0] === 'lookup') {
      window.location.replace(`#/codons${route.slice(1).map((part) => `/${part}`).join('')}`);
    }
  }, [route]);

  return (
    <>
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-card focus:p-2"
      >
        Skip to Main Content
      </a>
      <div className="flex min-h-dvh flex-col md:flex-row">
        <Sidebar route={route} query={query} onQueryChange={setQuery} />
        <main id="main-content" tabIndex={-1} className="flex min-w-0 flex-1 flex-col p-4 outline-none sm:p-6 lg:p-10">
          <div className="mx-auto flex w-full max-w-screen-2xl flex-1 flex-col">
            <div className="flex-1">
              <Suspense fallback={<p role="status" className="text-ink-soft">Loading…</p>}>
                <Page route={route} query={query} onQueryChange={setQuery} />
              </Suspense>
            </div>
            <Disclaimer />
          </div>
        </main>
      </div>
    </>
  );
}
