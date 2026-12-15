import type { RecommendationOption } from '@repo/design-system/ui/recommendation-card-options';
import { space } from '@repo/design-system/ui/tokens.stylex';
import { approvalCard } from '@repo/design-system/ui/web/approval-card';
import { fineTuneCard } from '@repo/design-system/ui/web/fine-tune-card';
import { recommendationCard } from '@repo/design-system/ui/web/recommendation-card';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  approval: { width: 'calc(var(--spacing) * 80)' },
  recommendations: { display: 'flex', flexDirection: 'column', gap: space[6] },
  fineTune: { width: 'calc(var(--spacing) * 72)' },
});

const releaseOptions: ReadonlyArray<RecommendationOption> = [
  {
    key: 'ship',
    body: ['Ship build ', { code: '2.4.1' }, ' to everyone today.'],
    short: 'Ship 2.4.1 to everyone',
    signal: 3,
    label: 'High confidence',
    cta: 'Ship it',
  },
  {
    key: 'stage',
    body: ['Roll out to ten percent first and watch the error rate.'],
    short: 'Staged rollout to 10%',
    signal: 1,
    label: 'Cautious',
    cta: 'Stage it',
  },
];

export function galleryAiCards<M>(h: Html.H<M>) {
  return {
    'approval-card': () =>
      h.div
        .class(stylex.props(layout.approval).className)
        .children(approvalCard(h, { key: 'approval' })),
    'recommendation-card': () =>
      h.div.class(stylex.props(layout.recommendations).className).children(
        recommendationCard(h, { key: 'restock' }),
        recommendationCard(h, {
          key: 'release',
          question: 'Ship this release today?',
          options: releaseOptions,
        }),
      ),
    'fine-tune-card': () =>
      h.div
        .class(stylex.props(layout.fineTune).className)
        .children(fineTuneCard(h, { key: 'fine-tune' })),
  };
}
