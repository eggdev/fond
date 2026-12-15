import { blockWeekCalendar } from '@repo/design-system/ui/native/block-week-calendar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockWeekCalendar<M>(h: ThemedH<M>) {
  return {
    'block-week-calendar': () => blockWeekCalendar(h, { key: 'week-calendar' }),
  };
}
