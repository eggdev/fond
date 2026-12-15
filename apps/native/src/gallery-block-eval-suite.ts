import { blockEvalSuite } from '@repo/design-system/ui/native/block-eval-suite';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockEvalSuite<M>(h: ThemedH<M>) {
  return {
    'block-eval-suite': () => blockEvalSuite(h, { key: 'eval-suite' }),
  };
}
