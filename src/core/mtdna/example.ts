/**
 * Made-up example, not from a real person. The common variants are well-known differences between many people and
 * the rCRS reference. The heteroplasmic ones are classic disease-associated positions, with invented fractions.
 */
export const EXAMPLE_VCF = [
  '##fileformat=VCFv4.2',
  '##FORMAT=<ID=GT,Number=1,Type=String,Description="Genotype">',
  '##FORMAT=<ID=AF,Number=1,Type=Float,Description="Allele fraction">',
  '##FORMAT=<ID=DP,Number=1,Type=Integer,Description="Read depth">',
  '##contig=<ID=chrM,length=16569>',
  '#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\texample-sample',
  'chrM\t73\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.999:2410',
  'chrM\t263\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.998:2688',
  'chrM\t750\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:1.000:3012',
  'chrM\t1438\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.997:2975',
  'chrM\t3243\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.18:2840',
  'chrM\t4769\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.999:2766',
  'chrM\t8860\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:1.000:3120',
  'chrM\t8993\t.\tT\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.35:2105',
  'chrM\t10398\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.62:2230',
  'chrM\t11778\t.\tG\tA\t.\tPASS\t.\tGT:AF:DP\t1:0.08:2592',
  'chrM\t14459\t.\tG\tA\t.\tPASS\t.\tGT:AF:DP\t1:0.03:2418',
  'chrM\t15326\t.\tA\tG\t.\tPASS\t.\tGT:AF:DP\t1:0.999:2899',
  'chrM\t16189\t.\tT\tC\t.\tPASS\t.\tGT:AF:DP\t1:0.27:1880',
].join('\n');
