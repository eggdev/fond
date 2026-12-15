import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { journeyFlowOptions } from '@repo/application/ui/gallery-journey-flow';
import { blockJourneyFlow } from '@repo/design-system/ui/web/block-journey-flow';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const visits = GalleryAnalytics.loadSimulator('GalleryBlockJourneyFlow');

/** The visits failed to load; Retry loads them. */
const Failing = Html.component(visits.spec).make({
  ...visits.state,
  view: (h, model) =>
    blockJourneyFlow(h, {
      key: 'journey-flow',
      ...journeyFlowOptions(model.data.status === 'ready'),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the visits. Try again.',
      onRetry: () => visits.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The funnel with sample visits, then its loading, error and empty states. */
export function galleryBlockJourneyFlow<M>(h: Html.H<M>) {
  return {
    'block-journey-flow': () =>
      blockStates(
        h,
        blockJourneyFlow(h, { key: 'journey-flow', ...journeyFlowOptions() }),
        blockJourneyFlow(h, { key: 'loading', ...journeyFlowOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('visits', 'error') }),
        blockJourneyFlow(h, { key: 'empty', ...journeyFlowOptions(false) }),
      ),
  };
}
