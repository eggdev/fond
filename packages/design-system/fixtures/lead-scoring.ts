import type { Lead } from '@repo/design-system/ui/block-lead-scoring-options';

/** Sample inbound leads, for the gallery, the tests and the journeys. Ages count from `LEADS_NOW`. */
export const LEADS_NOW = '2026-12-07T10:00:00Z';

export const LEAD_FACTORS: ReadonlyArray<string> = [
  'Clinic fit',
  'Buying intent',
  'Engagement',
  'Timing',
];

export const LEADS: ReadonlyArray<Lead> = [
  {
    id: 'hannah',
    name: 'Hannah Weber',
    role: 'Practice manager, Lakeside Physio',
    why: 'Runs four treatment rooms and asked about waitlists twice.',
    receivedAt: '2026-12-07T09:48:00Z',
    tags: ['4 rooms', 'Waitlist questions', 'Pricing page twice'],
    scores: [94, 88, 90, 92],
  },
  {
    id: 'tobias',
    name: 'Tobias Grant',
    role: 'Owner, Brightwell Dental',
    why: 'Booked a demo and invited two colleagues to it.',
    receivedAt: '2026-12-07T09:19:00Z',
    tags: ['Demo booked', '2 colleagues invited'],
    scores: [84, 90, 88, 82],
  },
  {
    id: 'samir',
    name: 'Samir Haddad',
    role: 'IT lead, Riverside Clinics',
    why: 'A group of six clinics asking about single sign-on.',
    receivedAt: '2026-12-06T10:00:00Z',
    tags: ['6 clinics', 'Single sign-on'],
    scores: [86, 74, 84, 84],
  },
  {
    id: 'aiko',
    name: 'Aiko Tanaka',
    role: 'Head of operations, Cedar Family Practice',
    why: 'Good fit, but their current contract runs until spring.',
    receivedAt: '2026-12-07T08:00:00Z',
    tags: ['Contract until spring', '3 rooms'],
    scores: [80, 70, 76, 66],
  },
  {
    id: 'leon',
    name: 'Leon Martel',
    role: 'Receptionist, Northfield Chiropractic',
    why: 'Read the pricing page three times this week.',
    receivedAt: '2026-12-07T07:00:00Z',
    tags: ['Pricing page 3 times', 'Not the buyer'],
    scores: [62, 76, 60, 58],
  },
  {
    id: 'grace',
    name: 'Grace Obi',
    role: 'Founder, Kindred Therapy',
    why: 'A solo practice with a small number of bookings.',
    receivedAt: '2026-12-07T05:00:00Z',
    tags: ['Solo practice', 'Few bookings'],
    scores: [40, 52, 50, 50],
  },
  {
    id: 'elena',
    name: 'Elena Rossi',
    role: 'Student, No clinic named',
    why: 'Signed up with a personal address and no clinic.',
    receivedAt: '2026-12-06T09:00:00Z',
    tags: ['Personal address'],
    scores: [14, 20, 28, 22],
  },
];
