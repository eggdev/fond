/** `locale` when the runtime knows the tag, else English, so a bad tag cannot break a render. */
export const knownLocale = (locale: string | undefined) => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(locale ?? []).at(0) ?? 'en-US';
  } catch {
    return 'en-US';
  }
};

/** "December 15, 2026" in English; another BCP 47 `locale` words it its own way. */
export const formatLongDate = (date: Date, locale?: string | undefined) =>
  date.toLocaleDateString(knownLocale(locale), { year: 'numeric', month: 'long', day: 'numeric' });

/** Two dates as one span, such as "Dec 1 – 7, 2026"; joined by hand where the runtime lacks formatRange, as some Hermes versions do. */
export const formatSpan = (format: Intl.DateTimeFormat, from: Date | number, to: Date | number) =>
  typeof format.formatRange === 'function'
    ? format.formatRange(from, to)
    : `${format.format(from)} – ${format.format(to)}`;
