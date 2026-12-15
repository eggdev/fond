import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { galleryCardVariants } from '@/src/gallery-variants-b-cards';
import { galleryChoiceVariants } from '@/src/gallery-variants-b-choice';

export function galleryVariantsB<M>(h: ThemedH<M>) {
  return {
    ...galleryCardVariants(h),
    ...galleryChoiceVariants(h),
  };
}
