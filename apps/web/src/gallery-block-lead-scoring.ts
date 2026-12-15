import * as GalleryBlockLeadScoring from '@repo/application/ui/gallery-block-lead-scoring';
import * as GalleryBlockRetry from '@repo/application/ui/gallery-block-retry';
import { blockLeadScoring } from '@repo/design-system/ui/web/block-lead-scoring';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(GalleryBlockLeadScoring.leadSample.spec).make({
  ...GalleryBlockLeadScoring.leadSample.state,
  view: (h, model) =>
    blockLeadScoring(h, {
      key: 'lead-scoring',
      ...GalleryBlockLeadScoring.leadData,
      leads: model.data.leads,
      rescoring: model.data.rescoring,
      sentIds: model.data.sentIds,
      pendingSendIds: model.data.leads
        .filter((lead) =>
          GalleryBlockLeadScoring.leadSample.pending(
            model,
            (i) => i._tag === 'Send' && i.id === lead.id,
          ),
        )
        .map((lead) => lead.id),
      onRescore: () =>
        GalleryBlockLeadScoring.leadSample.ask(GalleryBlockLeadScoring.LeadIntent.Rescore()),
      onStopRescore: () =>
        GalleryBlockLeadScoring.leadSample.ask(GalleryBlockLeadScoring.LeadIntent.Stop()),
      onSend: (id) =>
        GalleryBlockLeadScoring.leadSample.ask(GalleryBlockLeadScoring.LeadIntent.Send({ id })),
    }),
});

const failing = GalleryBlockRetry.retrySample('GalleryBlockLeadScoringRetry');

/** The leads fail to load; Try again loads them. */
const Failing = Html.component(failing.spec).make({
  ...failing.state,
  view: (h, model) =>
    blockLeadScoring(h, {
      ...GalleryBlockLeadScoring.leadData,
      ...GalleryBlockRetry.retryState(
        failing,
        model,
        'The leads did not load. Check your connection and try again.',
      ),
    }),
});

export function galleryBlockLeadScoring<M>(h: Html.H<M>) {
  return {
    'block-lead-scoring': () =>
      blockStates(
        h,
        Live(h, { key: 'lead-scoring-live', props: GalleryBlockLeadScoring.leadInitial }),
        blockLeadScoring(h, {
          key: 'lead-scoring-loading',
          ...GalleryBlockLeadScoring.leadData,
          status: 'loading',
        }),
        Failing(h, { key: 'lead-scoring-error', props: GalleryBlockRetry.retryInitial }),
        blockLeadScoring(h, {
          key: 'lead-scoring-empty',
          ...GalleryBlockLeadScoring.leadData,
          leads: [],
        }),
      ),
  };
}
