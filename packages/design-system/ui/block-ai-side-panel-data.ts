import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';

export const PAGE_TITLE = 'Late cancellation policy';
export const PAGE_SOURCE = 'Fernhill front desk handbook, section 4';

export const PARAGRAPHS: ReadonlyArray<string> = [
  'Every Fernhill clinic keeps a short list of patients waiting for an earlier visit. When a booking is cancelled late, that slot usually goes unused, and someone on the list waits longer than they need to.',
  'We ask patients to cancel or move a visit at least 24 hours before it starts. They can do this from the link in their reminder, through the booking page, or by calling the front desk during opening hours.',
  'If a visit is cancelled with less than 24 hours of notice, or the patient does not arrive, the clinic may at its own discretion and subject to the circumstances apply a fee which is equal to half of the price of the visit that was booked.',
  'The fee never applies when a patient is unwell, when the clinic moved the visit, or when travel was stopped by weather or a strike. Front desk staff can waive it for any other good reason and note why in the booking.',
  'Patients receive a reminder message by text and by email two days before the visit, and then they also receive a second reminder message on the morning of the visit, and both of these messages include a link that they can use to cancel or to move the visit.',
];

/** A tighter version of each paragraph, for "make it clearer" and "shorten it". */
export const REWRITES: ReadonlyArray<string> = [
  'Every Fernhill clinic keeps a short list of patients waiting for an earlier visit. A late cancellation usually leaves the slot unused, so someone on the list waits longer than they need to.',
  'Please cancel or move a visit at least 24 hours before it starts. Use the link in your reminder, the booking page, or call the front desk during opening hours.',
  'If a visit is cancelled with less than 24 hours of notice, or the patient does not arrive, the clinic charges a fee of half the price of the visit that was booked.',
  'The fee never applies when a patient is unwell, when the clinic moved the visit, or when weather or a strike stopped travel. Front desk staff can waive it for any other good reason and note why in the booking.',
  'Patients get a reminder by text and email two days before the visit, and again on the morning of the visit. Both include a link to cancel or move it.',
];

const INTROS: ReadonlyArray<string> = [
  'Here is a tighter version of the opening paragraph. It keeps both points and drops the filler:',
  'Here is a shorter version of the paragraph about cancelling. It keeps the 24 hours and the three ways to cancel:',
  'Here is a clearer fee rule. It drops the discretion wording and says plainly what the fee is:',
  'Here is a tighter version of the exceptions. It keeps all three and the waiver:',
  'The reminders paragraph repeats reminder message and they also receive. This version says the same in two short sentences:',
];

const GISTS: ReadonlyArray<string> = [
  'This explains why late cancellations hurt: the freed slot usually goes unused while someone on the waiting list keeps waiting.',
  'Patients must cancel or move a visit at least 24 hours ahead, and can do it from the reminder link, the booking page or by phone.',
  "This is the fee rule: a late cancellation or a no-show may cost half the visit price, at the clinic's discretion.",
  'These are the exceptions: no fee when the patient is unwell, the clinic moved the visit, or travel was stopped. Staff can waive it for other good reasons.',
  'This describes the two reminders, two days before and on the morning of the visit, each with a link to cancel or move the visit.',
];

const SUMMARY =
  'This page sets the late cancellation rule for Fernhill clinics. Patients should cancel or move a visit at least 24 hours ahead, using the reminder link, the booking page or the front desk. A fee of half the visit price may apply to late cancellations and no-shows, but never when the patient is unwell, the clinic moved the visit, or travel was stopped. Reminders go out by text and email two days before and on the morning of the visit.';

const FALLBACK =
  'I can only read this page. Try asking me to summarise it, to make the fee rule clearer, or to shorten the reminders paragraph.';

export const SUGGESTIONS = [
  'Make the fee rule clearer',
  'Summarise this page',
  'Shorten the reminders paragraph',
] as const;

const EDIT_INTENT = /clear|short|simplif|rewrite|tighten|better|edit|improve|plain/iu;

/** Words of a reply that stream after the "Reading the page" pause. */
export const LEAD = 5;

/** Runs of white space become one space. */
const squash = (s: string) => s.replaceAll(/\s+/gu, ' ').trim();

/** The paragraph a selected passage sits in, or -1. */
function paragraphOf(paras: ReadonlyArray<string>, passage: string): number {
  const needle = squash(passage);
  if (needle === '') {
    return -1;
  }
  const exact = paras.findIndex((p) => p.includes(needle));
  return exact === -1 ? paras.findIndex((p) => p.includes(needle.slice(0, 24))) : exact;
}

/** The paragraph a question is about when nothing is selected. */
const paragraphFor = (question: string): number => {
  if (/fee|charge|discretion/iu.test(question)) {
    return 2;
  }
  if (/remind/iu.test(question)) {
    return 4;
  }
  if (/unwell|waive|exception/iu.test(question)) {
    return 3;
  }
  if (/cancel|move|24/iu.test(question)) {
    return 1;
  }
  return /waiting|list|intro|opening|first/iu.test(question) ? 0 : -1;
};

export type Plan = {
  readonly reply: string;
  /** The paragraph the reply proposes an edit for, or -1. */
  readonly edit: number;
};

export function plan(question: string, passage: string, paras: ReadonlyArray<string>): Plan {
  const wantsEdit = EDIT_INTENT.test(question);
  const selected = passage === '' ? -1 : paragraphOf(paras, passage);
  const target = selected >= 0 ? selected : paragraphFor(question);
  if (wantsEdit && target >= 0) {
    return { reply: INTROS[target] ?? FALLBACK, edit: target };
  }
  if (/summar/iu.test(question) && passage === '') {
    return { reply: SUMMARY, edit: -1 };
  }
  if (selected >= 0) {
    return { reply: `About the passage you selected: ${GISTS[selected] ?? ''}`, edit: -1 };
  }
  return /summar/iu.test(question) ? { reply: SUMMARY, edit: -1 } : { reply: FALLBACK, edit: -1 };
}

/** The words of a reply. */
export const replyWords = (reply: string) => BlockReplyData.words(reply);

/** The data colors of a word diff: removed words in red, added words in green. */
export const DIFF = {
  delWash: 'oklch(63.7% 0.237 25.331 / 0.2)',
  delInk: 'oklch(80.8% 0.114 19.571)',
  delLine: 'oklch(80.8% 0.114 19.571 / 0.7)',
  addWash: BlockColors.withAlpha(BlockColors.hueColors.emerald.fill, 0.2),
  addInk: BlockColors.hueColors.emerald.ink,
  /** The page paragraph that was just changed: `bg-success/10`. */
  lit: 'oklch(0.45 0.1 150 / 0.1)',
  /** The tick after an applied edit. */
  applied: BlockColors.hueColors.green.ink,
} as const;
