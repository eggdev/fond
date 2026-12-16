import type { ArenaPreset, ArenaStanding } from '@repo/design-system/ui/block-model-arena-options';

/** A sample leaderboard, for the gallery, the tests and the journeys. Ratings and votes are samples. */
export const ARENA_STANDINGS: ReadonlyArray<ArenaStanding> = [
  { modelId: 'juniper-3', rating: 1284, votes: 412 },
  { modelId: 'moss-2', rating: 1251, votes: 377 },
  { modelId: 'larch-pro', rating: 1236, votes: 290 },
  { modelId: 'larch-flash', rating: 1207, votes: 455 },
  { modelId: 'juniper-3-mini', rating: 1172, votes: 198 },
];

export const ARENA_PRESETS: ReadonlyArray<ArenaPreset> = [
  {
    label: 'No-show reminder',
    prompt: 'Write a reminder text for a patient who missed their last physio visit.',
  },
  {
    label: 'Explain a fee',
    prompt: 'Explain our late cancellation fee to a patient in two sentences.',
  },
  { label: 'Room plan', prompt: 'Plan which rooms to use on a day with two clinicians out.' },
];
