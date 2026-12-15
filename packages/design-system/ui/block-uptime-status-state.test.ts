import { expect, test } from 'bun:test';

import * as BlockUptimeStatusState from '@repo/design-system/ui/block-uptime-status-state';
import { Schema } from 'effect';

test('an open incident keeps its ongoing flag through the props schema', () => {
  const incidents = Schema.decodeUnknownSync(
    BlockUptimeStatusState.blockUptimeStatusSpec.props.fields.incidents,
  )([
    {
      id: 'api-1',
      service: 'api',
      date: '2026-12-09',
      status: 'risk',
      title: 'Slow writes',
      minutes: 12,
      started: '14:30',
      effect: 'Saves take seconds.',
      ongoing: true,
    },
  ]);
  expect(incidents[0]?.ongoing).toBe(true);
});
