import type { IconShape } from '@repo/design-system/ui/options';
import { CircleMinus, Mail, MessageSquare, MessageSquareText } from 'lucide';

export const SPENT = 84;
export const FORECAST = 229;
export const CLINIC = 'Harbour Street clinic';
export const MIN_PCT = 5;
export const MAX_PCT = 100;
export const TICKS = [25, 50, 75, 100] as const;

export const SPEND_BLUE = 'oklch(0.707 0.165 254.6)';
export const ALERT_VIOLET = 'oklch(0.811 0.111 293.571)';

export type ChannelRow = {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly icon: ReadonlyArray<IconShape>;
  /** How the channel reads in "To ...", or undefined for a setting that is not a channel. */
  readonly short?: string;
};

export const ROWS: ReadonlyArray<ChannelRow> = [
  {
    id: 'email',
    title: 'Email',
    detail: 'billing@harbourstreet.clinic',
    icon: Mail,
    short: 'email',
  },
  {
    id: 'chat',
    title: 'Team chat',
    detail: '#front-desk',
    icon: MessageSquare,
    short: 'team chat',
  },
  {
    id: 'text',
    title: 'Text message',
    detail: '+44 7700 900 412',
    icon: MessageSquareText,
    short: 'text',
  },
  {
    id: 'stop',
    title: 'Hard stop',
    detail: 'Pause reminder texts once the budget is spent.',
    icon: CircleMinus,
  },
];

export const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
