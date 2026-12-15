import type { Hue } from '@repo/design-system/ui/block-colors';
import { CircleDot, Equal, LayoutGrid, Leaf, Sparkle, Waves } from 'lucide';

type IntegrationIcon = typeof CircleDot;

export type IntegrationTool = {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly note: string;
  readonly hue: Hue;
  readonly icon: IntegrationIcon;
  readonly solid?: boolean;
  readonly setting: string;
};

export const INTEGRATION_CATEGORIES = [
  'Calendars',
  'Payments',
  'Messages',
  'Records',
  'Accounts',
] as const;

export const INTEGRATION_TOOLS: ReadonlyArray<IntegrationTool> = [
  {
    id: 'tidewell',
    name: 'Tidewell Calendar',
    category: 'Calendars',
    note: "Two-way sync of each practitioner's bookings and time off.",
    hue: 'sky',
    icon: CircleDot,
    setting: 'Sync changes both ways',
  },
  {
    id: 'daybreak',
    name: 'Daybreak',
    category: 'Calendars',
    note: "Shows open slots on your team's shared planner.",
    hue: 'green',
    icon: LayoutGrid,
    solid: true,
    setting: 'Show open slots on the planner',
  },
  {
    id: 'pennycrest',
    name: 'Pennycrest Pay',
    category: 'Payments',
    note: 'Takes deposits when a patient books online.',
    hue: 'orange',
    icon: Equal,
    solid: true,
    setting: 'Ask for a deposit on every booking',
  },
  {
    id: 'tallyhouse',
    name: 'Tallyhouse',
    category: 'Accounts',
    note: 'Sends each paid visit to your books as an invoice.',
    hue: 'violet',
    icon: Leaf,
    solid: true,
    setting: 'Create an invoice for each paid visit',
  },
  {
    id: 'chirrup',
    name: 'Chirrup Text',
    category: 'Messages',
    note: 'Sends booking reminders and replies by text.',
    hue: 'pink',
    icon: Waves,
    setting: 'Send reminders the day before',
  },
  {
    id: 'postwick',
    name: 'Postwick Mail',
    category: 'Messages',
    note: 'Sends confirmation and follow-up emails from your domain.',
    hue: 'sky',
    icon: Sparkle,
    solid: true,
    setting: 'Send follow-up emails after a visit',
  },
  {
    id: 'chartleaf',
    name: 'Chartleaf Records',
    category: 'Records',
    note: "Opens the patient's notes from a booking.",
    hue: 'green',
    icon: Leaf,
    solid: true,
    setting: 'Open notes from a booking',
  },
  {
    id: 'loomline',
    name: 'Loomline Forms',
    category: 'Records',
    note: 'Collects intake forms before the first visit.',
    hue: 'orange',
    icon: LayoutGrid,
    solid: true,
    setting: 'Send the intake form on booking',
  },
  {
    id: 'coinrow',
    name: 'Coinrow',
    category: 'Payments',
    note: 'Splits a visit fee between insurer and patient.',
    hue: 'pink',
    icon: CircleDot,
    setting: 'Split fees automatically',
  },
];
