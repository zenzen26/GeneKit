import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { ABOUT_SECTIONS, type AboutSectionId } from './aboutSections';

/** Each About section is its own page, downloaded only when opened. */
const CONTENT: Record<AboutSectionId, LazyExoticComponent<ComponentType>> = {
  purpose: lazy(() => import('./about/Purpose')),
  files: lazy(() => import('./about/Files')),
  limitations: lazy(() => import('./about/Limitations')),
  developer: lazy(() => import('./about/Developer')),
  maintenance: lazy(() => import('./about/Maintenance')),
  contributing: lazy(() => import('./about/Contributing')),
  plans: lazy(() => import('./about/Plans')),
};

export default function AboutPage({ sectionId }: { sectionId?: string }) {
  const index = Math.max(0, ABOUT_SECTIONS.findIndex((section) => section.id === sectionId));
  const section = ABOUT_SECTIONS[index];
  const Content = CONTENT[section.id];
  const previous = ABOUT_SECTIONS[index - 1];
  const next = ABOUT_SECTIONS[index + 1];

  useEffect(() => {
    window.scrollTo(0, 0);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- scroll to the top each time another section opens
  }, [section.id]);

  return (
    <>
      <p className="text-sm font-medium text-ink-soft">About</p>
      <h1 className="text-2xl font-semibold tracking-tight">{section.title}</h1>
      <div className="mt-4 space-y-3 text-pretty">
        <Suspense fallback={<p role="status" className="text-ink-soft">Loading…</p>}>
          <Content />
        </Suspense>
      </div>
      <nav aria-label="About pages" className="mt-10 flex flex-wrap justify-between gap-4 border-t border-rule pt-4 text-sm">
        {previous ? <a href={`#/about/${previous.id}`} className="text-accent-strong underline">← {previous.title}</a> : <span />}
        {next && <a href={`#/about/${next.id}`} className="text-accent-strong underline">{next.title} →</a>}
      </nav>
    </>
  );
}
