type Status = 'Next' | 'Later' | 'Exploring';

const ROADMAP: readonly { status: Status; title: string; detail: string }[] = [
  { status: 'Later', title: 'Custom workflow builder', detail: 'Build your own tool chains step by step, instead of only the presets.' },
  { status: 'Later', title: 'Reverse translation', detail: 'Turn a protein back into the codons that could encode it.' },
  { status: 'Later', title: 'More file formats', detail: 'GFF and BED for annotations, and a GenBank view in File Check.' },
  { status: 'Exploring', title: 'Load by NCBI accession', detail: 'Type an accession such as NC_012920 instead of pasting a sequence.' },
  { status: 'Exploring', title: 'Command-line version', detail: 'The same checks from a terminal.' },
];

export default function Plans() {
  return (
    <>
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
    </>
  );
}
