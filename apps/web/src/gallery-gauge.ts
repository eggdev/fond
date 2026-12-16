import { button } from '@repo/design-system/ui/web/button';
import { gauge } from '@repo/design-system/ui/web/gauge-chart';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: 24 },
  // The source's bare buttons are 30px tall, so the row keeps that and the gauges below keep their place.
  actions: { display: 'flex', alignItems: 'center', gap: 8, height: 30 },
  arcs: { display: 'flex', alignItems: 'flex-start', gap: 40 },
  arc: { width: 320 },
  linear: { display: 'flex', width: 420, flexDirection: 'column', gap: 24 },
});
const keys = ['base', 'low', 'high'] as const;
const values = { base: 72, low: 28, high: 91 } as const;
type Key = keyof typeof values;
const labels: globalThis.Record<Key, string> = { base: 'Base', low: 'Low', high: 'High' };
const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(keys) },
});
const Demo = Html.component({
  name: 'GalleryGauge',
  model: Schema.Struct({ key: Schema.Literals(keys) }),
  message: Message,
}).make({
  init: (): { key: Key } => ({ key: 'base' }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const value = values[model.key];
    return h.div.class(stylex.props(styles.stack).className).children(
      h.div.class(stylex.props(styles.actions).className).children(
        keys.map((key) =>
          button(h, {
            label: labels[key],
            onPress: Message.Selected({ key }),
            size: 'sm',
            variant: 'outline',
          }).key(key),
        ),
      ),
      h.div.class(stylex.props(styles.arcs).className).children(
        h.div.class(stylex.props(styles.arc).className).children(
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
      h.div.class(stylex.props(styles.linear).className).children(
        gauge(h, {
          key: 'charts-gauge-linear-top',
          centerValue: value,
          defaultLabel: 'Progress',
          labelAlign: 'start',
          labelPlacement: 'top',
          orientation: 'linear',
          suffix: '%',
          value,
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
export function galleryGauge<M>(h: Html.H<M>) {
  return { 'charts-gauge': () => Demo(h, { key: 'charts-gauge' }) };
}
