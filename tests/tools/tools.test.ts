import { describe, expect, it } from 'vitest';
import dna from '../fixtures/dna.json';
import translations from '../fixtures/translate.json';
import fasta from '../fixtures/fasta.json';
import { parseFasta } from '../../src/core/parse/fasta';
import { TOOLS, getTool } from '../../src/tools/registry';
import { runTool } from '../../src/tools/types';

const tool = (id: string) => getTool(id)!;

describe('registry', () => {
  it('has unique ids', () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
  });
});

describe('tools accept messy pasted input', () => {
  it('cleans whitespace and digits', () => {
    expect(runTool(tool('clean-sequence'), '1 atg gcc\n 7 taa')).toBe('ATGGCCTAA');
  });

  it('reverse-complements a plain sequence matching Biopython', () => {
    for (const { seq, reverse_complement } of dna.slice(0, 50)) {
      expect(runTool(tool('reverse-complement'), ` ${seq.toLowerCase()} `).toUpperCase()).toBe(reverse_complement);
    }
  });

  it('translates matching Biopython', () => {
    for (const { seq, standard, mito } of translations.slice(0, 50)) {
      expect(runTool(tool('translate'), seq)).toBe(standard);
      expect(runTool(tool('translate'), seq, { code: 'vertebrateMito' })).toBe(mito);
    }
  });

  it('honours the reverse and complement checkboxes', () => {
    const run = (options: Record<string, boolean>) => runTool(tool('reverse-complement'), 'AACG', options);
    expect(run({ complement: false })).toBe('GCAA');
    expect(run({ reverse: false })).toBe('TTGC');
    expect(run({ complement: false, reverse: false })).toBe('AACG');
  });

  it('supports RNA without U via the alphabet option', () => {
    expect(runTool(tool('reverse-complement'), 'GACA', { alphabet: 'rna' })).toBe('UGUC');
  });

  it('transcribes in both directions', () => {
    expect(runTool(tool('transcribe'), 'ATGC')).toBe('AUGC');
    expect(runTool(tool('transcribe'), 'AUGC', { direction: 'rna-to-dna' })).toBe('ATGC');
  });
});

describe('FASTA input is processed record by record', () => {
  it('keeps headers and one record per input record', () => {
    const output = parseFasta(runTool(tool('reverse-complement'), fasta.text));
    expect(output.map((r) => r.description)).toEqual(fasta.records.map((r) => r.description));
    expect(output).toHaveLength(fasta.records.length);
    expect(output[0].sequence).toBe(runTool(tool('reverse-complement'), fasta.records[0].seq));
  });

  it('labels each record in report mode', () => {
    const report = runTool(tool('sequence-info'), '>one\nACGT\n>two\nGGGG\n');
    expect(report).toContain('# one');
    expect(report).toContain('# two');
    expect(report).toContain('GC content: 50.00%');
    expect(report).toContain('GC content: 100.00%');
  });
});

describe('sequence-info', () => {
  it('reports type, length, GC and composition for DNA', () => {
    expect(runTool(tool('sequence-info'), 'ATGCGC')).toBe(
      [
        'Type: DNA',
        'Length: 6',
        'GC content: 66.67%',
        'Invalid characters: none',
        'Composition: A 1 (16.67%), C 2 (33.33%), G 2 (33.33%), T 1 (16.67%)',
      ].join('\n'),
    );
  });

  it('identifies protein', () => {
    expect(runTool(tool('sequence-info'), 'MKTAYIAK')).toContain('Type: Protein');
  });
});
