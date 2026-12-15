import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';
import * as BlockUptimeStatusFormat from '@repo/design-system/ui/block-uptime-status-format';
import type { PlacedIncident } from '@repo/design-system/ui/block-uptime-status-format';
import { uptimeStatusLabels } from '@repo/design-system/ui/block-uptime-status-options';
import type {
  UptimeIncident,
  UptimeService,
} from '@repo/design-system/ui/block-uptime-status-options';

/** What `uptimeDataOf` reads: the block's data props and the caller's label overrides. */
export type UptimeDataInput = {
  readonly services: ReadonlyArray<UptimeService>;
  readonly incidents: ReadonlyArray<UptimeIncident>;
  readonly start: string;
  readonly days: number;
  readonly responseTimes: ReadonlyArray<string>;
  readonly locale?: string | undefined;
  readonly labels: Readonly<globalThis.Record<string, string>>;
};

const noService: UptimeService = { id: '', name: '', uptime: 0, status: 'good', response: [] };

/**
 * The services and incidents as the views read them: incidents placed on a
 * service row and a day, and the lookups and formats the strips, chart and
 * list print with.
 */
export function uptimeDataOf(props: UptimeDataInput) {
  const labels = BlockAnalytics.withLabels(uptimeStatusLabels, props.labels);
  const { services, days } = props;
  const placed: ReadonlyArray<PlacedIncident> = props.incidents
    .map((inc) => ({
      ...inc,
      service: services.findIndex((s) => s.id === inc.service),
      day: BlockUptimeStatusFormat.dayIndex(props.start, inc.date),
    }))
    .filter((inc) => inc.service >= 0);
  const monthDay = new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' });
  const longDay = new Intl.DateTimeFormat(props.locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const clock = new Intl.DateTimeFormat(props.locale, { hour: '2-digit', minute: '2-digit' });
  const dayAndClock = new Intl.DateTimeFormat(props.locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const uptime = new Intl.NumberFormat(props.locale, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const int = BlockAnalytics.count(props.locale);
  const first = BlockUptimeStatusFormat.dateOf(props.start);
  const dayDate = (day: number) =>
    new Date(first.getFullYear(), first.getMonth(), first.getDate() + day);
  const incidentOn = (service: number, day: number) =>
    placed.find((i) => i.service === service && i.day === day);
  const statusLabel: Readonly<globalThis.Record<Status, string>> = {
    good: labels.good,
    watch: labels.watch,
    risk: labels.risk,
  };
  return {
    labels,
    statusLabel,
    services,
    days,
    points: props.responseTimes.length,
    placed,
    count: int,
    /** An uptime share, such as `99.89%`, in the locale's own percent form. */
    uptimeText: (pct: number) => uptime.format(pct / 100),
    monthDay: (d: Date) => monthDay.format(d),
    longDay: (d: Date) => longDay.format(d),
    /** A time of day, `HH:MM`, in the locale's clock, as the chart's times are. */
    clockOf: (hhmm: string) => {
      const [hh = 0, mm = 0] = hhmm.split(':').map(Number);
      return clock.format(new Date(2000, 0, 1, hh, mm));
    },
    dayDate,
    incidentOn,
    statusOn: (service: number, day: number): Status => incidentOn(service, day)?.status ?? 'good',
    serviceByIndex: (i: number) =>
      services[BlockUptimeStatusFormat.clamp(i, 0, services.length - 1)] ?? noService,
    pointTime: (index: number) => {
      const iso = props.responseTimes[index];
      if (iso === undefined) {
        return { clock: '', long: '' };
      }
      const at = BlockUptimeStatusFormat.dateOf(iso);
      return { clock: clock.format(at), long: dayAndClock.format(at) };
    },
    incidentDateText: (inc: PlacedIncident) =>
      inc.day === days - 1 ? labels.today : monthDay.format(dayDate(inc.day)),
    minutes: (n: number) => BlockAnalytics.fill(labels.minutesShort, { minutes: int(n) }),
  };
}
export type UptimeData = ReturnType<typeof uptimeDataOf>;
