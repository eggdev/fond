import * as BlockCancelFlowData from '@repo/design-system/ui/block-cancel-flow-data';
import type { Reason } from '@repo/design-system/ui/block-cancel-flow-data';
import { defaultCancelHoldMs } from '@repo/design-system/ui/block-cancel-flow-options';
import * as BlockCancelFlowState from '@repo/design-system/ui/block-cancel-flow-state';
import type { CancelModel } from '@repo/design-system/ui/block-cancel-flow-state';
import { blockCancelFlow as styles } from '@repo/design-system/ui/styles/block-cancel-flow';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockCancelFlowWeb as web } from '@repo/design-system/ui/web/internal/block-cancel-flow.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { textarea } from '@repo/design-system/ui/web/textarea';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import type { Html } from 'effect/ui/html';
import { Check, CircleCheck, Info, Tag } from 'lucide';

type H = Html.H<typeof BlockCancelFlowState.CancelMessage.Type>;

const ok = (h: H, px: 16 | 20) =>
  icon(h, {
    icon: CircleCheck,
    size: px,
    color: 'var(--success-fg)',
    className: AgentKit.css(px === 20 && styles.statusIcon),
  });

export const stepHeader = (h: H, model: CancelModel) =>
  h.ol
    .attr('aria-label', 'Progress')
    .class(AgentKit.css(styles.steps, web.steps))
    .children(
      BlockCancelFlowData.STEP_NAMES.map((name, i) => {
        const done = i < model.step || (model.cancelled && i === 2);
        const active = i === model.step && !model.cancelled;
        return h.li
          .key(name)
          .attr('aria-current', active ? 'step' : undefined)
          .class(AgentKit.css(styles.stepItem))
          .children(
            h.span
              .style(done ? { backgroundColor: BlockCancelFlowData.DONE_FILL } : {})
              .class(
                AgentKit.css(
                  styles.marker,
                  active && styles.markerOn,
                  done && styles.markerDone,
                  styles.markerText,
                  active && styles.markerOnText,
                  done && styles.markerDoneText,
                  web.tabular,
                ),
              )
              .children(done ? icon(h, { icon: Check, size: 12, strokeWidth: 3 }) : String(i + 1)),
            h.span.class(AgentKit.css(styles.stepName, active && styles.stepNameOn)).children(name),
            done ? h.span.class(AgentKit.css(blockChromeWeb.srOnly)).children('done') : '',
          );
      }),
    );

export const reasonStep = (h: H, model: CancelModel) =>
  h.div.children(
    h.h3.class(AgentKit.css(styles.heading)).children('Why are you cancelling?'),
    h.div
      .attr('role', 'group')
      .attr('aria-label', 'Reason')
      .class(AgentKit.css(styles.reasons))
      .children(
        BlockCancelFlowData.REASONS.map((r) => {
          const picked = r.id === model.reason;
          const card = h.button
            .key(r.id)
            .attr('type', 'button')
            .attr('aria-pressed', picked ? 'true' : 'false')
            .class(
              AgentKit.css(
                styles.reason,
                picked && styles.reasonOn,
                blockChromeWeb.buttonReset,
                web.reason,
                picked && web.reasonOn,
              ),
            )
            .on('click', BlockCancelFlowState.CancelMessage.PickedReason({ id: r.id }))
            .children(
              h.span.class(AgentKit.css(styles.reasonName)).children(r.title),
              h.span.class(AgentKit.css(styles.reasonNote)).children(r.description),
            );
          return picked ? card.style({ backgroundColor: BlockCancelFlowData.PICKED_WASH }) : card;
        }),
      ),
    h.p
      .class(AgentKit.css(styles.hint))
      .children(icon(h, { icon: Info, size: 14 }), 'Nothing changes until the last step.'),
  );

const accepted = (h: H, r: Reason, model: CancelModel) =>
  h.div
    .attr('role', 'status')
    .class(AgentKit.css(styles.status))
    .children(
      ok(h, 20),
      h.div
        .class(AgentKit.css(styles.statusText))
        .children(
          h.h3.class(AgentKit.css(styles.heading)).children('Your plan is updated'),
          h.p
            .class(AgentKit.css(styles.statusBody))
            .children(BlockCancelFlowData.fill(r.offer.done, model.pauseMonths)),
        ),
    );

const offering = (h: H, r: Reason, model: CancelModel) => {
  const { offer } = r;
  return h.div.children(
    h.h3
      .class(AgentKit.css(styles.offerTitle))
      .children(icon(h, { icon: Tag, size: 16, color: 'var(--accent)' }), offer.title),
    offer.kind === 'note'
      ? h.div.class(AgentKit.css(styles.note)).children(
          h.label
            .attr('for', BlockCancelFlowData.NOTE_ID)
            .class(AgentKit.css(styles.noteLabel))
            .children(offer.body),
          textarea(h)
            .attr('id', BlockCancelFlowData.NOTE_ID)
            .attr('rows', '3')
            .attr('aria-label', 'What is missing')
            .value(model.note)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockCancelFlowState.CancelMessage.EditedNote({ value }),
            ),
        )
      : h.p
          .class(AgentKit.css(styles.offerBody))
          .children(BlockCancelFlowData.fill(offer.body, model.pauseMonths)),
    offer.kind === 'pause'
      ? h.div.class(AgentKit.css(styles.pause)).children(
          toggleGroup(h, {
            key: 'cancel-flow-pause',
            type: 'single',
            variant: 'pill',
            value: String(model.pauseMonths),
            onValueChange: (next) =>
              next === '' || globalThis.Array.isArray(next)
                ? undefined
                : BlockCancelFlowState.CancelMessage.PickedPause({ months: Number(next) }),
            attrs: { 'aria-label': 'Pause length' },
            view: (g) =>
              g
                .root()
                .children(
                  BlockCancelFlowData.PAUSE_CHOICES.map((n) =>
                    g
                      .item(String(n), { label: BlockCancelFlowData.monthsLabel(n) })
                      .children(BlockCancelFlowData.monthsLabel(n)),
                  ),
                ),
          }),
        )
      : '',
    offer.price === undefined
      ? ''
      : h.p
          .class(AgentKit.css(styles.price))
          .children(
            `${offer.price.label} `,
            h.span
              .class(AgentKit.css(styles.priceValue))
              .children(rollingNumber(h, { key: 'offer-price', text: offer.price.value })),
            ` ${offer.price.suffix}`,
          ),
    offer.kind === 'export' && model.exported
      ? h.p
          .attr('role', 'status')
          .class(AgentKit.css(styles.exported))
          .children(ok(h, 16), offer.done)
      : '',
  );
};

export const offerStep = (h: H, r: Reason, model: CancelModel) =>
  model.accepted ? accepted(h, r, model) : offering(h, r, model);

export const confirmStep = (h: H, model: CancelModel) =>
  model.cancelled
    ? h.div
        .attr('role', 'status')
        .class(AgentKit.css(styles.status))
        .children(
          ok(h, 20),
          h.div
            .class(AgentKit.css(styles.statusText))
            .children(
              h.h3.class(AgentKit.css(styles.heading)).children('Your plan is cancelled'),
              h.p
                .class(AgentKit.css(styles.statusBody))
                .children(
                  'Your team keeps full access until Dec 1, 2026. We keep your data for 90 days after that.',
                ),
            ),
        )
    : h.div.children(
        h.h3.class(AgentKit.css(styles.heading)).children('Before you go'),
        h.ul
          .class(AgentKit.css(styles.list, web.list))
          .children(
            BlockCancelFlowData.BEFORE_YOU_GO.map((line) =>
              h.li.key(line).class(AgentKit.css(styles.item)).children(line),
            ),
          ),
      );

const holdKey = ({ key }: { readonly key: string }) => key === 'Enter' || key === ' ';

const holdButton = (h: H, model: CancelModel, holdMs: number) =>
  button(h, { variant: 'destructive', className: AgentKit.css(web.hold) })
    .attr('aria-label', BlockCancelFlowData.HOLD_NAME)
    .attr('aria-pressed', model.holding ? 'true' : 'false')
    .on('pointerdown', BlockCancelFlowState.CancelMessage.HoldStarted())
    .on('pointerup', BlockCancelFlowState.CancelMessage.HoldEnded())
    .on('pointerleave', BlockCancelFlowState.CancelMessage.HoldEnded())
    .on('pointercancel', BlockCancelFlowState.CancelMessage.HoldEnded())
    .on('blur', BlockCancelFlowState.CancelMessage.HoldEnded())
    .on(
      'keydown',
      (e: { readonly key: string }) =>
        holdKey(e) ? BlockCancelFlowState.CancelMessage.HoldStarted() : undefined,
      {
        preventDefault: true,
      },
    )
    .on('keyup', (e: { readonly key: string }) =>
      holdKey(e) ? BlockCancelFlowState.CancelMessage.HoldEnded() : undefined,
    )
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(AgentKit.css(styles.holdFill, web.fill))
        .style({
          backgroundColor: BlockCancelFlowData.HOLD_FILL,
          width: model.holding ? '100%' : '0%',
          transition: (() => {
            if (
              typeof window !== 'undefined' &&
              window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ) {
              return 'none';
            }
            return model.holding ? `width ${holdMs}ms linear` : 'width 180ms ease-out';
          })(),
        }),
      h.span.class(AgentKit.css(styles.holdLabel)).children('Hold to cancel plan'),
    );

const ink = { color: 'var(--fg)' } as const;

export const footer = (h: H, model: CancelModel, holdMs = defaultCancelHoldMs) => {
  const reason = BlockCancelFlowData.reasonOf(model.reason);
  let left;
  if (model.cancelled) {
    left = h.span.attr('aria-hidden', 'true');
  } else if (model.step === 0) {
    left = button(h, { variant: 'ghost', disabled: true, label: 'Back' });
  } else {
    left = button(h, {
      variant: 'ghost',
      label: 'Back',
      onPress: BlockCancelFlowState.CancelMessage.WentBack(),
    }).style(ink);
  }
  let right;
  if (model.cancelled) {
    right = button(h, {
      variant: 'secondary',
      label: 'Keep my plan',
      onPress: BlockCancelFlowState.CancelMessage.Restarted(),
    });
  } else if (model.step === 0) {
    right = button(h, {
      disabled: model.reason === '',
      label: 'Continue',
      onPress: BlockCancelFlowState.CancelMessage.Continued(),
    });
  } else if (model.step === 1) {
    if (model.accepted) {
      right = button(h, {
        variant: 'secondary',
        label: 'Done',
        onPress: BlockCancelFlowState.CancelMessage.Restarted(),
      });
    } else {
      const kind = reason?.offer.kind;
      const accept =
        kind === 'export'
          ? button(h, {
              label: reason?.offer.accept ?? 'Accept',
              onPress: BlockCancelFlowState.CancelMessage.Exported(),
            })
          : button(h, {
              disabled: kind === 'note' && model.note.trim() === '',
              label: BlockCancelFlowData.fill(reason?.offer.accept ?? 'Accept', model.pauseMonths),
              onPress: BlockCancelFlowState.CancelMessage.AcceptedOffer(),
            });
      right = h.div.class(AgentKit.css(styles.actions)).children(
        button(h, {
          variant: 'secondary',
          label: 'Continue to cancel',
          onPress: BlockCancelFlowState.CancelMessage.Continued(),
        }),
        accept,
      );
    }
  } else {
    right = holdButton(h, model, holdMs);
  }
  return h.div.class(AgentKit.css(styles.footer)).children(left, right);
};
