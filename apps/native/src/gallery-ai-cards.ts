import { approvalCard } from '@repo/design-system/ui/native/approval-card';
import { fineTuneCard } from '@repo/design-system/ui/native/fine-tune-card';
import { recommendationCard } from '@repo/design-system/ui/native/recommendation-card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { RecommendationOption } from '@repo/design-system/ui/recommendation-card-options';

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

export function galleryAiCards<M>(h: ThemedH<M>) {
  return {
    'approval-card': () => approvalCard(h, { key: 'approval' }),
    'recommendation-card': () =>
      h.view.style({ gap: 24 }).children(
        recommendationCard(h, { key: 'restock' }),
        recommendationCard(h, {
          key: 'release',
          question: 'Ship this release today?',
          options: releaseOptions,
        }),
      ),
    'fine-tune-card': () => fineTuneCard(h, { key: 'fine-tune' }),
  };
}
