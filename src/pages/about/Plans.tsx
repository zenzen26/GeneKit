import { ExternalLink } from '../../components/ui/ExternalLink';
import { NEW_ISSUE_URL } from '../../lib/links';

type Status = 'Next' | 'Later' | 'Exploring';

/** Planned work. Empty when everything planned is built; the page then says so. */
const ROADMAP: readonly { status: Status; title: string; detail: string }[] = [];

const RECENT: readonly { title: string; detail: string }[] = [
  { title: 'In-silico PCR', detail: 'Where a primer pair binds, the products it makes (circular templates too), and primer-dimer and hairpin checks.' },
  { title: 'Virtual Digest', detail: 'Cut linear or circular DNA with 98 enzymes, Golden Gate (Type IIS) ones included, and see the fragment sizes.' },
  { title: 'Sequence Map', detail: 'A GenBank record or any sequence drawn with its features, ORFs, cut sites and motif hits.' },
  { title: 'Protein Parameters and Codon Usage', detail: 'ProtParam values (pI, extinction coefficient, GRAVY…), codon tables with CAI, and 19 NCBI genetic codes.' },
  { title: 'More checks on mtDNA', detail: 'A haplocheck-style contamination check, quality and depth filters, and a depth-aware comparison of two samples.' },
  { title: 'Send to, examples and Featured', detail: 'Every result can go straight to the next tool, every tool has an example, and the main features are listed first.' },
  { title: 'Build your own workflow', detail: 'Choose tools and options step by step; the workflow is saved in the page link to bookmark or share.' },
  { title: 'Reverse translation', detail: 'Protein back to degenerate DNA, marking the residues no single codon pattern covers exactly.' },
  { title: 'Load by NCBI accession', detail: 'Fetch nucleotide or protein records as FASTA or GenBank by typing an accession.' },
  { title: 'More formats in File Check', detail: 'GenBank, GFF/GTF and BED, alongside FASTQ, FASTA and VCF.' },
  { title: 'Recent files', detail: 'The last five files you loaded, kept in your browser to pick again on any tool.' },
  { title: 'Large files', detail: 'Per-sequence tools stream big FASTA files in batches; every tool’s memory use was measured and capped.' },
];

export default function Plans() {
  return (
    <>
      {ROADMAP.length > 0 ? (
        <>
          <p className="text-ink-soft">This is a plan, not a promise. Order and scope may change. To nudge it, open a feature request.</p>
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
        </>
      ) : (
        <p>
          Everything planned so far has been built. If there is a tool or format you would like,{' '}
          <ExternalLink href={NEW_ISSUE_URL}>open a feature request</ExternalLink>.
        </p>
      )}

      <h2 className="font-medium">Recently added</h2>
      <ul className="divide-y divide-rule rounded-md border border-rule bg-card">
        {RECENT.map(({ title, detail }) => (
          <li key={title} className="p-3">
            <span className="font-medium">{title}</span>
            <span className="block text-sm text-ink-soft">{detail}</span>
          </li>
        ))}
      </ul>

      <p className="text-sm text-ink-soft">
        Not planned: whole-genome analysis, read alignment and variant calling, which dedicated tools do far better; and a
        command-line or installable version, because GeneKit is meant to work without installing anything.
      </p>
    </>
  );
}
