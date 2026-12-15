import * as BlockColors from '@repo/design-system/ui/block-colors';

export const SEATS = 10;
export const REMOVE_DELAY_MS = 5000;

export const ASSIGNABLE_ROLES = ['Admin', 'Practitioner', 'Front desk', 'Read only'] as const;

export type TeamMember = {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly seen: string;
};

export const TEAM: ReadonlyArray<TeamMember> = [
  { id: 'ao', name: 'Amara Okafor', role: 'Owner', seen: 'Active now' },
  { id: 'tl', name: 'Tomas Lindqvist', role: 'Practitioner', seen: 'Active now' },
  { id: 'pr', name: 'Priya Raman', role: 'Practitioner', seen: 'Active 20 minutes ago' },
  { id: 'jw', name: 'Jonah Whitfield', role: 'Front desk', seen: 'Active now' },
  { id: 'mt', name: 'Mei Tanaka', role: 'Practitioner', seen: 'Active yesterday' },
  { id: 'rd', name: 'Rafael Duarte', role: 'Admin', seen: 'Active now' },
  { id: 'sb', name: 'Sofia Brandt', role: 'Front desk', seen: 'Active 1 hour ago' },
];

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

export const emailFor = (name: string): string =>
  `${name.toLowerCase().replaceAll(/\s+/gu, '.')}@harbourstreet.clinic`;

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/u)
    .filter((w) => w !== '')
    .slice(0, 2)
    .map((w) => (w[0] ?? '').toUpperCase())
    .join('');

export const emailOk = (value: string): boolean => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/u.test(value);

export const splitEmails = (value: string): ReadonlyArray<string> =>
  value
    .split(/[\s,;]+/u)
    .map((s) => s.trim())
    .filter((s) => s !== '');
