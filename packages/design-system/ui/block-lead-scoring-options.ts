import type { BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** An inbound lead and the scores behind its rating. */
export type Lead = {
  readonly id: string;
  readonly name: string;
  /** Such as `Practice manager, Lakeside Physio`. */
  readonly role: string;
  /** One line on why it scored as it did. */
  readonly why: string;
  /** When the lead came in, as an ISO 8601 date-time. */
  readonly receivedAt: string;
  readonly tags: ReadonlyArray<string>;
  /** One score from 0 to 100 for each of the block's `factors`, in their order. */
  readonly scores: ReadonlyArray<number>;
  /** The lead waits for a new score: its ring dims. */
  readonly scoring?: boolean | undefined;
};

/** The words of the block, in English by default. `{name}` slots are filled in. */
export const blockLeadScoringLabels = {
  leadOne: '{count} lead',
  leadMany: '{count} leads',
  strongOne: '{count} strong fit',
  strongMany: '{count} strong fits',
  summary: '{leads}, {strong}',
  rescoringSummary: 'Rescoring {leads}',
  sort: 'Sort leads',
  byScore: 'Score',
  byNewest: 'Newest',
  rescore: 'Rescore',
  rescoreName: 'Rescore the leads',
  stop: 'Stop rescoring',
  leads: 'Leads',
  score: 'Score {score} out of 100.',
  why: 'Why {name} scored {score}',
  send: 'Send to {destination}',
  sending: 'Sending to {destination}',
  sent: 'Sent to {destination}',
  sendName: 'Send {name} to {destination}',
  sentName: '{name} was sent to {destination}',
  retry: 'Try again',
  loading: 'Loading the leads',
  error: 'The leads did not load. Try again.',
};
export type BlockLeadScoringLabels = {
  readonly [K in keyof typeof blockLeadScoringLabels]: string;
};

/**
 * The options of `BlockLeadScoring`. Web and native take the same shape. The
 * caller scores the leads: it answers `onRescore` by marking leads `scoring`
 * and then giving each its new `scores`, and `onSend` by adding the lead to
 * `sentIds`.
 */
export type BlockLeadScoringOptions<M> = BlockStatusOptions<M> & {
  /** Tells two lists in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** Such as `Inbound leads`. */
  readonly title: string;
  readonly leads: ReadonlyArray<Lead>;
  /** What each score measures, such as `Clinic fit`. Each takes the next categorical color. */
  readonly factors: ReadonlyArray<string>;
  /** The overall score from which a lead counts as a strong fit. Default 80. */
  readonly strongAt?: number | undefined;
  /** Now, as an ISO 8601 date-time: a lead's age counts from it. */
  readonly now: string;
  /** Where a lead goes on Send, such as the name of the sales tool. */
  readonly destination: string;
  /** What the person sees once a lead is sent, such as `Deal created in the New leads stage`. */
  readonly sentNote?: string | undefined;
  /** The leads already sent. */
  readonly sentIds?: ReadonlyArray<string> | undefined;
  /** The leads whose send waits for the server. */
  readonly pendingSendIds?: ReadonlyArray<string> | undefined;
  /** The leads are being rescored: the button stops it. */
  readonly rescoring?: boolean | undefined;
  readonly defaultSort?: 'score' | 'newest' | undefined;
  /** The lead whose detail shows at first. */
  readonly defaultOpenId?: string | undefined;
  readonly labels?: Partial<BlockLeadScoringLabels> | undefined;
  readonly onRescore?: (() => M | undefined) | undefined;
  readonly onStopRescore?: (() => M | undefined) | undefined;
  readonly onSend?: ((id: string) => M | undefined) | undefined;
};
