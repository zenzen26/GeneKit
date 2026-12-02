import { useState } from 'react';
import { ABOUT_SECTIONS } from '../../pages/aboutSections';
import { CATEGORIES, TOOLS } from '../../tools/registry';

function NavLink({ href, active, onNavigate, children }: { href: string; active: boolean; onNavigate(): void; children: string }) {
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

export function Sidebar({ route }: { route: string[] }) {
  const [section, id] = route;
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-10 border-b border-rule bg-paper md:h-dvh md:w-64 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0"
    >
      <div className="flex items-center justify-between px-4 py-3 md:block md:p-4 md:pb-0">
        <a href="#/" onClick={close} className="block px-3 text-lg font-semibold tracking-tight">
          <span aria-hidden="true">🧬</span> GeneKit
        </a>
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
        className={`max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain px-4 pt-2 pb-4 md:block md:max-h-none md:overflow-visible md:pt-5 ${open ? 'block' : 'hidden'}`}
      >
        <NavLink href="#/" active={!section} onNavigate={close}>Home</NavLink>
        {CATEGORIES.map((category) => (
          <div key={category} className="mt-5">
            <Heading>{category}</Heading>
            {TOOLS.filter((tool) => tool.category === category).map((tool) => (
              <NavLink key={tool.id} href={`#/tools/${tool.id}`} active={section === 'tools' && id === tool.id} onNavigate={close}>
                {tool.name}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="mt-5">
          <Heading>More</Heading>
          <NavLink href="#/file-check" active={section === 'file-check'} onNavigate={close}>File Check</NavLink>
          <NavLink href="#/workflows" active={section === 'workflows'} onNavigate={close}>Workflows</NavLink>
          <NavLink href="#/reference" active={section === 'reference'} onNavigate={close}>Reference</NavLink>
        </div>
        <div className="mt-5">
          <Heading>About</Heading>
          {ABOUT_SECTIONS.map(({ id: sectionId, title }) => (
            <NavLink key={sectionId} href={`#/about/${sectionId}`} active={section === 'about' && (id ?? ABOUT_SECTIONS[0].id) === sectionId} onNavigate={close}>
              {title}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
}
