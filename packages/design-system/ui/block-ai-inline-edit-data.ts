import * as BlockColors from '@repo/design-system/ui/block-colors';

export type Paras = ReadonlyArray<ReadonlyArray<string>>;

export const START: Paras = [
  [
    'Patients who cancel less than 24 hours before their visit will be charged a fee of $40.',
    'This fee is non-negotiable and applies in all circumstances whatsoever.',
    'Staff should inform the patient of the charge at the time of the cancellation.',
  ],
  [
    'If a patient fails to attend without notice, the full cost of the visit will be billed.',
    "Repeated non-attendance may result in the patient being removed from the clinic's list.",
    'Exceptions can be made by the practice manager in cases of illness or emergency.',
  ],
];

export type RewriteStyle = { readonly name: string; readonly hint: string };

export const STYLES: ReadonlyArray<RewriteStyle> = [
  { name: 'Make it friendlier', hint: 'Warmer words, same rules' },
  { name: 'Make it shorter', hint: 'Cut what a patient can skip' },
  { name: 'Make it clearer', hint: 'Plain words, one idea a sentence' },
];

/** The rewrite of each starting sentence in each style (friendlier, shorter, clearer). */
const REWRITES: ReadonlyArray<readonly [string, string, string]> = [
  [
    'If you cancel less than 24 hours before your visit, we charge a $40 fee.',
    'Cancelling under 24 hours before a visit costs $40.',
    'A patient who cancels less than 24 hours before a visit pays a $40 fee.',
  ],
  [
    'This helps us offer the slot to another patient.',
    'The fee always applies.',
    'The fee applies every time, except in the cases below.',
  ],
  [
    'Please let the patient know about the charge when they cancel.',
    'Staff mention the fee when you cancel.',
    'Staff tell the patient about the fee during the cancellation.',
  ],
  [
    'If a patient misses a visit without telling us, we bill the full visit.',
    'A missed visit with no notice is billed in full.',
    'If a patient does not come and has not told us, we bill the whole visit.',
  ],
  [
    'If this keeps happening, we may need to take the patient off our list.',
    'Repeated no-shows can mean removal from the list.',
    "A patient who often misses visits may be removed from the clinic's list.",
  ],
  [
    'The practice manager can make an exception for illness or an emergency.',
    'The practice manager can make exceptions for illness or emergency.',
    'The practice manager may waive the fee for illness or an emergency.',
  ],
];

const lower = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** A sentence's sample rewrite; sentences the person typed get a plain echo. */
export const rewriteOf = (original: string, style: number): string => {
  const known = START.flat().indexOf(original);
  const row = REWRITES[known];
  if (row !== undefined) {
    return row[style === 1 || style === 2 ? style : 0];
  }
  const body = original.replace(/[.!?]+$/u, '');
  if (style === 1) {
    return `${body}.`;
  }
  return style === 2
    ? `Please note: ${lower(body)}.`
    : `We would like you to know that ${lower(body)}.`;
};

/** Which style a typed instruction asks for. */
export const styleOfInstruction = (typed: string): number => {
  const t = typed.trim().toLowerCase();
  if (t.includes('short')) {
    return 1;
  }
  return t.includes('clear') || t.includes('plain') ? 2 : 0;
};

/** Tailwind's blue 500, which the hue table has no entry for, and the data colors of the edit marks. */
export const MARK = {
  selected: BlockColors.withAlpha('oklch(62.3% 0.214 259.815)', 0.3),
  head: 'oklch(70.7% 0.165 254.624)',
  struck: BlockColors.withAlpha('oklch(75% 0.183 55.934)', 0.8),
  added: BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.2),
  addedInk: BlockColors.hueColors.green.ink,
  done: 'oklch(79.2% 0.209 151.711)',
  sky: BlockColors.hueColors.sky,
};
