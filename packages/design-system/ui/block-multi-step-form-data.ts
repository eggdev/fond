export const FORM_STEPS = [
  {
    id: 'clinic',
    label: 'Your clinic',
    title: 'Your clinic',
    subtitle: 'Patients see this name on the booking page and in reminders.',
  },
  {
    id: 'hours',
    label: 'Opening hours',
    title: 'Opening hours',
    subtitle: 'Bookings can only land inside these hours. Each person can narrow them later.',
  },
  {
    id: 'team',
    label: 'Rooms and team',
    title: 'Rooms and team',
    subtitle: 'Rough numbers are fine. You can add names and rooms after setup.',
  },
  {
    id: 'review',
    label: 'Check and create',
    title: 'Check and create',
    subtitle: 'Read it over once. Every answer can be changed from Settings.',
  },
] as const;

export const FORM_KINDS = [
  { value: 'physio', label: 'Physiotherapy' },
  { value: 'dental', label: 'Dental' },
  { value: 'general', label: 'General practice' },
  { value: 'other', label: 'Something else' },
] as const;

export const FORM_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** Half-hour times from 06:00 to 22:00. */
export const FORM_TIMES = globalThis.Array.from({ length: 33 }, (_, i) => {
  const minutes = 6 * 60 + i * 30;
  const text = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;
  return { value: text, label: text };
});

export const FORM_VISITS = [15, 20, 30, 45, 60].map((m) => ({
  value: String(m),
  label: `${m} minutes`,
}));

export const FORM_CREATE_MS = 900;

export const FORM_ROOMS = { min: 1, max: 40 } as const;
export const FORM_PEOPLE = { min: 1, max: 80 } as const;

export const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));

export const plural = (n: number, one: string, many: string): string =>
  `${n} ${n === 1 ? one : many}`;
