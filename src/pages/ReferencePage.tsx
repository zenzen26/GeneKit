import { useId } from 'react';
import { AMINO_ACIDS, AMINO_ACID_BY_LETTER } from '../core/tables/aminoAcids';
import { GENETIC_CODES, type GeneticCodeKey } from '../core/tables/codons';

const BASES = ['T', 'C', 'A', 'G'] as const;
const standard = GENETIC_CODES.standard.codons;
const keys = Object.keys(GENETIC_CODES) as GeneticCodeKey[];

const DIFFERS = 'bg-accent-soft font-semibold text-accent-strong';
const cell = 'border border-rule px-2 py-1.5';

type Code = (typeof GENETIC_CODES)[GeneticCodeKey];

function label(letter: string): string {
  return letter === '*' ? 'Stop' : (AMINO_ACID_BY_LETTER[letter]?.three ?? letter);
}

function CodonGrid({ code }: { code: Code }) {
  return (
    <div className="max-w-5xl overflow-x-auto">
      <table className="w-full min-w-xl table-fixed border-collapse bg-card text-sm">
        <caption className="sr-only">{code.name} genetic code, arranged by first, second and third base</caption>
        <thead>
          <tr className="bg-soft">
            <th scope="col" rowSpan={2} className={`${cell} w-16 text-center font-medium`}>First base</th>
            <th scope="colgroup" colSpan={4} className={`${cell} text-center font-medium`}>Second base</th>
            <th scope="col" rowSpan={2} className={`${cell} w-16 text-center font-medium`}>Third base</th>
          </tr>
          <tr className="bg-soft">
            {BASES.map((base) => (
              <th key={base} scope="col" className={`${cell} text-center font-mono font-semibold`}>{base}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BASES.flatMap((first) =>
            BASES.map((third, row) => (
              <tr key={first + third} className={row === 0 ? '[&>*]:border-t-ink-soft/50' : ''}>
                {row === 0 && (
                  <th scope="rowgroup" rowSpan={4} className={`${cell} bg-soft text-center font-mono text-base font-semibold`}>
                    {first}
                  </th>
                )}
                {BASES.map((second) => {
                  const codon = first + second + third;
                  const aminoAcid = code.codons[codon];
                  const isStart = (code.starts as readonly string[]).includes(codon);
                  return (
                    <td key={second} className={`${cell} ${aminoAcid !== standard[codon] ? DIFFERS : ''}`}>
                      <span className="font-mono">{codon}</span>
                      <span className="ml-2">{label(aminoAcid)}</span>
                      {isStart && <span className="ml-1.5 text-xs text-ink-soft">start</span>}
                    </td>
                  );
                })}
                <th scope="row" className={`${cell} bg-soft text-center font-mono font-semibold`}>{third}</th>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

function AminoAcidList({ code }: { code: Code }) {
  const codonsFor = (letter: string) => Object.entries(code.codons).filter(([, aminoAcid]) => aminoAcid === letter).map(([codon]) => codon);
  const rows = [...AMINO_ACIDS.map((aa) => ({ ...aa })), { letter: '*', three: 'Stop', name: 'Stop (termination)' }];

  return (
    <div className="max-w-4xl overflow-x-auto">
      <table className="w-full min-w-md border-collapse bg-card text-sm">
        <caption className="sr-only">Codons for each amino acid in the {code.name} genetic code</caption>
        <thead>
          <tr className="bg-soft text-left">
            <th scope="col" className={`${cell} font-medium`}>Amino acid</th>
            <th scope="col" className={`${cell} font-medium`}>3-letter</th>
            <th scope="col" className={`${cell} font-medium`}>1-letter</th>
            <th scope="col" className={`${cell} font-medium`}>Codons</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ letter, three, name }) => (
            <tr key={letter}>
              <th scope="row" className={`${cell} text-left font-normal`}>{name}</th>
              <td className={`${cell} font-mono`}>{three}</td>
              <td className={`${cell} font-mono`}>{letter}</td>
              <td className={`${cell} font-mono`}>
                {codonsFor(letter).map((codon) => (
                  <span key={codon} className={`mr-2 inline-block rounded px-1 ${code.codons[codon] !== standard[codon] ? DIFFERS : ''}`}>
                    {codon}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ReferencePage({ codeKey }: { codeKey?: string }) {
  const id = useId();
  const key = keys.find((k) => k === codeKey) ?? 'standard';
  const code = GENETIC_CODES[key];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reference</h1>
      <p className="mt-1 max-w-prose text-ink-soft text-pretty">
        Genetic code tables used by Translate and the ORF Finder. Codons are written as DNA; in RNA, read T as U.
      </p>

      <div className="mt-6 flex items-center gap-2 text-sm">
        <label htmlFor={id}>Genetic code</label>
        <select
          id={id}
          name="code"
          value={key}
          onChange={(event) => {
            window.location.hash = `#/reference/${event.target.value}`;
          }}
          className="rounded-md border border-rule bg-card px-2 py-1.5 text-ink"
        >
          {keys.map((k) => (
            <option key={k} value={k}>{`${GENETIC_CODES[k].id}. ${GENETIC_CODES[k].name}`}</option>
          ))}
        </select>
      </div>

      <section className="mt-6 space-y-3" aria-labelledby="grid-title">
        <h2 id="grid-title" className="text-lg font-semibold tracking-tight">Codon Table</h2>
        <p className="text-sm text-ink-soft">
          Read across for the first and second base, then pick the row for the third base.
          {key !== 'standard' && ' Shaded codons differ from the standard code.'}
        </p>
        <CodonGrid code={code} />
        <p className="text-sm text-ink-soft">
          Start codons: <span className="font-mono">{code.starts.join(', ')}</span>
        </p>
      </section>

      <section className="mt-10 space-y-3" aria-labelledby="list-title">
        <h2 id="list-title" className="text-lg font-semibold tracking-tight">Amino Acids and Their Codons</h2>
        <AminoAcidList code={code} />
      </section>
    </>
  );
}
