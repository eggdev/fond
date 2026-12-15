import { blockResearchRun } from '@repo/design-system/ui/native/block-research-run';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockResearchRun<M>(h: ThemedH<M>) {
  return {
    'block-research-run': () => blockResearchRun(h, { key: 'research-run' }),
  };
}
