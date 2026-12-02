import { GENETIC_CODES } from '../core/tables/codons';

const BASES = ['T', 'C', 'A', 'G'] as const;
const standard = GENETIC_CODES.standard.codons;

function CodonTable({ code }: { code: (typeof GENETIC_CODES)[keyof typeof GENETIC_CODES] }) {
  return (
    <section className="mt-8" aria-labelledby={`code-${code.id}`}>
      <h2 id={`code-${code.id}`} className="text-lg font-semibold tracking-tight">
        {code.id}. {code.name}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Start codons: <span className="font-mono">{code.starts.join(', ')}</span>
        {code.id !== 1 && ' · Codons that differ from the standard code are highlighted.'}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full max-w-xl border-collapse text-sm">
          <caption className="sr-only">{code.name} genetic code</caption>
          <thead>
            <tr>
              <th scope="col" className="border border-rule bg-paper p-2 text-left font-medium">First, second</th>
              {BASES.map((base) => (
                <th key={base} scope="col" className="border border-rule bg-paper p-2 font-mono font-medium">
                  …{base}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BASES.flatMap((first) =>
              BASES.map((second) => (
                <tr key={first + second}>
                  <th scope="row" className="border border-rule bg-paper p-2 text-left font-mono font-medium">
                    {first}{second}…
                  </th>
                  {BASES.map((third) => {
                    const codon = first + second + third;
                    const aminoAcid = code.codons[codon];
                    const differs = aminoAcid !== standard[codon];
                    return (
                      <td
                        key={third}
                        className={`border border-rule bg-card p-2 text-center font-mono ${differs ? 'bg-accent-soft font-semibold text-accent-strong' : ''}`}
                      >
                        {codon} {aminoAcid === '*' ? 'Stop' : aminoAcid}
                      </td>
                    );
                  })}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function ReferencePage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reference</h1>
      <p className="mt-1 max-w-prose text-ink-soft text-pretty">
        Genetic code tables used by Translate. Codons are written as DNA; in RNA, read T as U.
      </p>
      {Object.values(GENETIC_CODES).map((code) => (
        <CodonTable key={code.id} code={code} />
      ))}
    </>
  );
}
