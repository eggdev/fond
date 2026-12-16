type SettingControl =
  | { readonly kind: 'text' }
  | { readonly kind: 'select'; readonly options: ReadonlyArray<string> }
  | { readonly kind: 'segment'; readonly options: ReadonlyArray<string> }
  | { readonly kind: 'switch' };

export type SettingItem = {
  readonly id: string;
  readonly section: string;
  readonly title: string;
  readonly hint: string;
  readonly control: SettingControl;
  readonly initial: string;
};

export const COMMAND_SECTIONS = [
  { id: 'general', label: 'General' },
  { id: 'booking', label: 'Booking' },
  { id: 'reminders', label: 'Reminders' },
  { id: 'team', label: 'Team' },
] as const;

export const COMMAND_SETTINGS: ReadonlyArray<SettingItem> = [
  {
    id: 'name',
    section: 'general',
    title: 'Workspace name',
    hint: 'Shown at the top of every booking page.',
    control: { kind: 'text' },
    initial: 'Fernhill Physio Group',
  },
  {
    id: 'clinic',
    section: 'general',
    title: 'Main clinic',
    hint: 'New practitioners start here.',
    control: { kind: 'select', options: ['Harbour Street', 'Mill Lane', 'Fernhill Park'] },
    initial: 'Harbour Street',
  },
  {
    id: 'week',
    section: 'general',
    title: 'Week starts on',
    hint: 'The first column of every calendar.',
    control: { kind: 'segment', options: ['Monday', 'Sunday'] },
    initial: 'Monday',
  },
  {
    id: 'online',
    section: 'booking',
    title: 'Online booking',
    hint: 'Patients can book from your public page.',
    control: { kind: 'switch' },
    initial: '1',
  },
  {
    id: 'window',
    section: 'booking',
    title: 'Booking window',
    hint: 'How far ahead patients can book.',
    control: {
      kind: 'select',
      options: ['2 weeks', '4 weeks', '6 weeks', '8 weeks', '12 weeks'],
    },
    initial: '6 weeks',
  },
  {
    id: 'notice',
    section: 'booking',
    title: 'Minimum notice',
    hint: 'The latest a patient can book before a visit.',
    control: { kind: 'segment', options: ['1 hour', '4 hours', '1 day'] },
    initial: '4 hours',
  },
  {
    id: 'gap',
    section: 'booking',
    title: 'Gap between visits',
    hint: 'Minutes kept free to reset the room.',
    control: { kind: 'text' },
    initial: '10',
  },
  {
    id: 'first',
    section: 'reminders',
    title: 'First reminder',
    hint: 'When patients get their first reminder.',
    control: { kind: 'segment', options: ['24 h', '48 h', '72 h'] },
    initial: '48 h',
  },
  {
    id: 'channel',
    section: 'reminders',
    title: 'Reminder channel',
    hint: 'Texts reach more patients than email.',
    control: { kind: 'select', options: ['Text message', 'Email', 'Text and email'] },
    initial: 'Text message',
  },
  {
    id: 'sender',
    section: 'reminders',
    title: 'Sender name',
    hint: 'Up to 11 letters, as phones allow.',
    control: { kind: 'text' },
    initial: 'Fernhill',
  },
  {
    id: 'noshow',
    section: 'reminders',
    title: 'No-show follow-up',
    hint: 'Send a rebooking link after a missed visit.',
    control: { kind: 'switch' },
    initial: '0',
  },
  {
    id: 'role',
    section: 'team',
    title: 'Role for new members',
    hint: 'You can change it per person later.',
    control: { kind: 'select', options: ['Practitioner', 'Front desk', 'Billing', 'Admin'] },
    initial: 'Practitioner',
  },
  {
    id: 'domain',
    section: 'team',
    title: 'Approved email domain',
    hint: 'Anyone with this domain can join.',
    control: { kind: 'text' },
    initial: 'fernhillphysio.com',
  },
  {
    id: 'rooms',
    section: 'team',
    title: 'Who can edit rooms',
    hint: 'Rooms set which visits fit where.',
    control: { kind: 'segment', options: ['Admins', 'Everyone'] },
    initial: 'Admins',
  },
];

export const commandSectionLabel = (id: string): string =>
  COMMAND_SECTIONS.find((s) => s.id === id)?.label ?? id;
