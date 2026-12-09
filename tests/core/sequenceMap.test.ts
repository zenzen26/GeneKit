import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseGenBank } from '../../src/core/parse/genbank';
import { digest, parseEnzymeNames } from '../../src/core/motifs/digest';
import { findOrfs } from '../../src/core/translate/orfs';
import { buildSequenceMap, MAX_MAP_LENGTH, packRows } from '../../src/core/viewer/sequenceMap';

const mito = readFileSync(new URL('../fixtures/NC_012920.1.gb', import.meta.url), 'utf8');
const none = { minOrfLength: 0, enzymes: '', motif: '' };

describe('sequence map', () => {
  it('draws every GenBank feature except source, named by gene', () => {
    const map = buildSequenceMap(mito, none);
    const [record] = parseGenBank(mito);
    expect(map).toMatchObject({ name: record.id, length: 16569 });
    expect(map.items).toHaveLength(record.features.filter((f) => f.type !== 'source').reduce((sum, f) => sum + f.parts.length, 0));
    expect(map.items.find((item) => item.label === 'ND6')).toMatchObject({ strand: '-', type: 'gene' });
    // The D-loop wraps the origin, join(16024..16569,1..576): two pieces, never one bar over the whole genome.
    const dLoop = map.items.filter((item) => item.type === 'D-loop').map((item) => [item.start, item.end]);
    expect(dLoop).toEqual([[1, 576], [16024, 16569]]);
  });

  it('adds ORFs, cut sites and motif hits that agree with the tools that find them', () => {
    const fasta = '>demo\nTTGACGTAAAACGACGGCCAGTGAATTCGAGCTCGGTACCCGGGGATCCTCTAGAGTCGACCTGCAGGCATGCAAGCTTGGCGTCATAGCTGTTTCCTGACCAT\n';
    const sequence = fasta.split('\n')[1];
    const map = buildSequenceMap(fasta, { minOrfLength: 5, enzymes: 'EcoRI, HindIII', motif: 'GGATCC' });
    expect(map.items.filter((i) => i.kind === 'orf')).toHaveLength(findOrfs(sequence, { minLength: 5 }).length);
    const cuts = digest(sequence, parseEnzymeNames('EcoRI, HindIII'), 'linear').enzymes.flatMap((e) => e.cuts).sort((a, b) => a - b);
    expect(map.items.filter((i) => i.kind === 'site').map((i) => i.start)).toEqual(cuts);
    expect(map.items.filter((i) => i.kind === 'motif').map((i) => i.start)).toEqual([44, 44]);
  });

  it('refuses empty input and sequences too long to draw', () => {
    expect(() => buildSequenceMap('>x\n\n', none)).toThrow(/no sequence/);
    expect(() => buildSequenceMap('A'.repeat(MAX_MAP_LENGTH + 1), none)).toThrow(/draws up to/);
  });

  it('packs overlapping items into separate rows and keeps the gap', () => {
    const item = (start: number, end: number) => ({ kind: 'orf' as const, start, end, strand: null, label: '', type: '', detail: '' });
    const rows = packRows([item(1, 100), item(50, 150), item(110, 200), item(205, 300)], 5);
    expect(rows.map((row) => row.map((i) => i.start))).toEqual([[1, 110], [50, 205]]);
  });
});
