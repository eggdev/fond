import * as BlockColors from '@repo/design-system/ui/block-colors';
import type { Hue } from '@repo/design-system/ui/block-colors';

export const SEATS = 12;
export const BASE_MEMBERS = 8;
export const JOIN_MS = 4500;

const INVITE_HUES: ReadonlyArray<Hue> = ['sky', 'green', 'orange', 'violet', 'pink'];

const hueAt = (i: number): Hue =>
  INVITE_HUES[((i % INVITE_HUES.length) + INVITE_HUES.length) % INVITE_HUES.length] ?? 'sky';

export const avatarFillAt = (i: number): string => BlockColors.hueColors[hueAt(i)].fill;

export const ASSIGNABLE_ROLES = ['Admin', 'Practitioner', 'Front desk', 'Read only'] as const;

export type Colleague = {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  readonly email: string;
  /** Set when the person already has a seat. */
  readonly member: boolean;
};

const colleague = (
  id: string,
  name: string,
  detail: string,
  site: string,
  member = false,
): Colleague => ({
  id,
  name,
  detail,
  email: `${name.toLowerCase().replaceAll(/\s+/gu, '.')}@${site}.clinic`,
  member,
});

export const COLLEAGUES: ReadonlyArray<Colleague> = [
  colleague('dr', 'Dana Reyes', 'Mill Lane, physiotherapist', 'milllane'),
  colleague('ob', 'Ole Berg', 'Northgate, osteopath', 'northgate'),
  colleague('tl', 'Tomas Lindqvist', 'Already on the team', 'harbourstreet', true),
  colleague('lw', 'Li Wei', 'Orchard Road, podiatrist', 'orchardroad'),
  colleague('gm', 'Grace Mbeki', 'The Quay, front desk', 'thequay'),
  colleague('jw', 'Jonah Whitfield', 'Already on the team', 'harbourstreet', true),
  colleague('am', 'Arjun Mehta', 'Mill Lane, sports therapist', 'milllane'),
  colleague('if', 'Isla Fraser', 'Northgate, practice manager', 'northgate'),
];

export const TEAM_AVATARS: ReadonlyArray<{ readonly id: string; readonly name: string }> = [
  { id: 'ao', name: 'Amara Okafor' },
  { id: 'tl', name: 'Tomas Lindqvist' },
  { id: 'pr', name: 'Priya Raman' },
  { id: 'jw', name: 'Jonah Whitfield' },
  { id: 'mt', name: 'Mei Tanaka' },
];

export const SAMPLE_EMAILS: ReadonlyArray<string> = [
  'ruth.okeke@thequay.clinic',
  'ben.hart@northgate.clinic',
  'maya@@milllane.clinic',
  'sven.olsen@orchardroad.clinic',
];

export type SuggestionRow = {
  readonly c: Colleague;
  readonly reason: string | null;
};

/** Suggestions that match the text, each flagged when it cannot be picked. */
export const suggestionsFor = (
  text: string,
  chips: ReadonlyArray<{ readonly cid: string }>,
  invites: ReadonlyArray<{ readonly cid: string }>,
  joined: ReadonlyArray<string>,
): ReadonlyArray<SuggestionRow> => {
  const q = text.trim().toLowerCase();
  const picked = new Set(chips.map((c) => c.cid));
  return COLLEAGUES.filter((c) => !picked.has(c.id))
    .filter(
      (c) =>
        q === '' ||
        c.name.toLowerCase().includes(q) ||
        c.detail.toLowerCase().includes(q) ||
        c.email.includes(q),
    )
    .map((c) => {
      let reason: string | null = null;
      if (c.member || joined.includes(c.id)) {
        reason = 'Already on the team';
      } else if (invites.some((i) => i.cid === c.id)) {
        reason = 'Invite pending';
      }
      return { c, reason };
    });
};

/** Break typed or pasted text into addresses. Spaces only split a run that is all addresses. */
export const splitAddresses = (value: string): ReadonlyArray<string> =>
  value
    .split(/[,;\n]+/u)
    .flatMap((part) => {
      const piece = part.trim();
      const words = piece.split(/\s+/u);
      return words.length > 1 && words.every((w) => w.includes('@')) ? words : [piece];
    })
    .filter((s) => s !== '');

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/u)
    .filter((w) => w !== '')
    .slice(0, 2)
    .map((w) => (w[0] ?? '').toUpperCase())
    .join('');

export const emailOk = (value: string): boolean => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/u.test(value);

export const firstName = (email: string): string => {
  const local = email.split('@')[0] ?? email;
  const first = local.split(/[._-]/u)[0] ?? local;
  return first.charAt(0).toUpperCase() + first.slice(1);
};

export const pendingInitials = (email: string): string => {
  const parts = (email.split('@')[0] ?? '?').split(/[._-]/u).filter((p) => p !== '');
  return parts
    .slice(0, 2)
    .map((p) => (p[0] ?? '').toUpperCase())
    .join('');
};
