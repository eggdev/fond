import { expect, test } from 'bun:test';

import * as BlockLeadScoringState from '@repo/design-system/ui/block-lead-scoring-state';
import * as BlockModelArenaState from '@repo/design-system/ui/block-model-arena-state';

const lead = (id: string, scores: ReadonlyArray<number>) => ({
  id,
  name: 'Hannah Cole',
  role: 'Practice manager',
  why: 'Booked a demo',
  receivedAt: '2026-04-14T11:48:00Z',
  tags: [],
  scores,
});

test('lead scoring summary uses singular and plural forms', () => {
  const base = {
    title: 'Inbound leads',
    factors: ['Fit'],
    now: '2026-04-14T12:00:00Z',
    destination: 'Pipeway',
    locale: 'en-US',
    empty: { title: 'No new leads' },
  };
  const one = BlockLeadScoringState.blockLeadScoringView(
    BlockLeadScoringState.blockLeadScoringProps({ ...base, leads: [lead('a', [90])] }),
    {
      sort: 'score',
      open: '',
    },
  );
  expect(one.summary).toBe('1 lead, 1 strong fit');

  const rescoringOne = BlockLeadScoringState.blockLeadScoringView(
    BlockLeadScoringState.blockLeadScoringProps({
      ...base,
      leads: [lead('a', [90])],
      rescoring: true,
    }),
    { sort: 'score', open: '' },
  );
  expect(rescoringOne.summary).toBe('Rescoring 1 lead');

  const two = BlockLeadScoringState.blockLeadScoringView(
    BlockLeadScoringState.blockLeadScoringProps({
      ...base,
      leads: [lead('a', [90]), lead('b', [50])],
    }),
    { sort: 'score', open: '' },
  );
  expect(two.summary).toBe('2 leads, 1 strong fit');
});

test('model arena rank label uses singular and plural vote forms', () => {
  const props = BlockModelArenaState.blockModelArenaProps({
    title: 'Model arena',
    models: [
      { id: 'm1', name: 'Juniper 3', maker: 'Kestrel', blurb: 'Balanced' },
      { id: 'm2', name: 'Larch Flash', maker: 'Brightwater', blurb: 'Fast' },
    ],
    standings: [
      { modelId: 'm1', rating: 1284, votes: 1 },
      { modelId: 'm2', rating: 1210, votes: 2 },
    ],
    locale: 'en-US',
    empty: { title: 'No votes yet' },
  });
  const view = BlockModelArenaState.blockModelArenaView(props, {
    prompt: '',
    hide: true,
    pressed: null,
  });
  const [first, second] = view.ranked;
  expect(first && view.rankLabel(first)).toBe('Juniper 3, rating 1,284, 1 vote');
  expect(second && view.rankLabel(second)).toBe('Larch Flash, rating 1,210, 2 votes');
});
