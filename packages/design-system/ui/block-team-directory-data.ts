import * as BlockColors from '@repo/design-system/ui/block-colors';

export type Presence = 'available' | 'away' | 'offline';
type Group = 'Practitioners' | 'Front desk' | 'Operations';

export type DirectoryPerson = {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly bio: string;
  readonly presence: Presence;
  readonly status: string;
  readonly team: Group;
  readonly working: string;
  readonly where: string;
};

const person = (
  id: string,
  name: string,
  role: string,
  team: Group,
  presence: Presence,
  status: string,
  where: string,
  working: string,
  bio: string,
): DirectoryPerson => ({ id, name, role, team, presence, status, where, working, bio });

export const PEOPLE: ReadonlyArray<DirectoryPerson> = [
  person(
    'ao',
    'Amara Okafor',
    'Clinic lead',
    'Practitioners',
    'available',
    'Available, active now',
    'Room 1, ground floor',
    'Rewriting the post-surgery knee protocol',
    'Physiotherapist for twelve years. Runs the knee and hip rehab programme and the Monday case review.',
  ),
  person(
    'tl',
    'Tomas Lindqvist',
    'Physiotherapist',
    'Practitioners',
    'available',
    'Available, active now',
    'Room 2, ground floor',
    'Saturday sports clinic rota',
    'Works with runners and cyclists. Leads the Saturday sports clinic.',
  ),
  person(
    'pr',
    'Priya Raman',
    'Osteopath',
    'Practitioners',
    'away',
    'Away, active 20 minutes ago',
    'Room 4, first floor',
    'Lower back pain group sessions',
    'Treats back and neck pain, with a soft spot for desk workers who swear they sit up straight.',
  ),
  person(
    'jw',
    'Jonah Whitfield',
    'Front desk lead',
    'Front desk',
    'available',
    'Available, active now',
    'Reception',
    'Moving reminders from calls to texts',
    'Knows every regular by name and every room by its quirks. Trains new front desk staff.',
  ),
  person(
    'mt',
    'Mei Tanaka',
    'Sports therapist',
    'Practitioners',
    'offline',
    'Offline, active yesterday',
    'Room 3, ground floor',
    'Shoulder screening for the swim club',
    'Former county swimmer. Treats shoulders, mostly overhead athletes.',
  ),
  person(
    'rd',
    'Rafael Duarte',
    'Practice manager',
    'Operations',
    'available',
    'Available, active now',
    'Office, first floor',
    'Room usage review for spring',
    'Keeps the rota, the budget and the boiler working, in that order.',
  ),
  person(
    'sb',
    'Sofia Brandt',
    'Receptionist',
    'Front desk',
    'away',
    'Away, active 1 hour ago',
    'Reception',
    'New patient intake forms',
    'Handles new patient intake and the phone line before nine.',
  ),
  person(
    'ka',
    'Kwame Asante',
    'Physiotherapist',
    'Practitioners',
    'available',
    'Available, active now',
    'Room 5, first floor',
    'Thursday balance class',
    'Neuro rehab after stroke and long falls. Runs the balance class on Thursdays.',
  ),
  person(
    'ed',
    'Elif Demir',
    'Billing lead',
    'Operations',
    'offline',
    'Offline, active 2 days ago',
    'Office, first floor',
    'Closing October invoices',
    'Chases insurers so the practitioners do not have to.',
  ),
  person(
    'hm',
    'Hannah Moore',
    'Podiatrist',
    'Practitioners',
    'available',
    'Available, active now',
    'Room 6, first floor',
    'Gait lab booking slots',
    'Feet, gait and orthotics. Brings a treadmill to every argument.',
  ),
  person(
    'lb',
    'Luca Bianchi',
    'Physiotherapist',
    'Practitioners',
    'offline',
    'Offline, active Oct 29',
    'Room 2, ground floor',
    'Evening clinic hours',
    'Joined in September from a hospital ward. Covers late evenings.',
  ),
  person(
    'nh',
    'Noor Haddad',
    'Receptionist',
    'Front desk',
    'available',
    'Available, active now',
    'Reception',
    'Waiting list clean-up',
    'Runs the waiting list and fills cancelled slots within the hour.',
  ),
];

export const GROUPS = ['Everyone', 'Practitioners', 'Front desk', 'Operations'] as const;

const AVATAR_HUES = [
  BlockColors.hueColors.sky.fill,
  BlockColors.hueColors.green.fill,
  BlockColors.hueColors.orange.fill,
  BlockColors.hueColors.violet.fill,
  BlockColors.hueColors.pink.fill,
] as const;

export const hueAt = (index: number): string =>
  AVATAR_HUES[((index % AVATAR_HUES.length) + AVATAR_HUES.length) % AVATAR_HUES.length] ??
  BlockColors.hueColors.sky.fill;

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/u)
    .filter((w) => w !== '')
    .slice(0, 2)
    .map((w) => (w[0] ?? '').toUpperCase())
    .join('');

export const emailOf = (p: DirectoryPerson): string =>
  `${p.name.toLowerCase().replaceAll(/\s+/gu, '.')}@harbourstreet.clinic`;

export const matchingPeople = (query: string): ReadonlyArray<DirectoryPerson> => {
  const q = query.trim().toLowerCase();
  return q === ''
    ? PEOPLE
    : PEOPLE.filter((p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q));
};

export const inGroup = (
  people: ReadonlyArray<DirectoryPerson>,
  group: string,
): ReadonlyArray<DirectoryPerson> =>
  group === 'Everyone' ? people : people.filter((p) => p.team === group);

/** Keep the selection on someone who is visible; with nobody visible, keep the last one. */
export const settleSelected = (query: string, group: string, selected: string): string => {
  const visible = inGroup(matchingPeople(query), group);
  return visible.some((p) => p.id === selected) ? selected : (visible[0]?.id ?? selected);
};
