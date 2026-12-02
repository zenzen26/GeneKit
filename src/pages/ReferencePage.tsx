import { useId } from 'react';
import { AMINO_ACIDS, AMINO_ACID_BY_LETTER } from '../core/tables/aminoAcids';
import { codonColumns, type CodonAlphabet } from '../core/tables/codonLayout';
import { GENETIC_CODES, type GeneticCodeKey } from '../core/tables/codons';

const standard = GENETIC_CODES.standard.codons;
const keys = Object.keys(GENETIC_CODES) as GeneticCodeKey[];

const DIFFERS = 'bg-accent-soft font-semibold text-accent-strong';
const cell = 'border border-rule px-2 py-1.5';
const SELECT = 'rounded-md border border-rule bg-card px-2 py-1.5 text-ink';

type Code = (typeof GENETIC_CODES)[GeneticCodeKey];

const toDna = (codon: string) => codon.replaceAll('U', 'T');
const show = (codon: string, alphabet: CodonAlphabet) => (alphabet === 'rna' ? codon.replaceAll('T', 'U') : codon);

function CodonColumns({ code, alphabet }: { code: Code; alphabet: CodonAlphabet }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {codonColumns(code, alphabet).map(({ first, rows }) => (
        <section key={first} aria-labelledby={`codons-${first}`} className="overflow-hidden rounded-md border border-rule bg-card">
          <h3 id={`codons-${first}`} className="border-b border-rule bg-soft px-3 py-2 text-sm font-semibold">
            Codons starting with <span className="font-mono">{first}</span>
          </h3>
          <ul>
            {rows.map(({ codon, letter }, i) => {
              const differs = letter !== standard[toDna(codon)];
              const isStart = (code.starts as readonly string[]).includes(toDna(codon));
              return (
                <li
                  key={codon}
                  className={`grid grid-cols-[4.5rem_2rem_1fr] items-baseline gap-2 px-3 py-1.5 ${i > 0 && i % 4 === 0 ? 'border-t border-rule' : ''} ${differs ? DIFFERS : ''}`}
                >
                  <span className="font-mono">{codon}</span>
                  <span className="font-mono font-semibold">{letter === '*' ? '*' : letter}</span>
                  <span className={differs ? '' : 'text-ink-soft'}>
                    {letter === '*' ? 'Stop' : AMINO_ACID_BY_LETTER[letter]?.three}
                    {isStart && <span className="ml-1.5 text-xs">start</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function AminoAcidList({ code, alphabet }: { code: Code; alphabet: CodonAlphabet }) {
  const codonsFor = (letter: string) => Object.entries(code.codons).filter(([, aminoAcid]) => aminoAcid === letter).map(([codon]) => codon);
  const rows = [...AMINO_ACIDS.map((aa) => ({ ...aa })), { letter: '*', three: 'Stop', name: 'Stop (termination)' }];

  return (
    <div className="overflow-x-auto">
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
                    {show(codon, alphabet)}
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

export default function ReferencePage({ codeKey, alphabetKey }: { codeKey?: string; alphabetKey?: string }) {
  const codeId = useId();
  const alphabetId = useId();
  const key = keys.find((k) => k === codeKey) ?? 'standard';
  const alphabet: CodonAlphabet = alphabetKey === 'dna' ? 'dna' : 'rna';
  const code = GENETIC_CODES[key];
  const go = (nextKey: string, nextAlphabet: string) => {
    window.location.hash = `#/reference/${nextKey}/${nextAlphabet}`;
  };

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reference</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Genetic code tables used by Translate and the ORF Finder. Each codon is followed by its one-letter amino acid
        (the same letters FASTA protein files use) and its three-letter name.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <div className="flex items-center gap-2">
          <label htmlFor={codeId}>Genetic code</label>
          <select id={codeId} name="code" value={key} onChange={(event) => go(event.target.value, alphabet)} className={SELECT}>
            {keys.map((k) => (
              <option key={k} value={k}>{`${GENETIC_CODES[k].id}. ${GENETIC_CODES[k].name}`}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={alphabetId}>Write codons as</label>
          <select id={alphabetId} name="alphabet" value={alphabet} onChange={(event) => go(key, event.target.value)} className={SELECT}>
            <option value="rna">RNA (U)</option>
            <option value="dna">DNA (T)</option>
          </select>
        </div>
      </div>

      <section className="mt-6 space-y-3" aria-labelledby="grid-title">
        <h2 id="grid-title" className="text-lg font-semibold tracking-tight">Codon Table</h2>
        <p className="text-sm text-ink-soft">
          Find the first base to pick a column, then read down to the codon you want.
          {key !== 'standard' && ' Shaded codons differ from the standard code.'}
        </p>
        <CodonColumns code={code} alphabet={alphabet} />
        <p className="text-sm text-ink-soft">
          Start codons: <span className="font-mono">{code.starts.map((codon) => show(codon, alphabet)).join(', ')}</span>
        </p>
      </section>

      <section className="mt-10 space-y-3" aria-labelledby="list-title">
        <h2 id="list-title" className="text-lg font-semibold tracking-tight">Amino Acids and Their Codons</h2>
        <AminoAcidList code={code} alphabet={alphabet} />
      </section>
    </>
  );
}
