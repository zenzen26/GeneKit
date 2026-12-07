/**
 * Made-up example, not from real people: a mother and child. The common variants are well-known differences between
 * many people and the rCRS reference. The heteroplasmic ones are classic disease-associated positions, with invented
 * fractions that shift between generations (the mtDNA bottleneck), and one variant each that the other does not carry.
 */
export const EXAMPLE_VCF = [
  '##fileformat=VCFv4.2',
  '##FORMAT=<ID=GT,Number=1,Type=String,Description="Genotype">',
  '##FORMAT=<ID=AF,Number=1,Type=Float,Description="Allele fraction">',
  '##FORMAT=<ID=DP,Number=1,Type=Integer,Description="Read depth">',
  '##contig=<ID=chrM,length=16569>',
  '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\texample-mother\texample-child',
  'chrM\t73\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.999:2410\t1:0.998:2530',
  'chrM\t263\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.998:2688\t1:0.999:2604',
  'chrM\t750\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:1.000:3012\t1:1.000:2947',
  'chrM\t1438\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.997:2975\t1:0.998:3051',
  'chrM\t3243\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.18:2840\t1:0.46:2712',
  'chrM\t4769\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.999:2766\t1:0.999:2810',
  'chrM\t8860\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:1.000:3120\t1:1.000:3088',
  'chrM\t8993\t.\tT\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.35:2105\t1:0.12:2230',
  'chrM\t10398\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.62:2230\t1:0.60:2318',
  'chrM\t11778\t.\tG\tA\t.\tPASS\t.\tGT:AF:DP\t1:0.08:2592\t0:0:2477',
  'chrM\t14459\t.\tG\tA\t.\tPASS\t.\tGT:AF:DP\t1:0.03:2418\t1:0.04:2391',
  'chrM\t15326\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.999:2899\t1:0.999:2952',
  'chrM\t16189\t.\tT\tC\t.\tPASS\t.\tGT:AF:DP\t1:0.27:1880\t1:0.29:1934',
  'chrM\t16519\t.\tT\tC\t.\tPASS\t.\tGT:AF:DP\t0:0:2011\t1:0.21:2086',
].join('\n');
