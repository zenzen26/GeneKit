import type { ToolInfo } from './types';
import { DIGEST_ENZYMES } from '../core/tables/enzymes.generated';

export const virtualDigestTool: ToolInfo = {
  id: 'virtual-digest',
  name: 'Virtual Digest',
  category: 'Motifs',
  description: `Cuts a sequence with one or more restriction enzymes and lists where each cuts, the fragments in order, and their sizes largest first, as they would run on a gel. Type enzyme names separated by commas. ${DIGEST_ENZYMES.length} common enzymes are known, including Type IIS enzymes such as BsaI, BsmBI and SapI that cut outside their site; sites are found on both strands. Positions are the base after which the top strand is cut. Choose circular for a plasmid: sites across the origin are found and a fragment can wrap around it. Blocking by Dam or Dcm methylation is not checked.`,
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'enzymes', label: 'Enzymes', type: 'text', default: 'EcoRI, HindIII', placeholder: 'EcoRI, BamHI, BsaI' },
    {
      id: 'topology',
      label: 'Sequence shape',
      type: 'select',
      choices: [
        { value: 'linear', label: 'Linear' },
        { value: 'circular', label: 'Circular (plasmid)' },
      ],
      default: 'linear',
    },
  ],
  stream: { separator: '\n\n' },
  load: () => import('./virtual-digest.run'),
};
