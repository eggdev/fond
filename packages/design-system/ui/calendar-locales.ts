import type { CalendarLocale } from '@repo/design-system/ui/calendar-options';
import { enUS } from 'date-fns/locale/en-US';
import { fr } from 'date-fns/locale/fr';
import { ja } from 'date-fns/locale/ja';

/** The date-fns locales a calendar can take without its caller importing date-fns. */
export const calendarLocales: Readonly<globalThis.Record<'enUS' | 'fr' | 'ja', CalendarLocale>> = {
  enUS,
  fr,
  ja,
};
