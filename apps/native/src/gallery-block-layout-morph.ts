import { blockLayoutMorph } from '@repo/design-system/ui/native/block-layout-morph';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockLayoutMorph<M>(h: ThemedH<M>) {
  return {
    'block-layout-morph': () => blockLayoutMorph(h, { key: 'layout-morph' }),
  };
}
