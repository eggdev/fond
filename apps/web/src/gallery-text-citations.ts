import { space } from '@repo/design-system/ui/tokens.stylex';
import { inlineCitations } from '@repo/design-system/ui/web/inline-citations';
import { textResponse } from '@repo/design-system/ui/web/text-response';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 105)',
    maxWidth: '100%',
  },
});

/** The demo has no store, so a rating or retry goes nowhere. */
const ignore = (): undefined => [].at(0);

const answer = [
  'The migration finished with `3` warnings. Two come from the deprecated `legacy_id` column.',
  'Nothing was dropped, and every row **kept its original timestamps**.\n\n- Rows copied: *48,210*\n- Rows skipped: 0\n\nThe migration is complete.',
].join('\n\n');

export function galleryTextCitations<M>(h: Html.H<M>) {
  const column = () => h.div.class(stylex.props(layout.column).className);
  return {
    'text-response': () =>
      column().children(
        textResponse(h, { key: 'complete', text: answer, onFeedback: ignore }),
        textResponse(h, {
          key: 'streaming',
          status: 'streaming',
          text: 'Reading the schema and checking each foreign key',
        }),
        textResponse(h, {
          key: 'stopped',
          status: 'stopped',
          text: 'The index on the orders table is missing, so',
        }),
        textResponse(h, {
          key: 'failed',
          status: 'failed',
          text: 'Comparing the two query plans',
          onRetry: ignore,
        }),
        textResponse(h, {
          key: 'refused',
          status: 'refused',
          refusal: {
            topic: 'deleting audit logs',
            alternative: 'I can archive them to cold storage instead.',
          },
        }),
      ),
    'inline-citations': () =>
      column().children(
        inlineCitations(h, {
          key: 'citations',
          text: 'Transformers scale well with data and compute[1], though attention is quadratic in sequence length[2].',
          refs: [
            {
              n: 1,
              label: 'Attention Is All You Need',
              host: 'arxiv.org',
              url: 'https://arxiv.org/abs/1706.03762',
              excerpt: 'The Transformer relies entirely on attention, with no recurrence.',
            },
            {
              n: 2,
              label: 'Efficient Transformers: A Survey',
              host: 'arxiv.org',
              url: 'https://arxiv.org/abs/2009.06732',
            },
          ],
        }),
      ),
  };
}
