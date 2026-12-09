import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/tm_salt.json';
import { tmNearestNeighbor } from '../../src/core/stats/meltingTemp';

describe('Tm with magnesium and dNTPs (Owczarzy 2008), as Biopython Tm_NN(saltcorr=7)', () => {
  it.each(fixture.cases.map((c) => [c.primer, c] as const))('%s', (_primer, c) => {
    const tm = tmNearestNeighbor(c.primer, { sodiumMm: c.sodiumMm, magnesiumMm: c.magnesiumMm, dntpMm: c.dntpMm, primerNm: c.primerNm, templateNm: c.templateNm, saltCorrection: 7 });
    expect(tm).toBeCloseTo(c.tm, 8);
  });

  it('raises Tm when magnesium is added, and less so when dNTPs bind it', () => {
    const base = { sodiumMm: 50, primerNm: 250, templateNm: 0, saltCorrection: 7 as const };
    const none = tmNearestNeighbor('AGCGGATAACAATTTCACACAGGA', base);
    const mg = tmNearestNeighbor('AGCGGATAACAATTTCACACAGGA', { ...base, magnesiumMm: 1.5 });
    const mgDntp = tmNearestNeighbor('AGCGGATAACAATTTCACACAGGA', { ...base, magnesiumMm: 1.5, dntpMm: 0.6 });
    expect(mg).toBeGreaterThan(mgDntp);
    expect(mgDntp).toBeGreaterThan(none);
  });

  it('refuses impossible concentrations', () => {
    expect(() => tmNearestNeighbor('ACGTACGTAC', { primerNm: 10, templateNm: 40 })).toThrow(/more than half the template/);
    expect(() => tmNearestNeighbor('ACGTACGTAC', { sodiumMm: 0, saltCorrection: 7 })).toThrow(/needs magnesium/);
  });
});
