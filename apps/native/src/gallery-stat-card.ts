import * as Native from '@effect/ui-native/Native';
import { statCard } from '@repo/design-system/ui/native/stat-card';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Activity, TrendingUp } from 'lucide';

const RefundsMessage = UiSchema.TaggedEnum({ Retried: {} });

/** The caller side of a failed card: Retry starts the load again. */
const RefundsDemo = Native.component({
  name: 'NativeGalleryStatCardRetry',
  model: Schema.Struct({ status: Schema.Literals(['loading', 'error']) }),
  message: RefundsMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ status: 'error' as const }),
  update: { Retried: ($) => $.evolve({ status: 'loading' as const }) },
  view: (h, model) =>
    statCard(h, {
      label: 'Refunds',
      value: 0,
      status: model.status,
      onRetry: () => RefundsMessage.Retried(),
    }),
});

export function galleryStatCard<M>(h: ThemedH<M>) {
  return {
    'stat-card': () =>
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16, maxWidth: '100%' }).children(
        statCard(h, {
          label: 'Total revenue',
          value: '$45,231.89',
          change: { value: '+20.1%', trend: 'up' },
          description: 'from last month',
          icon: TrendingUp,
        }),
        statCard(h, {
          label: 'Active residents',
          value: 2350,
          change: { value: '-3.2%', trend: 'down' },
          description: 'since last week',
          icon: Activity,
        }),
        statCard(h, {
          label: 'Occupancy',
          value: '94%',
          change: { value: '0.0%', trend: 'neutral' },
        }),
        statCard(h, { label: 'Pending payouts', value: 0, status: 'loading' }),
        RefundsDemo(h, { key: 'gallery-stat-card-refunds' }),
      ),
  };
}
