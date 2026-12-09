import type { ToolInfo } from './types';

export const gcWindowTool: ToolInfo = {
  id: 'gc-window',
  name: 'Sliding Window GC',
  category: 'Sequence',
  description:
    'Slides a window along each sequence and reports GC content, GC skew (G − C)/(G + C) and CpG observed/expected per window, then lists CpG-island-like regions (windows of 200+ bases with GC above 50% and CpG o/e above 0.6, merged).',
  input: 'nucleotide',
  output: 'report',
  options: [
    { id: 'window', label: 'Window Size (bases)', type: 'number', default: 200, min: 2, max: 1_000_000 },
    { id: 'step', label: 'Step (bases)', type: 'number', default: 50, min: 1, max: 1_000_000 },
  ],
  stream: { separator: '\n\n' },
  load: () => import('./gc-window.run'),
};
