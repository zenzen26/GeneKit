import { useEffect, useId, useState } from 'react';
import { AMINO_ACID_BY_LETTER } from '../core/tables/aminoAcids';
import { codonColumns, type CodonAlphabet } from '../core/tables/codonLayout';
import { AMINO_ROWS, filterAminoAcids, lookupCodon, type CodonLookup } from '../core/tables/codonLookup';
import { GENETIC_CODES, type GeneticCodeKey } from '../core/tables/codons';

const standard = GENETIC_CODES.standard.codons;
const keys = Object.keys(GENETIC_CODES) as GeneticCodeKey[];

const DIFFERS = 'bg-accent-soft font-semibold text-accent-strong';
const HIGHLIGHT = 'bg-ink font-semibold text-white';
const cell = 'border border-rule px-2 py-1.5';
const SELECT = 'rounded-md border border-rule bg-card px-2 py-1.5 text-ink';
const SEARCH = 'mt-1.5 w-full rounded-md border border-rule bg-card px-3 py-2';

type Code = (typeof GENETIC_CODES)[GeneticCodeKey];

const toDna = (codon: string) => codon.replaceAll('U', 'T');
const show = (codon: string, alphabet: CodonAlphabet) => (alphabet === 'rna' ? codon.replaceAll('T', 'U') : codon);

function highlightedCodons(lookup: CodonLookup): ReadonlySet<string> {
  if (lookup.status === 'found') return new Set([lookup.codon]);
  if (lookup.status === 'prefix') return new Set(lookup.codons);
  return new Set();
}

function CodonResult({ lookup, alphabet }: { lookup: CodonLookup; alphabet: CodonAlphabet }) {
  if (lookup.status === 'empty') return null;
  if (lookup.status === 'invalid') {
    return <p role="status" className="mt-2 text-sm text-danger">Use up to three of the letters A, C, G and U (or T).</p>;
  }
  if (lookup.status === 'prefix') {
    return (
      <p role="status" className="mt-2 text-sm">
        {lookup.codons.length} codons start with <span className="font-mono">{show(lookup.prefix, alphabet)}</span>:{' '}
        <span className="font-mono">{lookup.codons.map((codon) => show(codon, alphabet)).join(', ')}</span>
      </p>
    );
  }
  const aminoAcid = AMINO_ROWS.find((row) => row.letter === lookup.letter)!;
  return (
    <p role="status" className="mt-2 text-sm">
      <span className="font-mono font-semibold">{show(lookup.codon, alphabet)}</span>{' '}
      {lookup.letter === '*' ? 'is a stop codon.' : `codes for ${aminoAcid.name} (${aminoAcid.three}, ${aminoAcid.letter}).`}
      {lookup.isStart && ' It can also start translation.'}
    </p>
  );
}

function CodonColumns({ code, alphabet, lookup }: { code: Code; alphabet: CodonAlphabet; lookup: CodonLookup }) {
  const highlighted = highlightedCodons(lookup);
  const active = highlighted.size > 0;
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {codonColumns(code, alphabet).map(({ first, rows }) => (
        <section key={first} aria-labelledby={`codons-${first}`} className="overflow-hidden rounded-md border border-rule bg-card">
          <h3 id={`codons-${first}`} className="border-b border-rule bg-soft px-3 py-2 text-sm font-semibold">
            Codons starting with <span className="font-mono">{first}</span>
          </h3>
          <ul>
            {rows.map(({ codon, letter }, i) => {
              const dna = toDna(codon);
              const differs = letter !== standard[dna];
              const isStart = (code.starts as readonly string[]).includes(dna);
              const marked = highlighted.has(dna);
              return (
                <li
                  key={codon}
                  id={`codon-${dna}`}
                  className={`grid grid-cols-[4.5rem_2rem_1fr] items-baseline gap-2 px-3 py-1.5 ${i > 0 && i % 4 === 0 ? 'border-t border-rule' : ''} ${
                    marked ? HIGHLIGHT : differs ? DIFFERS : active ? 'opacity-40' : ''
                  }`}
                >
                  <span className="font-mono">{codon}</span>
                  <span className="font-mono font-semibold">{letter}</span>
                  <span className={marked || differs ? '' : 'text-ink-soft'}>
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

function AminoAcidList({ code, alphabet, query }: { code: Code; alphabet: CodonAlphabet; query: string }) {
  const { rows, codon } = filterAminoAcids(code, query);
  const codonsFor = (letter: string) => Object.entries(code.codons).filter(([, aminoAcid]) => aminoAcid === letter).map(([item]) => item);

  return (
    <>
      <p role="status" className="mt-2 min-h-5 text-sm text-ink-soft">
        {query.trim() === '' ? '' : rows.length === 0 ? `No amino acid matches “${query.trim()}”.` : `${rows.length} ${rows.length === 1 ? 'match' : 'matches'}`}
      </p>
      {rows.length > 0 && (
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
                    {codonsFor(letter).map((item) => (
                      <span
                        key={item}
                        className={`mr-2 inline-block rounded px-1 ${item === codon ? HIGHLIGHT : code.codons[item] !== standard[item] ? DIFFERS : ''}`}
                      >
                        {show(item, alphabet)}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function useLookupControls(codeKey: string | undefined, alphabetKey: string | undefined, page: string) {
  const key = keys.find((k) => k === codeKey) ?? 'standard';
  const alphabet: CodonAlphabet = alphabetKey === 'dna' ? 'dna' : 'rna';
  const go = (nextKey: string, nextAlphabet: string) => {
    window.location.hash = `#/${page}/${nextKey}/${nextAlphabet}`;
  };
  return { key, alphabet, code: GENETIC_CODES[key], go };
}

function Controls({ keyName, alphabet, go }: { keyName: GeneticCodeKey; alphabet: CodonAlphabet; go(code: string, alphabet: string): void }) {
  const codeId = useId();
  const alphabetId = useId();
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
      <div className="flex items-center gap-2">
        <label htmlFor={codeId}>Genetic code</label>
        <select id={codeId} name="code" value={keyName} onChange={(event) => go(event.target.value, alphabet)} className={SELECT}>
          {keys.map((k) => (
            <option key={k} value={k}>{`${GENETIC_CODES[k].id}. ${GENETIC_CODES[k].name}`}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor={alphabetId}>Write codons as</label>
        <select id={alphabetId} name="alphabet" value={alphabet} onChange={(event) => go(keyName, event.target.value)} className={SELECT}>
          <option value="rna">RNA (U)</option>
          <option value="dna">DNA (T)</option>
        </select>
      </div>
    </div>
  );
}

interface LookupPageProps {
  codeKey?: string;
  alphabetKey?: string;
}

export function CodonLookupPage({ codeKey, alphabetKey }: LookupPageProps) {
  const codonId = useId();
  const [codonText, setCodonText] = useState('');
  const { key, alphabet, code, go } = useLookupControls(codeKey, alphabetKey, 'codons');
  const lookup = lookupCodon(code, codonText);
  const foundCodon = lookup.status === 'found' ? lookup.codon : '';

  useEffect(() => {
    if (foundCodon) document.getElementById(`codon-${foundCodon}`)?.scrollIntoView({ block: 'nearest' });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the table re-renders for a new code (key), so scroll again
  }, [foundCodon, key]);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Codon Lookup</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Look up what a codon codes for under the standard or the vertebrate mitochondrial genetic code. Amino acids are
        shown with their one-letter code (the letters FASTA protein files use) and their three-letter name.
      </p>
      <Controls keyName={key} alphabet={alphabet} go={go} />

      <section className="mt-8" aria-labelledby="grid-title">
        <h2 id="grid-title" className="text-lg font-semibold tracking-tight">Codon Table</h2>
        <label htmlFor={codonId} className="mt-2 block text-sm text-ink-soft">
          Type a codon to see what it codes for and highlight it below. One or two letters highlight every codon that
          starts with them.
        </label>
        <input
          id={codonId}
          type="search"
          name="codon"
          value={codonText}
          onChange={(event) => setCodonText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setCodonText('');
          }}
          placeholder="For example AUG…"
          autoComplete="off"
          spellCheck={false}
          maxLength={8}
          className={`${SEARCH} font-mono`}
        />
        <CodonResult lookup={lookup} alphabet={alphabet} />
        <CodonColumns code={code} alphabet={alphabet} lookup={lookup} />
        <p className="mt-3 text-sm text-ink-soft">
          {key !== 'standard' && 'Shaded codons differ from the standard code. '}
          Start codons: <span className="font-mono">{code.starts.map((codon) => show(codon, alphabet)).join(', ')}</span>
        </p>
      </section>
    </>
  );
}

export function AminoAcidLookupPage({ codeKey, alphabetKey }: LookupPageProps) {
  const aminoId = useId();
  const [aminoText, setAminoText] = useState('');
  const { key, alphabet, code, go } = useLookupControls(codeKey, alphabetKey, 'amino-acids');

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Amino Acid Lookup</h1>
      <p className="mt-1 text-ink-soft text-pretty">
        Find which codons encode an amino acid, under the standard or the vertebrate mitochondrial genetic code. Search
        by name, three-letter code, one-letter code or codon.
      </p>
      <Controls keyName={key} alphabet={alphabet} go={go} />

      <section className="mt-8" aria-labelledby="list-title">
        <h2 id="list-title" className="text-lg font-semibold tracking-tight">Amino Acids and Their Codons</h2>
        <label htmlFor={aminoId} className="mt-2 block text-sm text-ink-soft">
          Type an amino acid name, a three-letter code, a one-letter code, or a codon to filter the list.
        </label>
        <input
          id={aminoId}
          type="search"
          name="aminoAcid"
          value={aminoText}
          onChange={(event) => setAminoText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setAminoText('');
          }}
          placeholder="For example leucine, Leu, L or CUG…"
          autoComplete="off"
          spellCheck={false}
          className={SEARCH}
        />
        <AminoAcidList code={code} alphabet={alphabet} query={aminoText} />
      </section>
    </>
  );
}
