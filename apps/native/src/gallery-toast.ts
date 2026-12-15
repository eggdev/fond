import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { sonnerDemo } from '@/src/gallery-sonner';
import { toasterDemo } from '@/src/gallery-toaster';

export function galleryToast<M>(h: ThemedH<M>) {
  return {
    sonner: () => sonnerDemo(h),
    toast: () => toasterDemo(h),
  };
}
