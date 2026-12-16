import * as BlockColors from '@repo/design-system/ui/block-colors';
import { Bell, CreditCard, ShieldCheck, User } from 'lucide';

export type SettingsValues = Readonly<globalThis.Record<string, string>>;

export const INITIAL_SETTINGS: SettingsValues = {
  name: 'Amara Osei',
  role: 'Practice manager',
  email: 'amara@harbourstreet.clinic',
  tz: 'london',
  photo: '0',
  bookings: '1',
  cancellations: '1',
  agenda: '0',
  news: '0',
  alerts: '1',
  lock: '0',
  billName: 'Harbour Street Physio Ltd',
  billEmail: 'accounts@harbourstreet.clinic',
};

export const ZONES = [
  { value: 'london', label: 'London (GMT)' },
  { value: 'dublin', label: 'Dublin (GMT)' },
  { value: 'lisbon', label: 'Lisbon (WET)' },
  { value: 'amsterdam', label: 'Amsterdam (CET)' },
  { value: 'toronto', label: 'Toronto (EST)' },
] as const;

export const SETTINGS_SECTIONS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'billing', label: 'Billing', icon: CreditCard },
] as const;

export const NOTIFICATION_ROWS = [
  { key: 'bookings', title: 'New bookings', hint: 'An email each time a patient books with you.' },
  {
    key: 'cancellations',
    title: 'Cancellations',
    hint: 'An email when a visit is cancelled or moved.',
  },
  { key: 'agenda', title: 'Daily agenda', hint: "Tomorrow's visits, sent at 6 pm." },
  {
    key: 'news',
    title: 'Product news',
    hint: 'A short note when Fernhill adds something new.',
  },
] as const;

export const SECURITY_ROWS = [
  {
    key: 'alerts',
    title: 'Sign-in alerts',
    hint: 'An email when your account signs in from a new device.',
  },
  {
    key: 'lock',
    title: 'Lock after 10 minutes',
    hint: 'Ask for your password again after 10 idle minutes.',
  },
] as const;

export const PHOTO_HUES = [
  BlockColors.hueColors.sky.fill,
  BlockColors.hueColors.green.fill,
  BlockColors.hueColors.orange.fill,
  BlockColors.hueColors.violet.fill,
  BlockColors.hueColors.pink.fill,
] as const;

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/u)
    .filter((w) => w !== '')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export const changedKeys = (saved: SettingsValues, draft: SettingsValues): ReadonlyArray<string> =>
  Object.keys(INITIAL_SETTINGS).filter((k) => saved[k] !== draft[k]);
