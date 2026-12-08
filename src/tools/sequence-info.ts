import type { ToolInfo } from './types';

export const sequenceInfoTool: ToolInfo = {
  id: 'sequence-info',
  name: 'Sequence Info',
  category: 'Sequence',
  description: 'Detects DNA, RNA or protein, then reports length, GC content, invalid characters and composition.',
  input: 'any',
  output: 'report',
  load: () => import('./sequence-info.run'),
};
