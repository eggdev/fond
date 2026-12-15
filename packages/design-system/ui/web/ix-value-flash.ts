import type {
  IxFlashDirection,
  IxValueFlashOptions,
} from '@repo/design-system/ui/ix-value-flash-options';
import * as IxValueFlashState from '@repo/design-system/ui/ix-value-flash-state';
import { ixValueFlash as ixValueFlashStyles } from '@repo/design-system/ui/styles/ix-value-flash';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixProgressWeb } from '@repo/design-system/ui/web/internal/ix-progress.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, ChevronUp } from 'lucide';

function flashGlyph<M>(h: Html.H<M>, direction: IxFlashDirection | null) {
  if (direction === 'up') {
    return icon(h, { icon: ChevronUp, size: 12, strokeWidth: 2.5 });
  }
  if (direction === 'down') {
    return icon(h, { icon: ChevronDown, size: 12, strokeWidth: 2.5 });
  }
  return null;
}

const IxValueFlashControl = Html.component(IxValueFlashState.ixValueFlashSpec).make({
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
    const { direction, flashing, changeId, settled } = model;
    const state = IxValueFlashState.flashStateLabel(flashing, direction);
    const activeUp = state === 'up';
    const activeDown = state === 'down';
    let rollStyle = null;
    if (changeId > 0 && direction === 'up') {
      rollStyle = ixProgressWeb.flashRollUp;
    } else if (changeId > 0 && direction === 'down') {
      rollStyle = ixProgressWeb.flashRollDown;
    }

    return h.span
      .attrs({
        'data-flash': state,
        'data-direction': direction ?? undefined,
      })
      .class(
        stylex.props(
          ixValueFlashStyles.root,
          ixProgressWeb.flashRoot,
          ixProgressWeb.tabular,
          activeUp && ixValueFlashStyles.rootUp,
          activeDown && ixValueFlashStyles.rootDown,
          flashing && ixProgressWeb.flashLift,
        ).className,
        className,
      )
      .children(
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixProgressWeb.flashRollClip).className)
          .children(
            h.span
              .key(`roll-${changeId}`)
              .class(
                stylex.props(
                  ixValueFlashStyles.value,
                  ixProgressWeb.tabular,
                  activeUp && ixValueFlashStyles.valueUp,
                  activeDown && ixValueFlashStyles.valueDown,
                  rollStyle,
                ).className,
              )
              .children(text),
          ),
        h.span
          .attr('aria-hidden', 'true')
          .class(
            stylex.props(
              ixValueFlashStyles.glyphBox,
              activeUp && ixValueFlashStyles.valueUp,
              activeDown && ixValueFlashStyles.valueDown,
              !flashing && ixValueFlashStyles.glyphHidden,
              flashing && ixProgressWeb.flashGlyphPop,
            ).className,
          )
          .children(flashGlyph(h, direction)),
        h.span
          .attr('aria-live', 'polite')
          .class(stylex.props(ixProgressWeb.srOnly).className)
          .children(label ? `${label}: ${settled}` : settled),
      );
  },
});

export function ixValueFlash<M>(h: Html.H<M>, options: IxValueFlashOptions) {
  const uid = h.id('ix-value-flash', options.key);
  return IxValueFlashControl(h, {
    key: options.key,
    props: IxValueFlashState.ixValueFlashProps(uid, options),
  });
}
