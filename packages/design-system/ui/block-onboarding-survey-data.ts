type SurveyOption = {
  readonly label: string;
  readonly hint: string;
};

export type SurveyQuestion = {
  readonly title: string;
  readonly hint: string;
  readonly summary: string;
  readonly options: ReadonlyArray<SurveyOption>;
};

export const QUESTIONS: ReadonlyArray<SurveyQuestion> = [
  {
    title: 'What kind of practice do you run?',
    hint: 'We set up visit types that fit your work.',
    summary: 'What kind of practice do you run?',
    options: [
      { label: 'Physiotherapy', hint: 'Assessments, follow-ups, classes' },
      { label: 'Dental', hint: 'Check-ups, hygiene, treatment' },
      { label: 'Talking therapy', hint: 'Weekly sessions, intake calls' },
      { label: 'General practice', hint: 'Short visits, same-day slots' },
    ],
  },
  {
    title: 'How many practitioners take bookings?',
    hint: 'Each one gets a calendar of their own.',
    summary: 'How many practitioners take bookings?',
    options: [
      { label: 'Just me', hint: 'One calendar' },
      { label: '2 to 5', hint: 'A small team' },
      { label: '6 to 15', hint: 'Several rooms' },
      { label: 'More than 15', hint: 'More than one site' },
    ],
  },
  {
    title: 'How do patients book today?',
    hint: 'We bring your existing bookings across.',
    summary: 'How do patients book today?',
    options: [
      { label: 'Phone calls', hint: 'The front desk takes them' },
      { label: 'Another booking site', hint: 'We import the calendar' },
      { label: 'A paper diary', hint: 'We help you type it in' },
      { label: 'Mostly walk-ins', hint: 'Queue and same-day slots' },
    ],
  },
];

const PRACTICE_NAMES = ['physiotherapy', 'dental', 'talking therapy', 'general practice'] as const;
const CALENDARS = [1, 5, 15, 20] as const;

export const UNANSWERED = '';
export const SKIPPED = 'skip';
export const TASK_MS = 600;

/** The four setup tasks, worded from the survey answers. */
export function setupTasks(answers: ReadonlyArray<string>): ReadonlyArray<string> {
  const picked = (q: number) => {
    const raw = answers[q];
    return raw === undefined || raw === UNANSWERED || raw === SKIPPED ? -1 : Number(raw);
  };
  const practice = picked(0);
  const team = picked(1);
  const booking = picked(2);
  const calendars = team < 0 ? 1 : (CALENDARS[team] ?? 1);
  const practiceName =
    practice < 0 ? 'your practice' : (PRACTICE_NAMES[practice] ?? 'your practice');
  return [
    `Add visit types for ${practiceName}`,
    calendars === 1 ? 'Create your calendar' : `Create ${calendars} practitioner calendars`,
    booking === 1 ? 'Import bookings from your old site' : 'Turn on text reminders',
    'Prepare your booking page',
  ];
}

export function answerLabel(answers: ReadonlyArray<string>, questionIndex: number): string {
  const a = answers[questionIndex];
  if (a === undefined || a === SKIPPED || a === UNANSWERED) {
    return 'Skipped';
  }
  const q = QUESTIONS[questionIndex];
  const opt = q?.options[Number(a)];
  return opt?.label ?? 'Skipped';
}
