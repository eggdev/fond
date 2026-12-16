type MailItem = {
  readonly id: string;
  readonly from: string;
  readonly time: string;
  readonly subject: string;
  readonly body: string;
  readonly folders: ReadonlyArray<string>;
};

const MAIL: ReadonlyArray<MailItem> = [
  {
    id: 'm1',
    from: 'Amara Okafor',
    time: '09:42',
    subject: "Can I move Thursday's visit?",
    body: 'Something came up at work. Is there anything on Friday morning with Dr Brandt?',
    folders: ['inbox', 'waiting', 'front-desk'],
  },
  {
    id: 'm2',
    from: 'Harbour Street front desk',
    time: '09:15',
    subject: 'Room 5 is out until noon',
    body: 'The cleaners found a leak under the sink. Please move the 10:30 to room 3.',
    folders: ['inbox', 'flagged', 'front-desk'],
  },
  {
    id: 'm3',
    from: 'Kwame Mensah',
    time: 'Yesterday',
    subject: 'Thank you',
    body: 'The knee is much better already. See you at the review in two weeks.',
    folders: ['inbox', 'front-desk'],
  },
  {
    id: 'm4',
    from: 'Ines Moreau',
    time: 'Yesterday',
    subject: 'Refund approved',
    body: 'I approved the $240 deposit refund for the moved surgery booking.',
    folders: ['inbox', 'sent', 'front-desk'],
  },
  {
    id: 'm5',
    from: 'Ola Nwosu',
    time: 'Mon',
    subject: 'New reminder wording',
    body: 'Draft attached. Shorter, and it puts the rebook link first.',
    folders: ['inbox', 'waiting', 'sent', 'front-desk'],
  },
];

export const UNREAD0 = ['m2', 'm3', 'm4'];
export const inFolder = (folder: string) => MAIL.filter((m) => m.folders.includes(folder));

export type DocsArticle = {
  readonly id: string;
  readonly title: string;
  readonly intro: string;
  readonly sections: ReadonlyArray<{
    readonly id: string;
    readonly heading: string;
    readonly text: string;
  }>;
};

export const ARTICLES: ReadonlyArray<DocsArticle> = [
  {
    id: 'set-up',
    title: 'Set up your clinic',
    intro:
      'Add your clinic, its rooms and its opening hours. Patients can book as soon as one practitioner has free time.',
    sections: [
      {
        id: 'clinic',
        heading: 'Add the clinic',
        text: 'Give the clinic its name and address. The address shows on every booking confirmation.',
      },
      {
        id: 'rooms',
        heading: 'Add rooms',
        text: 'Name each room and say which visits it suits. Fernhill never books two visits in one room at once.',
      },
      {
        id: 'hours',
        heading: 'Set opening hours',
        text: "Opening hours limit every practitioner's calendar. A holiday closes the whole clinic for that day.",
      },
    ],
  },
  {
    id: 'invite',
    title: 'Invite practitioners',
    intro: 'Practitioners join with an email invite and see only the clinics you give them.',
    sections: [
      {
        id: 'send',
        heading: 'Send an invite',
        text: 'Enter an email address and pick a role. The invite stays open for seven days.',
      },
      {
        id: 'clinics',
        heading: 'Choose their clinics',
        text: 'A practitioner can work at several clinics. Their calendar shows every clinic they belong to.',
      },
    ],
  },
  {
    id: 'booking-page',
    title: 'Your booking page',
    intro: 'Each clinic has a booking page patients can open without an account.',
    sections: [
      {
        id: 'link',
        heading: 'Share the link',
        text: 'Copy the link from Settings and add it to your website, your email signature and your voicemail message.',
      },
      {
        id: 'visits',
        heading: 'Pick the visits it offers',
        text: 'Turn visit types on or off. A visit type that is off cannot be booked online.',
      },
    ],
  },
  {
    id: 'reminders',
    title: 'Reminder texts',
    intro:
      'Fernhill texts each patient twice before a visit. Both texts carry a link to move or cancel.',
    sections: [
      {
        id: 'when',
        heading: 'When texts go out',
        text: 'The first text goes 48 hours before the visit and the second 2 hours before.',
      },
      {
        id: 'wording',
        heading: 'Change the wording',
        text: 'Edit the text in Settings. Keep the link near the start, where patients see it in the preview.',
      },
    ],
  },
  {
    id: 'deposits',
    title: 'No-shows and deposits',
    intro: 'A deposit can protect a slot that is hard to fill again.',
    sections: [
      {
        id: 'rule',
        heading: 'When a deposit applies',
        text: 'We ask a deposit only after a second missed visit in the same quarter.',
      },
      {
        id: 'refund',
        heading: 'Refund a deposit',
        text: 'Open the visit and choose Refund deposit. The money is back on the card in three to five days.',
      },
    ],
  },
  {
    id: 'billing',
    title: 'Billing',
    intro: 'This page explains billing in Fernhill, step by step.',
    sections: [
      {
        id: 'start',
        heading: 'Before you start',
        text: 'You need the clinic admin role to change these settings.',
      },
      {
        id: 'steps',
        heading: 'Step by step',
        text: 'Open Settings, choose the clinic and follow the steps on the page. Changes save as you go.',
      },
    ],
  },
];
