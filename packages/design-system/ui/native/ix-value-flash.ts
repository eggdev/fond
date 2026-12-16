import * as Native from '@effect/ui-native/Native';
import type {
  IxFlashDirection,
  IxValueFlashOptions,
} from '@repo/design-system/ui/ix-value-flash-options';
import * as IxValueFlashState from '@repo/design-system/ui/ix-value-flash-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixValueFlash as ixValueFlashStyles } from '@repo/design-system/ui/native/styles/ix-value-flash';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronUp } from 'lucide';

function flashGlyph<M>(h: ThemedH<M>, direction: IxFlashDirection | null, color: string) {
  if (direction === 'up') {
    return icon(h, { icon: ChevronUp, size: 12, strokeWidth: 2.5, color });
  }
  if (direction === 'down') {
    return icon(h, { icon: ChevronDown, size: 12, strokeWidth: 2.5, color });
  }
  return null;
}

const IxValueFlashControl = Native.component({
  ...IxValueFlashState.ixValueFlashSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => IxValueFlashState.ixValueFlashInit($.props),
  update: {
    Observed: ($, { value, direction }) =>
      direction === null
        ? $.evolve({ lastValue: value })
        : $.evolve({
            lastValue: value,
            direction,
            changeId: $.model.changeId + 1,
            flashing: true,
          }),
    Released: ($, { id }) =>
      $.model.changeId === id && $.model.flashing ? $.evolve({ flashing: false }) : $.model,
    Announced: ($, { token }) =>
      $.model.settled === token ? $.model : $.evolve({ settled: token }),
  },
  subscriptions: ({ model, props }) => IxValueFlashState.ixValueFlashSubscriptions(model, props),
  view: (h, model) => {
    const { text, label, className } = h.props;
    const { direction, flashing } = model;
    const styles = ixValueFlashStyles(h.reads.theme);
    const { theme } = h.reads;
    const state = IxValueFlashState.flashStateLabel(flashing, direction);
    const activeUp = state === 'up';
    const activeDown = state === 'down';
    let glyphColor = theme.fgMuted;
    if (activeUp) {
      glyphColor = theme.successFg;
    } else if (activeDown) {
      glyphColor = theme.errorFg;
    }

    const root = h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', label ? `${label}: ${text}` : text)
      .prop('accessibilityLiveRegion', 'polite')
      .prop('accessibilityValue', { text: state })
      .style({
        ...styles.root.view,
        ...(activeUp && styles.rootUp.view),
        ...(activeDown && styles.rootDown.view),
      });

    return (className === undefined ? root : root.prop('className', className)).children(
      h.text
        .style({
          ...styles.value.text,
          ...(activeUp && styles.valueUp.text),
          ...(activeDown && styles.valueDown.text),
          fontVariant: ['tabular-nums'],
        })
        .children(text),
      h.view
        .style({
          ...styles.glyphBox.view,
          ...(!flashing && styles.glyphHidden.view),
        })
        .children(flashGlyph(h, direction, glyphColor)),
    );
  },
});

export function ixValueFlash<M>(h: ThemedH<M>, options: IxValueFlashOptions) {
  const uid = h.id('ix-value-flash', options.key);
  return IxValueFlashControl(h, {
    key: options.key,
    props: IxValueFlashState.ixValueFlashProps(uid, options),
  });
}
