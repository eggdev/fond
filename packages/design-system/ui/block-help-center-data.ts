import type { Hue } from '@repo/design-system/ui/block-colors';
import { Calendar, CreditCard, DoorOpen, ShieldCheck, Users, Zap } from 'lucide';

type ArticleSection = {
  readonly id: string;
  readonly title: string;
  readonly body: ReadonlyArray<string>;
};

export type HelpArticle = {
  readonly id: string;
  readonly title: string;
  readonly blurb: string;
  readonly topic: string;
  readonly minutes: number;
  readonly sections: ReadonlyArray<ArticleSection>;
};

export type HelpTopic = {
  readonly id: string;
  readonly title: string;
  readonly blurb: string;
};

export const HELP_TOPICS: ReadonlyArray<HelpTopic> = [
  {
    id: 'start',
    title: 'Getting started',
    blurb: 'Set up your clinic, rooms and first practitioners.',
  },
  {
    id: 'bookings',
    title: 'Bookings and calendar',
    blurb: 'Opening hours, booking rules and the waitlist.',
  },
  {
    id: 'patients',
    title: 'Patients and reminders',
    blurb: 'Patient records, reminder texts and the patient app.',
  },
  {
    id: 'billing',
    title: 'Billing and plans',
    blurb: 'Invoices, payment cards and changing your plan.',
  },
  { id: 'rooms', title: 'Rooms and staff', blurb: 'Rooms, equipment and who can do what.' },
  {
    id: 'privacy',
    title: 'Privacy and security',
    blurb: 'Two-step sign-in, data exports and the audit log.',
  },
];

export const TOPIC_LOOK: Readonly<
  globalThis.Record<string, { readonly icon: typeof Zap; readonly hue: Hue }>
> = {
  start: { icon: Zap, hue: 'sky' },
  bookings: { icon: Calendar, hue: 'violet' },
  patients: { icon: Users, hue: 'pink' },
  billing: { icon: CreditCard, hue: 'emerald' },
  rooms: { icon: DoorOpen, hue: 'orange' },
  privacy: { icon: ShieldCheck, hue: 'amber' },
};

export const TRY_QUERIES = ['reminders', 'waitlist', 'two-step'] as const;

const section = (title: string, ...body: ReadonlyArray<string>): ArticleSection => ({
  id: title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .replaceAll(/^-|-$/gu, ''),
  title,
  body,
});

export const HELP_ARTICLES: ReadonlyArray<HelpArticle> = [
  {
    id: 'first-clinic',
    title: 'Set up your first clinic',
    blurb: 'Add the address, opening hours, rooms and the people who see patients.',
    topic: 'start',
    minutes: 4,
    sections: [
      section(
        'Add the address',
        'Open Settings, then Clinics, and choose Add clinic. The address you enter is the one patients see in reminders and on the booking page.',
      ),
      section(
        'Set opening hours',
        'Pick the days and hours the clinic is open. Bookings can only be made inside these hours, and you can add a closure for a holiday later.',
      ),
      section(
        'Add rooms',
        'Add each treatment room by name. A room can hold one visit at a time, so a practitioner needs a free room to be booked.',
      ),
      section(
        'Invite practitioners',
        'Enter an email address for each person who sees patients. They get a link to set a password and choose the visit types they offer.',
      ),
    ],
  },
  {
    id: 'invite-team',
    title: 'Invite your front desk team',
    blurb: 'Give reception staff access to the calendar without the billing pages.',
    topic: 'start',
    minutes: 2,
    sections: [
      section(
        'Choose a role',
        'Front desk staff can book, move and cancel visits and read patient notes. They cannot see invoices or change the plan.',
      ),
      section(
        'Send the invitation',
        'Enter their email address and choose Front desk. The link works for seven days, and you can send it again from the same page.',
      ),
    ],
  },
  {
    id: 'waitlist',
    title: 'Fill gaps with the waitlist',
    blurb: 'Offer a freed slot to the next patient in line, without a phone call.',
    topic: 'bookings',
    minutes: 3,
    sections: [
      section(
        'Turn the waitlist on',
        'Open Settings, then Bookings, and switch on Waitlist. Patients now see a Join the waitlist button when a day is full.',
      ),
      section(
        'How offers work',
        'When a visit is cancelled, the first patient in line gets a text with the freed time. They have 15 minutes to accept before the offer moves on.',
      ),
      section(
        'Keep the list fair',
        'A patient can wait for one day at a time. Staff can add or remove people from the list at any point from the calendar.',
      ),
    ],
  },
  {
    id: 'booking-rules',
    title: 'Set booking rules',
    blurb: 'Choose how far ahead patients can book and how late they can cancel.',
    topic: 'bookings',
    minutes: 3,
    sections: [
      section(
        'Booking window',
        'Set the earliest and latest a patient can book, such as no sooner than two hours ahead and no later than three months.',
      ),
      section(
        'Cancellation notice',
        'Choose how many hours before a visit a patient may cancel on their own. After that they are asked to call the clinic.',
      ),
      section(
        'Buffer between visits',
        'Add a few minutes between visits for notes and cleaning. The calendar keeps the gap free automatically.',
      ),
    ],
  },
  {
    id: 'reminders',
    title: 'Change when reminders are sent',
    blurb: 'Pick the timing, the wording and a second reminder for visits that matter most.',
    topic: 'patients',
    minutes: 4,
    sections: [
      section(
        'Pick the timing',
        'The first reminder goes 48 hours before the visit unless you change it. Clinics with many morning visits often move it to 24 hours.',
        "Reminders never go out between 21:00 and 08:00 in the patient's own time zone.",
      ),
      section(
        'Change the wording',
        'Edit the text in Settings, then Reminders. The fields in brackets, such as the practitioner and the address, fill themselves in.',
        'Keep it under 160 characters, so it arrives as one text on every phone.',
      ),
      section(
        'Add a second reminder',
        'A second reminder on the day halves no-shows for long visits. Turn it on per visit type, so short check-ups stay at one text.',
      ),
      section(
        'Read patient replies',
        'A patient can reply C to cancel or M to move. Other replies land in the clinic inbox, where front desk staff answer them.',
      ),
    ],
  },
  {
    id: 'book-online',
    title: 'Let patients book online',
    blurb: 'Share a booking page and choose what patients can pick.',
    topic: 'patients',
    minutes: 2,
    sections: [
      section(
        'Share the page',
        'Each clinic has its own booking page. Copy the link from Settings, then Booking page, and add it to your website or message signature.',
      ),
      section(
        'Choose what patients can pick',
        'Decide which visit types and practitioners appear. Hidden ones can still be booked by staff from the calendar.',
      ),
    ],
  },
  {
    id: 'change-plan',
    title: 'Change your plan or payment card',
    blurb: 'Move between plans and update the card on file.',
    topic: 'billing',
    minutes: 2,
    sections: [
      section(
        'Switch plans',
        'Open Billing and choose Change plan. A move to a larger plan starts straight away, and you pay only the difference for the rest of the month.',
      ),
      section(
        'Update the card',
        'Choose Update card and enter the new details. The next invoice is charged to it, and the old card is removed once the new one is saved.',
      ),
    ],
  },
  {
    id: 'rooms-equipment',
    title: 'Add rooms and equipment',
    blurb: 'Keep track of which room has which machine, and stop double bookings.',
    topic: 'rooms',
    minutes: 3,
    sections: [
      section(
        'Name each room',
        'Rooms appear as columns in the day view. Use names staff already say out loud, such as Room 3 or Physio room.',
      ),
      section(
        'Attach equipment',
        'Mark a room as having a table, a machine or a scanner. A visit type that needs it can then only be booked in a room that has it.',
      ),
    ],
  },
  {
    id: 'two-step',
    title: 'Turn on two-step sign-in',
    blurb: 'Ask for a code from a phone as well as a password.',
    topic: 'privacy',
    minutes: 2,
    sections: [
      section(
        'Set it up',
        'Open your profile, then Security, and choose Turn on two-step sign-in. Scan the code with an authenticator app and enter the six digits it shows.',
      ),
      section(
        'Save your backup codes',
        'Keep the backup codes somewhere safe. Each one works once if you lose your phone, and you can make a new set at any time.',
      ),
    ],
  },
];

export const POPULAR_ARTICLE_IDS: ReadonlyArray<string> = [
  'first-clinic',
  'waitlist',
  'reminders',
  'change-plan',
  'two-step',
];

export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n} ${n === 1 ? one : many}`;

export const searchArticles = (
  list: ReadonlyArray<HelpArticle>,
  query: string,
): ReadonlyArray<HelpArticle> => {
  const words = query
    .toLowerCase()
    .split(/\s+/u)
    .filter((w) => w !== '');
  if (words.length === 0) {
    return [];
  }
  const hits = list.filter((a) => {
    const text = `${a.title} ${a.blurb}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const inTitle = (a: HelpArticle) => words.every((w) => a.title.toLowerCase().includes(w));
  return [...hits].toSorted(
    (a, b) => Number(inTitle(b)) - Number(inTitle(a)) || list.indexOf(a) - list.indexOf(b),
  );
};
