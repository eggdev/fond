import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { gauge } from '@repo/design-system/ui/native/gauge-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const keys = ['base', 'low', 'high'] as const;
const values = { base: 72, low: 28, high: 91 } as const;
type Key = keyof typeof values;
const labels: globalThis.Record<Key, string> = { base: 'Base', low: 'Low', high: 'High' };
const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(keys) },
});
const Demo = Native.component({
  name: 'GalleryGauge',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ key: Schema.Literals(keys) }),
  message: Message,
}).make({
  init: (): { key: Key } => ({ key: 'base' }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const value = values[model.key];
    return h.view.style({ gap: 24 }).children(
      h.view
        .style({ flexDirection: 'row', gap: 8 })
        .children(
          keys.map((key) =>
            button(h, { label: labels[key], onPress: Message.Selected({ key }), size: 'sm' }).key(
              key,
            ),
          ),
        ),
      h.view.style({ flexDirection: 'row', alignItems: 'flex-start', gap: 24 }).children(
        h.view.style({ width: 320 }).children(
          gauge(h, {
            key: 'charts-gauge-arc',
            centerValue: value,
            defaultLabel: 'Score',
            suffix: '%',
            value,
          }),
        ),
        gauge(h, {
          key: 'charts-gauge-half',
          centerValue: value,
          defaultLabel: 'Load',
          endAngle: 360,
          notchCornerRadius: 2,
          height: 190,
          startAngle: 180,
          totalNotches: 30,
          uniformWidth: true,
          useGradient: true,
          value,
          width: 260,
        }),
      ),
      h.view.style({ width: 420, gap: 24 }).children(
        gauge(h, {
          key: 'charts-gauge-linear-top',
          centerValue: value,
          defaultLabel: 'Progress',
          labelAlign: 'start',
          labelPlacement: 'top',
          orientation: 'linear',
          suffix: '%',
          value,
          width: 420,
        }),
        gauge(h, {
          key: 'charts-gauge-linear-right',
          centerValue: value,
          defaultLabel: 'Capacity',
          labelAlign: 'end',
          labelPlacement: 'right',
          totalNotches: 24,
          notchCornerRadius: 2,
          orientation: 'linear',
          uniformWidth: false,
          useGradient: true,
          value,
          width: 420,
        }),
      ),
    );
  },
});
export function galleryGauge<M>(h: ThemedH<M>) {
  return { 'charts-gauge': () => Demo(h, { key: 'charts-gauge' }) };
}
