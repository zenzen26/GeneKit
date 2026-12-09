import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ABOUT_SECTIONS } from '../../pages/aboutSections';
import { FEATURED, isFeaturedActive } from '../../lib/featured';
import { CATEGORIES, TOOL_INFOS } from '../../tools/catalog';
import { ENTRIES, searchEntries, type Entry } from '../../tools/search';
import { Version } from './Version';

function NavLink({ href, active, onNavigate, children }: { href: string; active: boolean; onNavigate(): void; children: ReactNode }) {
  return (
    <a
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`block rounded-md px-3 py-2 text-sm transition-colors md:py-1.5 ${
        active ? 'bg-soft font-medium text-ink' : 'text-ink-soft hover:bg-soft hover:text-ink'
      }`}
    >
      {children}
    </a>
  );
}

function Heading({ children }: { children: string }) {
  return <h2 className="px-3 pb-1 text-xs font-semibold tracking-wider text-ink-soft uppercase">{children}</h2>;
}

function Group({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="mt-4 border-t border-rule pt-4">
      <Heading>{heading}</Heading>
      {children}
    </div>
  );
}

interface SidebarProps {
  route: string[];
  query: string;
  onQueryChange(query: string): void;
}

export function Sidebar({ route, query, onQueryChange }: SidebarProps) {
  const [section, id] = route;
  const [open, setOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const close = () => setOpen(false);
  const searching = query.trim() !== '';
  const results = searchEntries(ENTRIES, query);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      setOpen(true);
      requestAnimationFrame(() => search.current?.focus());
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const open_ = (entry: Entry) => {
    window.location.hash = entry.href;
    onQueryChange('');
    close();
  };

  function onSearchKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') onQueryChange('');
    if (event.key === 'Enter' && results[0] && searching) open_(results[0]);
  }

  const isActive = (entry: Entry) => {
    const entrySection = entry.href.slice(2).split('/')[0];
    return entrySection === section && (section !== 'tools' || entry.href.endsWith(`/${id}`));
  };

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-10 border-b border-rule bg-paper md:h-dvh md:w-64 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0"
    >
      <div className="flex items-center justify-between px-4 py-3 md:block md:p-4 md:pb-0">
        <div>
          <a href="#/" onClick={close} className="block px-3 text-lg font-semibold tracking-tight">
            <span aria-hidden="true">🧬</span> GeneKit
          </a>
          <Version />
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((value) => !value)}
          className="rounded-md border border-rule bg-card px-3 py-2 text-sm font-medium md:hidden"
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      <div
        id="site-menu"
        className={`max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain px-4 pt-2 pb-4 md:block md:max-h-none md:overflow-visible md:pt-4 ${open ? 'block' : 'hidden'}`}
      >
        <input
          ref={search}
          type="search"
          name="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={onSearchKeyDown}
          placeholder="Search tools…"
          aria-label="Search tools and pages"
          aria-keyshortcuts="Control+K Meta+K"
          autoComplete="off"
          spellCheck={false}
          className="mb-4 w-full rounded-md border border-rule bg-card px-3 py-2 text-sm"
        />

        {searching ? (
          <div>
            <p role="status" className="px-3 pb-1 text-xs text-ink-soft">
              {results.length === 0 ? `No tools match “${query.trim()}”.` : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
            </p>
            {results.map((entry) => (
              <NavLink key={entry.href} href={entry.href} active={isActive(entry)} onNavigate={() => open_(entry)}>
                {entry.name} <span className="text-xs text-ink-soft">{entry.group}</span>
              </NavLink>
            ))}
          </div>
        ) : (
          <>
            <NavLink href="#/" active={!section} onNavigate={close}>Home</NavLink>
            <Group heading="Featured">
              {FEATURED.map((item) => (
                <NavLink key={item.href} href={item.href} active={isFeaturedActive(item, section, id)} onNavigate={close}>
                  {item.name}
                </NavLink>
              ))}
            </Group>
            {CATEGORIES.map((category) => (
              <Group key={category} heading={category}>
                {TOOL_INFOS.filter((tool) => tool.category === category).map((tool) => (
                  <NavLink key={tool.id} href={`#/tools/${tool.id}`} active={section === 'tools' && id === tool.id} onNavigate={close}>
                    {tool.name}
                  </NavLink>
                ))}
              </Group>
            ))}
            <Group heading="Mitochondria">
              <NavLink href="#/mtdna" active={section === 'mtdna'} onNavigate={close}>Heteroplasmy Map</NavLink>
            </Group>
            <Group heading="More">
              <NavLink href="#/file-check" active={section === 'file-check'} onNavigate={close}>File Check</NavLink>
              <NavLink href="#/viewer" active={section === 'viewer'} onNavigate={close}>Sequence Map</NavLink>
              <NavLink href="#/workflows" active={section === 'workflows'} onNavigate={close}>Workflows</NavLink>
            </Group>
            <Group heading="Lookup Tables">
              <NavLink href="#/codons" active={section === 'codons'} onNavigate={close}>Codon Lookup</NavLink>
              <NavLink href="#/amino-acids" active={section === 'amino-acids'} onNavigate={close}>Amino Acid Lookup</NavLink>
            </Group>
            <Group heading="Settings">
              <NavLink href="#/settings" active={section === 'settings'} onNavigate={close}>Local Files</NavLink>
            </Group>
            <Group heading="About">
              {ABOUT_SECTIONS.map(({ id: sectionId, title }) => (
                <NavLink key={sectionId} href={`#/about/${sectionId}`} active={section === 'about' && (id ?? ABOUT_SECTIONS[0].id) === sectionId} onNavigate={close}>
                  {title}
                </NavLink>
              ))}
            </Group>
          </>
        )}
      </div>
    </nav>
  );
}
