import type { Hue } from '@repo/design-system/ui/block-colors';

export type Check = {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly owner: string;
  readonly initials: string;
  readonly hue: Hue;
};

export const CHECKS: ReadonlyArray<Check> = [
  {
    id: 'migration',
    title: 'Room booking migration passes on staging',
    detail: 'All 41 clinics copied, no double-booked rooms found, owned by Kofi Mensah',
    owner: 'Kofi Mensah',
    initials: 'KM',
    hue: 'violet',
  },
  {
    id: 'reminders',
    title: 'Reminder texts read by two front desk leads',
    detail: 'Harbour Street and Mill Lane sign off on the new wording, owned by Noor Haddad',
    owner: 'Noor Haddad',
    initials: 'NH',
    hue: 'orange',
  },
  {
    id: 'rollback',
    title: 'Rollback plan rehearsed',
    detail: 'Restore takes under 10 minutes from the last snapshot, owned by Tomas Reyes',
    owner: 'Tomas Reyes',
    initials: 'TR',
    hue: 'green',
  },
  {
    id: 'notes',
    title: 'Release notes ready for clinic managers',
    detail: 'One page, with the two changes front desks will notice, owned by Lena Brandt',
    owner: 'Lena Brandt',
    initials: 'LB',
    hue: 'pink',
  },
];

/** Header stack order, as the showcase draws it. */
export const TEAM: ReadonlyArray<{
  readonly initials: string;
  readonly name: string;
  readonly hue: Hue;
}> = [
  { initials: 'TR', name: 'Tomas Reyes', hue: 'green' },
  { initials: 'NH', name: 'Noor Haddad', hue: 'orange' },
  { initials: 'KM', name: 'Kofi Mensah', hue: 'violet' },
  { initials: 'LB', name: 'Lena Brandt', hue: 'pink' },
];

export const WAVES = [
  'Pilot clinics',
  'Harbour Street group',
  'Northgate group',
  'Every other clinic',
] as const;

/** One wave lands this often while a rollout runs. */
export const WAVE_MS = 1000;
