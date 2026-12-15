import * as GalleryBlockModelArena from '@repo/application/ui/gallery-block-model-arena';
import * as GalleryBlockRetry from '@repo/application/ui/gallery-block-retry';
import { blockModelArena } from '@repo/design-system/ui/web/block-model-arena';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(GalleryBlockModelArena.arenaSample.spec).make({
  ...GalleryBlockModelArena.arenaSample.state,
  view: (h, model) =>
    blockModelArena(h, {
      key: 'model-arena',
      ...GalleryBlockModelArena.arenaData,
      standings: model.data.standings,
      ...(model.data.round === null ? {} : { round: model.data.round }),
      ...(model.data.vote === null ? {} : { vote: model.data.vote }),
      votePending: GalleryBlockModelArena.arenaSample.pending(
        model,
        (intent) => intent._tag === 'Vote',
      ),
      onRun: (prompt) =>
        GalleryBlockModelArena.arenaSample.ask(GalleryBlockModelArena.ArenaIntent.Run({ prompt })),
      onStop: () =>
        GalleryBlockModelArena.arenaSample.ask(GalleryBlockModelArena.ArenaIntent.Stop()),
      onVote: (vote) =>
        GalleryBlockModelArena.arenaSample.ask(GalleryBlockModelArena.ArenaIntent.Vote({ vote })),
      onNextRound: () =>
        GalleryBlockModelArena.arenaSample.ask(GalleryBlockModelArena.ArenaIntent.NextRound()),
    }),
});

const failing = GalleryBlockRetry.retrySample('GalleryBlockModelArenaRetry');

/** The leaderboard fails to load; Try again loads it. */
const Failing = Html.component(failing.spec).make({
  ...failing.state,
  view: (h, model) =>
    blockModelArena(h, {
      ...GalleryBlockModelArena.arenaData,
      ...GalleryBlockRetry.retryState(
        failing,
        model,
        'The leaderboard did not load. Check your connection and try again.',
      ),
    }),
});

export function galleryBlockModelArena<M>(h: Html.H<M>) {
  return {
    'block-model-arena': () =>
      blockStates(
        h,
        Live(h, { key: 'model-arena-live', props: GalleryBlockModelArena.arenaInitial }),
        blockModelArena(h, {
          key: 'model-arena-loading',
          ...GalleryBlockModelArena.arenaData,
          status: 'loading',
        }),
        Failing(h, { key: 'model-arena-error', props: GalleryBlockRetry.retryInitial }),
        blockModelArena(h, {
          key: 'model-arena-empty',
          ...GalleryBlockModelArena.arenaData,
          standings: [],
        }),
      ),
  };
}
