export type ApprovalQuestion = {
  readonly q: string;
  readonly type: 'radio' | 'check';
  readonly options: ReadonlyArray<string>;
};

/** The questions an approval card asks when it is given none. */
export const defaultApprovalQuestions: ReadonlyArray<ApprovalQuestion> = [
  {
    q: 'How many flavors should we launch?',
    type: 'radio',
    options: ['Three (core line)', 'Five (full case)', 'Just one hero'],
  },
  {
    q: 'Which mix-ins should we stock?',
    type: 'check',
    options: ['Chocolate chips', 'Waffle bits', 'Sprinkles'],
  },
  {
    q: 'Which market do we enter first?',
    type: 'radio',
    options: ['Food trucks', 'Grocery freezers', 'Scoop shops'],
  },
];

/** The options of `ApprovalCard`. Web and native take the same shape. */
export type ApprovalCardOptions<M> = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly questions?: ReadonlyArray<ApprovalQuestion> | undefined;
  /** The answers, by question number, once the last question is sent. */
  readonly onSubmit?:
    | ((answers: globalThis.Record<number, ReadonlyArray<string>>) => M | undefined)
    | undefined;
  readonly className?: string | undefined;
};
