import { rng } from '@repo/design-system/fixtures/random';
import type {
  UptimeIncident,
  UptimeService,
} from '@repo/design-system/ui/block-uptime-status-options';

/** Sample status of five clinic services for BlockUptimeStatus, for the gallery, the tests and the journeys. */
const DAYS = 90;
const POINTS = 48;
const FIRST_DAY = new Date(2026, 7, 3);
const REMINDERS = 2;

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayIso = (day: number) =>
  iso(new Date(FIRST_DAY.getFullYear(), FIRST_DAY.getMonth(), FIRST_DAY.getDate() + day));

type SampleIncident = Omit<UptimeIncident, 'service' | 'date'> & {
  readonly service: number;
  readonly day: number;
};

const SERVICES = [
  { name: 'Booking page', uptime: 99.96, mean: 189, low: 158, high: 212 },
  { name: 'Clinic calendar', uptime: 99.95, mean: 142, low: 118, high: 171 },
  { name: 'Reminders', uptime: 99.96, mean: 233, low: 201, high: 268 },
  { name: 'Patient records', uptime: 99.98, mean: 121, low: 98, high: 149 },
  { name: 'Sign-in', uptime: 99.97, mean: 96, low: 74, high: 122 },
];

const INCIDENTS: ReadonlyArray<SampleIncident> = [
  {
    id: 'reminders-oct-24',
    service: 2,
    day: 82,
    status: 'risk',
    title: 'Reminder texts sent late',
    minutes: 47,
    started: '07:40',
    effect: 'Appointment reminders left the queue up to 47 minutes late. No texts were lost.',
  },
  {
    id: 'booking-oct-12',
    service: 0,
    day: 70,
    status: 'watch',
    title: 'Booking page slow to load',
    minutes: 12,
    started: '12:05',
    effect: 'The page took several seconds to open. Bookings still went through.',
  },
  {
    id: 'calendar-oct-5',
    service: 1,
    day: 63,
    status: 'risk',
    title: 'Calendar changes did not save',
    minutes: 64,
    started: '09:18',
    effect:
      'Changes made in the calendar were not kept. Clinics were asked to re-enter them once the fix was live.',
  },
  {
    id: 'signin-sep-28',
    service: 4,
    day: 56,
    status: 'watch',
    title: 'Sign-in codes arrived late',
    minutes: 8,
    started: '08:52',
    effect: 'One-time sign-in codes took up to a minute to arrive.',
  },
  {
    id: 'records-sep-20',
    service: 3,
    day: 48,
    status: 'watch',
    title: 'Patient records slow to open',
    minutes: 9,
    started: '15:31',
    effect: 'Records opened slowly. Nothing was changed or lost.',
  },
  {
    id: 'booking-sep-3',
    service: 0,
    day: 31,
    status: 'risk',
    title: 'Booking page would not open',
    minutes: 31,
    started: '06:12',
    effect: 'The booking page showed an error. Phone and front-desk bookings were not affected.',
  },
  {
    id: 'signin-aug-9',
    service: 4,
    day: 6,
    status: 'watch',
    title: 'Sign-in asked twice',
    minutes: 5,
    started: '10:44',
    effect: 'Some people were asked to sign in a second time.',
  },
];

const SIMULATED: SampleIncident = {
  id: 'simulated',
  service: REMINDERS,
  day: DAYS - 1,
  status: 'risk',
  title: 'Simulated outage',
  minutes: 38,
  started: '13:20',
  effect: 'This is a simulation. No clinic is affected.',
  ongoing: true,
};

function fitted(
  shape: ReadonlyArray<number>,
  low: number,
  high: number,
  targetMean: number,
): ReadonlyArray<number> {
  const lo = Math.min(...shape);
  const hi = Math.max(...shape);
  const span = hi - lo || 1;
  const unit = shape.map((s) => (s - lo) / span);
  const target = (targetMean - low) / (high - low);
  const avg = (p: number) => {
    let sum = 0;
    for (const u of unit) {
      sum += u ** p;
    }
    return sum / unit.length;
  };
  let a = 0.1;
  let b = 12;
  for (let k = 0; k < 40; k++) {
    const mid = (a + b) / 2;
    if (avg(mid) > target) {
      a = mid;
    } else {
      b = mid;
    }
  }
  const p = (a + b) / 2;
  return unit.map((u) => Math.round(low + (high - low) * u ** p));
}

function buildNormal(serviceIndex: number): ReadonlyArray<number> {
  const s = SERVICES[serviceIndex] ?? SERVICES[0] ?? { low: 0, high: 1, mean: 0 };
  const rand = rng(serviceIndex * 7919 + 13);
  const p1 = rand() * 6;
  const p2 = rand() * 6;
  const p3 = rand() * 6;
  const shape = globalThis.Array.from(
    { length: POINTS },
    (_, i) =>
      0.55 * Math.sin(i * 0.31 + p1) +
      0.4 * Math.sin(i * 0.83 + p2) +
      0.25 * Math.sin(i * 1.7 + p3) +
      (rand() - 0.5) * 0.3,
  );
  return fitted(shape, s.low, s.high, s.mean);
}

function buildSpiking(): ReadonlyArray<number> {
  const rand = rng(4242);
  const shape = globalThis.Array.from(
    { length: POINTS },
    (_, i) =>
      0.06 +
      rand() * 0.07 +
      Math.exp(-(((i - 41) / 3.2) ** 2)) +
      0.5 * Math.exp(-(((i - 33) / 2.6) ** 2)) +
      0.22 * Math.exp(-(((i - 45) / 1.6) ** 2)),
  );
  return fitted(shape, 136, 1037, 294);
}

const idOf = (name: string) => name.toLowerCase().replaceAll(' ', '-');

/** The first day the strips show. */
export const uptimeStart = dayIso(0);
export const uptimeDays = DAYS;

/** The half hours of the last day that the response chart reads, as ISO date-times. */
export const uptimeResponseTimes: ReadonlyArray<string> = globalThis.Array.from(
  { length: POINTS },
  (_, i) => {
    const d = new Date(2026, 9, 30, 14, 30 + i * 30);
    return `${iso(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  },
);

/** The services and incidents as a caller passes them; `simulating` adds a live outage on Reminders. */
export const uptimeSample = (simulating: boolean) => ({
  services: SERVICES.map((s, i): UptimeService => ({
    id: idOf(s.name),
    name: s.name,
    uptime: simulating && i === REMINDERS ? 99.89 : s.uptime,
    status: simulating && i === REMINDERS ? 'risk' : 'good',
    response: simulating && i === REMINDERS ? buildSpiking() : buildNormal(i),
  })),
  incidents: (simulating ? [SIMULATED, ...INCIDENTS] : INCIDENTS).map(
    ({ service, day, ...inc }): UptimeIncident => ({
      ...inc,
      service: idOf(SERVICES[service]?.name ?? ''),
      date: dayIso(day),
    }),
  ),
});
