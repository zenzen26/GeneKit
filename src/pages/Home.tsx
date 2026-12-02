import { CATEGORIES, TOOLS } from '../tools/registry';

export default function Home() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        <span aria-hidden="true">🧬</span> GeneKit
      </h1>
      <p className="mt-2 max-w-prose text-lg text-ink-soft text-pretty">
        Quick-check bioinformatics utilities that run in your browser. Paste a sequence, get an answer, chain a few
        steps together.
      </p>

      {CATEGORIES.map((category) => (
        <section key={category} className="mt-8" aria-labelledby={`cat-${category}`}>
          <h2 id={`cat-${category}`} className="text-sm font-semibold tracking-wider text-ink-soft uppercase">{category}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {TOOLS.filter((tool) => tool.category === category).map((tool) => (
              <li key={tool.id}>
                <a
                  href={`#/tools/${tool.id}`}
                  className="block h-full rounded-md border border-rule bg-card p-4 transition-colors hover:border-accent"
                >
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
        <a
          href="#/file-check"
          className="mt-3 block rounded-md border border-rule bg-card p-4 transition-colors hover:border-accent"
        >
          <span className="font-medium">File Check</span>
          <span className="mt-1 block text-sm text-ink-soft text-pretty">
            Statistics, quality and a preview for FASTQ and FASTA files of any size, including .gz. Nothing is uploaded.
          </span>
        </a>
      </section>

      <section className="mt-8" aria-labelledby="cat-workflows">
        <h2 id="cat-workflows" className="text-sm font-semibold tracking-wider text-ink-soft uppercase">Workflows</h2>
        <a
          href="#/workflows"
          className="mt-3 block rounded-md border border-rule bg-card p-4 transition-colors hover:border-accent"
        >
          <span className="font-medium">Run Tools in Sequence</span>
          <span className="mt-1 block text-sm text-ink-soft">
            Preset recipes such as Clean, Reverse-Complement, Translate.
          </span>
        </a>
      </section>
    </>
  );
}
