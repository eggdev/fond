import * as BlockCancelFlowData from '@repo/design-system/ui/block-cancel-flow-data';
import { defaultCancelHoldMs } from '@repo/design-system/ui/block-cancel-flow-options';
import type { BlockCancelFlowOptions } from '@repo/design-system/ui/block-cancel-flow-options';
import * as BlockCancelFlowState from '@repo/design-system/ui/block-cancel-flow-state';
import { blockCancelFlow as styles } from '@repo/design-system/ui/styles/block-cancel-flow';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockCancelFlowParts from '@repo/design-system/ui/web/internal/block-cancel-flow-parts';
import { Html } from 'effect/ui/html';

const Control = Html.component(BlockCancelFlowState.cancelSpec).make({
  ...BlockCancelFlowState.cancelState,
  view: (h, model) => {
    const reason = BlockCancelFlowData.reasonOf(model.reason);
    let step;
    if (model.step === 0) {
      step = BlockCancelFlowParts.reasonStep(h, model);
    } else if (model.step === 1 && reason !== undefined) {
      step = BlockCancelFlowParts.offerStep(h, reason, model);
    } else {
      step = BlockCancelFlowParts.confirmStep(h, model);
    }
    return WebCard.card(h, { className: h.props.className })
      .attr('aria-label', 'Cancel your plan')
      .children(
        h.div
          .class(AgentKit.css(styles.header))
          .children(
            h.h2.class(AgentKit.css(styles.title)).children('Cancel your plan'),
            h.p
              .class(AgentKit.css(styles.subtitle))
              .children('Clinic plan, 6 seats, $89 a month, renews Dec 1, 2026'),
          ),
        h.div
          .class(AgentKit.css(styles.body))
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
 * that ends when the press does.
 */
export function blockCancelFlow<M>(h: Html.H<M>, options: BlockCancelFlowOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.holdMs === undefined ? {} : { holdMs: options.holdMs }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
