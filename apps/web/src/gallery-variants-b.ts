import type { Html } from 'effect/ui/html';

import { galleryCardVariants } from '@/src/gallery-variants-b-cards';
import { galleryChoiceVariants } from '@/src/gallery-variants-b-choice';

export function galleryVariantsB<M>(h: Html.H<M>) {
  return {
    ...galleryCardVariants(h),
    ...galleryChoiceVariants(h),
  };
}
