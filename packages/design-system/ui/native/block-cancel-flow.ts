import * as Native from '@effect/ui-native/Native';
import * as BlockCancelFlowData from '@repo/design-system/ui/block-cancel-flow-data';
import { defaultCancelHoldMs } from '@repo/design-system/ui/block-cancel-flow-options';
import type { BlockCancelFlowOptions } from '@repo/design-system/ui/block-cancel-flow-options';
import * as BlockCancelFlowState from '@repo/design-system/ui/block-cancel-flow-state';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as BlockCancelFlowParts from '@repo/design-system/ui/native/internal/block-cancel-flow-parts';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...BlockCancelFlowState.cancelSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockCancelFlowState.cancelState,
  view: (h, model) => {
    const st = BlockCancelFlowParts.cancelStyles(h.reads.theme);
    const reason = BlockCancelFlowData.reasonOf(model.reason);
    let step;
    if (model.step === 0) {
      step = BlockCancelFlowParts.reasonStep(h, model);
    } else if (model.step === 1 && reason !== undefined) {
      step = BlockCancelFlowParts.offerStep(h, reason, model);
    } else {
      step = BlockCancelFlowParts.confirmStep(h, model);
    }
    return NativeCard.card(h)
      .prop('accessibilityLabel', 'Cancel your plan')
      .children(
        h.view
          .style(st.header.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(st.title.text)
              .children('Cancel your plan'),
            h.text
              .style(st.subtitle.text)
              .children('Clinic plan, 6 seats, $89 a month, renews Dec 1, 2026'),
          ),
        h.view
          .style(st.body.view)
          .children(
            BlockCancelFlowParts.stepHeader(h, model),
            step,
            BlockCancelFlowParts.footer(h, model, h.props.holdMs ?? defaultCancelHoldMs),
          ),
      );
  },
});

/**
 * Cancel a plan: give a reason, weigh an option that answers it, and cancel
 * with a press-and-hold once you are sure. Three steps, each reachable with
 * Back, and a closing state that can be undone. The hold is one Effect sleep
 * that ends when the touch does.
 */
export function blockCancelFlow<M>(h: ThemedH<M>, options: BlockCancelFlowOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.holdMs === undefined ? {} : { holdMs: options.holdMs }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
