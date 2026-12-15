import type { Html } from 'effect/ui/html';

import { sonnerDemo } from '@/src/gallery-sonner';
import { toasterDemo } from '@/src/gallery-toaster';

export function galleryToast<M>(h: Html.H<M>) {
  return {
    sonner: () => sonnerDemo(h),
    toast: () => toasterDemo(h),
  };
}
