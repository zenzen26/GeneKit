import { useEffect, type ReactNode } from 'react';
import { ExternalLink } from '../components/ui/ExternalLink';
import { CONTRIBUTING_URL, GITHUB_PROFILE_URL, ISSUES_URL, NEW_ISSUE_URL, PORTFOLIO_URL } from '../lib/links';
import { ABOUT_SECTIONS, type AboutSectionId } from './aboutSections';

type Status = 'Next' | 'Later' | 'Exploring';

const ROADMAP: readonly { status: Status; title: string; detail: string }[] = [
  { status: 'Next', title: 'Streaming for the biggest files', detail: 'Tools now take files up to 100 MB of text in a background worker. Processing record by record without holding the whole file would lift that.' },
  { status: 'Next', title: 'Compare samples from two files', detail: 'On the mtDNA map, compare a sample from one file with a sample from another, not only within one file.' },
  { status: 'Later', title: 'Custom workflow builder', detail: 'Build your own tool chains step by step, instead of only the presets.' },
  { status: 'Later', title: 'Reverse translation', detail: 'Turn a protein back into the codons that could encode it.' },
  { status: 'Later', title: 'More file formats', detail: 'GFF and BED for annotations, and a GenBank view in File Check.' },
  { status: 'Exploring', title: 'Load by NCBI accession', detail: 'Type an accession such as NC_012920 instead of pasting a sequence.' },
  { status: 'Exploring', title: 'Command-line version', detail: 'The same checks from a terminal.' },
];

function Section({ id, children }: { id: AboutSectionId; children: ReactNode }) {
  const title = ABOUT_SECTIONS.find((section) => section.id === id)!.title;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-10 scroll-mt-20 md:scroll-mt-4">
      <h2 id={`${id}-title`} className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-pretty">{children}</div>
    </section>
  );
}

export default function AboutPage({ sectionId }: { sectionId?: string }) {
  useEffect(() => {
    if (sectionId) document.getElementById(sectionId)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [sectionId]);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">About</h1>

      <Section id="purpose">
        <p>
          GeneKit is a small set of tools for the quick checks that come up all the time in sequence work: what is the
          reverse complement of this primer, what does this read translate to, where does this enzyme cut, is this FASTQ
          file intact, and how good are its quality scores.
        </p>
        <p>
          It is for the moments when opening a terminal, setting up an environment or pasting a sequence into a website
          you don’t trust feels like too much. Everything runs in your browser, so nothing is uploaded.
        </p>
        <p>
          It is not trying to replace Biopython, SeqKit, EMBOSS or workflow tools like Nextflow. For large datasets and
          production analysis, use those. Where GeneKit overlaps with them, its results are tested against Biopython, and
          the places where it deliberately differs are written down.
        </p>
      </Section>

      <Section id="limitations">
        <div>
          <h3 className="font-medium">Melting temperature and magnesium</h3>
          <p className="mt-1">
            Tm is the temperature at which half of a DNA duplex comes apart, and salt raises it. GeneKit lets you set
            sodium only (default 50 mM). Real PCR buffers also contain magnesium, typically 1.5 to 3 mM, which raises Tm
            further. If you give Biopython a magnesium value, its answer will be higher than GeneKit’s. With no magnesium
            the two match exactly, as tested on 150 primers. Practically, GeneKit is fine for comparing primers with each
            other under the same settings. For a real PCR buffer, expect the true Tm to be somewhat higher than shown.
          </p>
        </div>
        <div>
          <h3 className="font-medium">VCF filters and missing fields</h3>
          <p className="mt-1">
            Suppose you set “Minimum depth 50” and one variant has no depth recorded anywhere (no <code className="font-mono text-sm">DP</code> in INFO, none in the first
            sample). GeneKit can’t show that it meets the threshold, so it leaves it out instead of guessing. The same
            applies to allele fraction and to a <code className="font-mono text-sm">.</code> QUAL. To see those variants, set that filter to 0 (off). This is deliberate: including
            unknowns would quietly pass variants you meant to filter out.
          </p>
        </div>
        <div>
          <h3 className="font-medium">GenBank locations</h3>
          <p className="mt-1">
            Each feature has a location string such as <code className="font-mono text-sm">complement(join(100..200,300..400))</code>. GeneKit understands plain ranges,
            single bases, partial markers <code className="font-mono text-sm">{'<'}</code> and <code className="font-mono text-sm">{'>'}</code>, <code className="font-mono text-sm">complement(…)</code>, <code className="font-mono text-sm">join(…)</code> and <code className="font-mono text-sm">order(…)</code>. It doesn’t
            understand rarer forms like <code className="font-mono text-sm">bond(…)</code>, between-base <code className="font-mono text-sm">5^6</code>, uncertain positions like <code className="font-mono text-sm">10.20</code>, or references
            to other records like <code className="font-mono text-sm">J00194.1:100..202</code>. For those it still shows the original text in the feature table, but it
            can’t work out coordinates. So it can’t cut out that feature’s sequence, and the proteins option falls back
            to the file’s <code className="font-mono text-sm">/translation</code> qualifier when there is one.
          </p>
        </div>
      </Section>

      <Section id="developer">
        <p>
          I’m Zen, a web developer in Sydney with a growing interest in bioinformatics. I build full-stack web
          applications for a living, and GeneKit is where I combine that with learning how everyday sequence analysis
          really works. Writing the algorithms myself and checking them against established tools is how I’m learning
          the field, and I wanted the result to be something people who don’t use a command line can open and use.
        </p>
        <p>
          <ExternalLink href={GITHUB_PROFILE_URL}>GitHub (zenzen26)</ExternalLink>
          <span aria-hidden="true"> · </span>
          <ExternalLink href={PORTFOLIO_URL}>Portfolio</ExternalLink>
        </p>
      </Section>

      <Section id="maintenance">
        <p>
          I maintain GeneKit in my spare time, on a best-effort basis, so there is no guaranteed response time. All
          support happens in GitHub Issues:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong className="font-medium">Wrong result or bug:</strong> include a short example (a made-up sequence is
            fine) and, if you can, what Biopython or another tool gives instead.
          </li>
          <li>
            <strong className="font-medium">Missing tool or file format:</strong> describe what you are trying to do.
          </li>
          <li>Please don’t paste patient or other confidential data into an issue.</li>
        </ul>
        <p>
          <ExternalLink href={NEW_ISSUE_URL}>Open an issue</ExternalLink>
          <span aria-hidden="true"> · </span>
          <ExternalLink href={ISSUES_URL}>See open issues</ExternalLink>
        </p>
      </Section>

      <Section id="contributing">
        <p>Contributions are welcome, from typo fixes to new tools.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>For anything bigger than a small fix, open an issue first so we can agree on the approach.</li>
          <li>New tools need tests that compare their output with a reference, usually Biopython.</li>
          <li>Fork the repository, make your change on a branch, and open a pull request.</li>
          <li>Commit messages follow the Conventional Commits style, for example “fix: handle empty input”.</li>
        </ul>
        <p>
          <ExternalLink href={CONTRIBUTING_URL}>Read the contributing guide</ExternalLink>
        </p>
      </Section>

      <Section id="plans">
        <p className="text-ink-soft">
          This is a plan, not a promise. Order and scope may change. To nudge it, open a feature request.
        </p>
        <ul className="divide-y divide-rule rounded-md border border-rule bg-card">
          {ROADMAP.map(({ status, title, detail }) => (
            <li key={title} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 p-3">
              <span className="w-20 shrink-0 text-xs font-semibold tracking-wider text-ink-soft uppercase">{status}</span>
              <span className="min-w-0 flex-1">
                <span className="font-medium">{title}</span>
                <span className="block text-sm text-ink-soft">{detail}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink-soft">
          Not planned: whole-genome analysis, read alignment and variant calling. Dedicated tools do those far better.
        </p>
      </Section>
    </>
  );
}
