import type { CitationRef } from '@repo/design-system/ui/inline-citations-options';

export const defaultCitationText =
  'Transformers scale well with data and compute[1], though attention is quadratic in sequence length[2].';
export const defaultCitationRefs: ReadonlyArray<CitationRef> = [
  {
    n: 1,
    label: 'Attention Is All You Need',
    host: 'arxiv.org',
    url: 'https://arxiv.org/abs/1706.03762',
  },
  {
    n: 2,
    label: 'Efficient Transformers: A Survey',
    host: 'arxiv.org',
    url: 'https://arxiv.org/abs/2009.06732',
  },
];

export type CitationPart =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'cite'; readonly n: number; readonly ref: CitationRef | undefined };

/** Splits text at its `[n]` markers. A marker without a matching reference keeps its number but no card. */
export function citationParts(
  text: string,
  refs: ReadonlyArray<CitationRef>,
): ReadonlyArray<CitationPart> {
  return text
    .split(/(\[\d+\])/u)
    .filter((part) => part !== '')
    .map((part): CitationPart => {
      const marker = /^\[(\d+)\]$/u.exec(part);
      if (marker === null) {
        return { kind: 'text', text: part };
      }
      const n = Number(marker[1]);
      return { kind: 'cite', n, ref: refs.find((entry) => entry.n === n) };
    });
}

/** The words of a run of text with the space after each, so a native row wraps between words. */
export function words(text: string): ReadonlyArray<string> {
  return text.split(/(?<=\s)/u).filter((word) => word !== '');
}

export const citationBadgeLabel = (ref: CitationRef) => `Source ${ref.n}: ${ref.label}`;
