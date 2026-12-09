import type { ToolInfo } from './types';

export const hweTestTool: ToolInfo = {
  id: 'hwe-test',
  name: 'Hardy-Weinberg Test',
  category: 'Genetics',
  description:
    'Tests whether genotype counts at one site fit Hardy-Weinberg equilibrium. Enter the counts as "AA 298, Aa 489, aa 213" or as three numbers in the order AA, Aa, aa. You get the allele frequencies, the expected counts, the chi-square test (1 degree of freedom) and the exact test of Wigginton, Cutler & Abecasis (2005), the standard test for SNPs, which stays valid for small samples and rare alleles.',
  input: 'counts',
  output: 'report',
  fixedWidth: true,
  load: () => import('./hwe-test.run'),
};
