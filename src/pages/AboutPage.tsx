import type { ReactNode } from 'react';
import { ExternalLink } from '../components/ui/ExternalLink';
import { CONTRIBUTING_URL, GITHUB_PROFILE_URL, ISSUES_URL, NEW_ISSUE_URL, PORTFOLIO_URL } from '../lib/links';

type Status = 'Next' | 'Later' | 'Exploring';

const ROADMAP: readonly { status: Status; title: string; detail: string }[] = [
  { status: 'Next', title: 'VCF viewer and filters', detail: 'Read a VCF into a readable table and filter by quality, depth and allele frequency.' },
  { status: 'Next', title: 'GenBank to FASTA', detail: 'Convert a GenBank file and list its features.' },
  { status: 'Next', title: 'Mitochondrial heteroplasmy map', detail: 'A circular mtDNA map with variants coloured by allele fraction.' },
  { status: 'Later', title: 'RNA splicing', detail: 'Remove introns given coordinates or intron sequences.' },
  { status: 'Later', title: 'More everyday checks', detail: 'Hamming distance, transition/transversion ratio, consensus and profile matrix.' },
  { status: 'Later', title: 'Melting temperature and primer checks', detail: 'Tm and a basic primer sanity check.' },
  { status: 'Later', title: 'Search and custom workflows', detail: 'A command palette to jump between tools, and a builder for your own tool chains.' },
  { status: 'Exploring', title: 'Load by NCBI accession', detail: 'Type an accession such as NC_012920 instead of pasting a sequence.' },
  { status: 'Exploring', title: 'Command-line version', detail: 'The same checks from a terminal.' },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 max-w-3xl">
      <h2 id={id} className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-pretty">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">About</h1>

      <Section id="purpose" title="Purpose">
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

      <Section id="developer" title="About the Developer">
        <p>
          I’m Zi En Tham, a web developer in Sydney with a growing interest in bioinformatics. I build full-stack web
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

      <Section id="maintenance" title="Maintenance and Support">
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

      <Section id="contributing" title="Contributing">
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

      <Section id="plans" title="Feature Plans">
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
