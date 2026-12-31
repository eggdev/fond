import { Activity, CalendarDays, HeartPulse, Laptop, Smartphone, Tv, Users } from 'lucide';

export type ReadinessPresetKey = 'green' | 'amber' | 'red';

export type ReadinessPreset = {
  readonly key: ReadinessPresetKey;
  readonly label: string;
  readonly badgeLabel: string;
  readonly badgeVariant: 'success-light' | 'warning-light' | 'destructive-light';
  readonly vitalsSummary: string;
  readonly sessionTitle: string;
  readonly sessionMeta: string;
  readonly zoneBadge: string;
  readonly rationale: string;
  readonly easyPct: number;
  readonly hardPct: number;
  readonly blocks: ReadonlyArray<{ readonly phase: string; readonly detail: string }>;
};

export const READINESS_PRESETS: Readonly<globalThis.Record<ReadinessPresetKey, ReadinessPreset>> = {
  green: {
    key: 'green',
    label: 'Green',
    badgeLabel: 'Ready to train',
    badgeVariant: 'success-light',
    vitalsSummary: 'HRV 67 ms (+2 ms) · RHR 54 bpm · 7.5h sleep',
    sessionTitle: '4x4 VO2max Interval Ride & Off-Bike Stretch',
    sessionMeta: '30 min · Peloton stage · 48h after lower strength',
    zoneBadge: 'Zone 4–5 · 158–184 bpm',
    rationale:
      'Weekly high-intensity stimulus spaced ≥48h from heavy legs while keeping your 7-day volume polarized 80/20.',
    easyPct: 78,
    hardPct: 22,
    blocks: [
      { phase: 'Warmup', detail: '5 min easy spin into Zone 1–2' },
      { phase: 'Intervals', detail: '3 × 4 min Z4–5 climb · 3 min flush' },
      { phase: 'Cooldown', detail: '5 min off-bike hip, quad & calf stretch' },
    ],
  },
  amber: {
    key: 'amber',
    label: 'Amber',
    badgeLabel: 'Dial back (Zone 2)',
    badgeVariant: 'warning-light',
    vitalsSummary: 'HRV 56 ms (-9 ms) · RHR +4 bpm · 5.7h sleep',
    sessionTitle: 'Zone 2 Aerobic Base Ride & Mobility',
    sessionMeta: '30 min · Hard intervals capped to Zone 2',
    zoneBadge: 'Zone 2 · 132–145 bpm',
    rationale:
      'Mild autonomic strain detected from Apple Health — high-intensity intervals auto-downgrade to Zone 2 base and strength rest extends to 75s.',
    easyPct: 84,
    hardPct: 16,
    blocks: [
      { phase: 'Warmup', detail: '5 min easy cadence spin in Zone 1' },
      { phase: 'Aerobic base', detail: '20 min steady conversational Zone 2 circles' },
      { phase: 'Cooldown', detail: '5 min restorative off-bike stretch' },
    ],
  },
  red: {
    key: 'red',
    label: 'Red',
    badgeLabel: 'Recover (Zone 1)',
    badgeVariant: 'destructive-light',
    vitalsSummary: 'HRV 41 ms (-24 ms) · RHR +8 bpm · 4.8h sleep',
    sessionTitle: 'Cohesive Mat Flow & Mobility',
    sessionMeta: '20 min · Active Zone 1 deload · Streak protected',
    zoneBadge: 'Zone 1 · 119–132 bpm',
    rationale:
      'Suppressed HRV and elevated resting HR — shifting to Zone 1 active mobility clears fatigue while keeping your weekly streak intact.',
    easyPct: 88,
    hardPct: 12,
    blocks: [
      { phase: 'Openers', detail: '4 min thoracic and hip-flexor decompression' },
      { phase: 'Mat flow', detail: '12 min zero-impact breath-paced mobility' },
      { phase: 'Reset', detail: '4 min parasympathetic floor cooldown' },
    ],
  },
};

export const HERO_METRICS: ReadonlyArray<{ readonly value: string; readonly label: string }> = [
  { value: '48h', label: 'Muscle & VO2 buffer' },
  { value: '80 / 20', label: 'Karvonen HR budget' },
  { value: '14-day', label: 'HealthKit window' },
  { value: 'ATH 3.2', label: 'Portable export' },
];

export const PILLARS: ReadonlyArray<{
  readonly index: string;
  readonly title: string;
  readonly body: string;
  readonly meta: string;
  readonly icon: typeof HeartPulse;
}> = [
  {
    index: '01',
    title: 'Recovery-aware sequencing',
    body: 'Tracks rolling 7-day calendar load across lifting and cycling. Enforces 48-hour recovery after heavy lower strength, upper push/pull, and VO2max intervals, and inserts a Zone 1 deload after five straight training days.',
    meta: '48h local buffers · Scheduled rest days',
    icon: CalendarDays,
  },
  {
    index: '02',
    title: 'Apple Health & HRV autoregulation',
    body: 'Syncs 14 days of Apple Health HRV, resting heart rate, sleep, and external rides or runs. Computes personal Karvonen heart-rate zones and scales session volume automatically on low-readiness mornings.',
    meta: '14-day HealthKit window · External workout deduplication',
    icon: HeartPulse,
  },
  {
    index: '03',
    title: 'Arm’s-length 3D stage & media voice cues',
    body: 'Readable from across the room on a bike or mat with scrubbable 3D form animation, live countdowns, and spoken cues routed over media audio so Peloton hardware volume keys work alongside music.',
    meta: '60fps 3D form · Reduced-motion safe · Media volume',
    icon: Activity,
  },
  {
    index: '04',
    title: 'Live household sync & multi-profile',
    body: 'Start a session on the Peloton screen and join, pause, or skip from your phone in real time. Switch between household accounts in one tap, train offline without losing progress, and export ATH 3.2.0 archives.',
    meta: 'Clock-anchored sync · Offline queue · Portable history',
    icon: Users,
  },
];

export const MICROCYCLE: ReadonlyArray<{
  readonly day: string;
  readonly session: string;
  readonly zone: string;
  readonly variant: 'info' | 'success-light' | 'warning-light' | 'secondary';
  readonly note: string;
}> = [
  {
    day: 'Mon',
    session: 'Lower strength',
    zone: 'Z2 rest ceiling',
    variant: 'info',
    note: 'Squat or hinge anchor + accessory circuit.',
  },
  {
    day: 'Tue',
    session: 'Zone 2 base ride',
    zone: 'Z2 · 60–70% HRR',
    variant: 'success-light',
    note: 'Low-eccentric aerobic flush beside lifting.',
  },
  {
    day: 'Wed',
    session: 'Upper push & pull',
    zone: 'Z2 rest ceiling',
    variant: 'info',
    note: '48h recovery bridge for legs before intervals.',
  },
  {
    day: 'Thu',
    session: '4x4 VO2max ride',
    zone: 'Z4–Z5 · Hard',
    variant: 'warning-light',
    note: 'Weekly high-intensity stimulus, ≥48h from legs.',
  },
  {
    day: 'Fri',
    session: 'Pilates & core',
    zone: 'Z2 · Low impact',
    variant: 'info',
    note: 'Reformer board stability and trunk control.',
  },
  {
    day: 'Sat',
    session: 'Active mobility',
    zone: 'Z1 · Deload',
    variant: 'success-light',
    note: 'Parasympathetic recovery after 5 training days.',
  },
  {
    day: 'Sun',
    session: 'Scheduled rest',
    zone: 'Rest / Z1',
    variant: 'secondary',
    note: 'Calendar clearance so Monday legs start fresh.',
  },
];

export const PLATFORMS: ReadonlyArray<{
  readonly title: string;
  readonly subtitle: string;
  readonly detail: string;
  readonly icon: typeof Laptop;
}> = [
  {
    title: 'Web · fond.sh',
    subtitle: 'Desktop, laptop & tablet',
    detail:
      'Plan today’s session, swap around soreness in plain English, run the 3D guided player, and export ATH 3.2.0 ZIP archives.',
    icon: Laptop,
  },
  {
    title: 'iOS · Apple Health',
    subtitle: 'iPhone & Apple Watch vitals',
    detail:
      'Native HealthKit bridge reads HRV, resting HR, sleep, and external workouts, then writes completed Fond sessions back to Apple Health.',
    icon: Smartphone,
  },
  {
    title: 'Peloton Bike+ · Android',
    subtitle: 'Arm’s-length studio screen',
    detail:
      'Dedicated media-stream audio cues for hardware volume controls, live cross-device session sync, and instant multi-profile switching.',
    icon: Tv,
  },
];
