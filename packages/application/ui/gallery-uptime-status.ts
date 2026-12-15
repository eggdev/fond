import { simulator } from '@repo/application/ui/gallery-simulator';
import * as UptimeStatus from '@repo/design-system/fixtures/uptime-status';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The status page's server: an outage starts or ends, or a failed load retries. */
export const UptimeIntent = UiSchema.TaggedEnum({ Toggled: {}, Retried: {} });

export const uptimeSimulator = (name: string) =>
  simulator({
    name,
    data: Schema.Struct({ simulating: Schema.Boolean, status: Schema.String }),
    intent: UptimeIntent,
    delayMs: (intent) => (intent._tag === 'Toggled' ? 300 : 700),
    asked: (data, intent) =>
      UptimeIntent.match(intent, {
        Toggled: () => data,
        Retried: () => ({ ...data, status: 'loading' }),
      }),
    answer: (data, intent) =>
      UptimeIntent.match(intent, {
        Toggled: () => ({ data: { ...data, simulating: !data.simulating } }),
        Retried: () => ({ data: { ...data, status: 'ready' } }),
      }),
  });

/** What the gallery passes the status page: fixture services and copy, with or without the outage. */
export const uptimeOptions = (simulating: boolean, loaded = true) => {
  const sample = UptimeStatus.uptimeSample(simulating);
  return {
    subtitle: simulating ? 'Simulation, no clinic is affected' : 'Fernhill status, last 90 days',
    locale: 'en-US',
    services: loaded ? sample.services : [],
    incidents: loaded ? sample.incidents : [],
    start: UptimeStatus.uptimeStart,
    days: UptimeStatus.uptimeDays,
    responseTimes: UptimeStatus.uptimeResponseTimes,
    ...(simulating ? { defaultService: 'reminders' } : {}),
    empty: { title: 'No services yet', description: 'Each monitored service gets a strip here.' },
  };
};

export const uptimeInitial = (status: 'ready' | 'error') => ({
  initial: { simulating: false, status },
});
