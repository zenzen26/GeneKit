import { useId } from 'react';
import { CATEGORIES, TOOL_INFOS } from '../tools/catalog';
import { ENTRIES, searchEntries } from '../tools/search';
import { FEATURED } from '../lib/featured';

const CARD = 'block h-full rounded-md border border-rule bg-card p-4 transition-colors hover:border-ink';

interface HomeProps {
  query: string;
  onQueryChange(query: string): void;
}

export default function Home({ query, onQueryChange }: HomeProps) {
  const searchId = useId();
  const searching = query.trim() !== '';
  const results = searchEntries(ENTRIES, query);

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        <span aria-hidden="true">🧬</span> GeneKit
      </h1>
      <p className="mt-2 text-lg text-ink-soft text-pretty">
        Quick-check bioinformatics utilities that run in your browser. Paste a sequence, get an answer, chain a few
        steps together.
      </p>

      <div className="mt-6">
        <label htmlFor={searchId} className="sr-only">Search tools and pages</label>
        <input
          id={searchId}
          type="search"
          name="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') onQueryChange('');
          }}
          placeholder="Search tools, for example translate, vcf or primer…"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-md border border-rule bg-card px-4 py-3"
        />
      </div>

      {searching ? (
        <section className="mt-6" aria-label="Search results">
          <p role="status" className="text-sm text-ink-soft">
            {results.length === 0 ? `No tools match “${query.trim()}”.` : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
          </p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((entry) => (
              <li key={entry.href}>
                <a href={entry.href} onClick={() => onQueryChange('')} className={CARD}>
                  <span className="font-medium">{entry.name}</span>
                  <span className="ml-2 text-xs text-ink-soft">{entry.group}</span>
                  <span className="mt-1 block text-sm text-ink-soft text-pretty">{entry.description}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <section className="mt-8" aria-labelledby="cat-featured">
            <h2 id="cat-featured" className="text-sm font-semibold tracking-wider text-ink-soft uppercase">Featured</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {FEATURED.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className={`${CARD} border-ink/30`}>
                    <span className="font-medium">{item.name}</span>
                    <span className="mt-1 block text-sm text-ink-soft text-pretty">{item.description}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {CATEGORIES.map((category) => (
            <section key={category} className="mt-8" aria-labelledby={`cat-${category}`}>
              <h2 id={`cat-${category}`} className="text-sm font-semibold tracking-wider text-ink-soft uppercase">{category}</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {TOOL_INFOS.filter((tool) => tool.category === category).map((tool) => (
                  <li key={tool.id}>
                    <a href={`#/tools/${tool.id}`} className={CARD}>
                      <span className="font-medium">{tool.name}</span>
                      <span className="mt-1 block text-sm text-ink-soft text-pretty">{tool.description}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <section className="mt-8" aria-labelledby="cat-files">
            <h2 id="cat-files" className="text-sm font-semibold tracking-wider text-ink-soft uppercase">Large Files</h2>
            <a href="#/file-check" className={`${CARD} mt-3`}>
              <span className="font-medium">File Check</span>
              <span className="mt-1 block text-sm text-ink-soft text-pretty">
                Statistics, quality and a preview for FASTQ, FASTA, VCF, GenBank, GFF and BED files of any size, including .gz. Nothing is uploaded.
              </span>
            </a>
          </section>

          <section className="mt-8" aria-labelledby="cat-workflows">
            <h2 id="cat-workflows" className="text-sm font-semibold tracking-wider text-ink-soft uppercase">Workflows</h2>
            <a href="#/workflows" className={`${CARD} mt-3`}>
              <span className="font-medium">Run Tools in Sequence</span>
              <span className="mt-1 block text-sm text-ink-soft">Preset recipes such as Clean, Reverse-Complement, Translate.</span>
            </a>
          </section>
        </>
      )}
    </>
  );
}
