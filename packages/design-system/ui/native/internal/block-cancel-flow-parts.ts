import { Animation, Pressable } from '@effect/ui-native/kit';
import * as BlockCancelFlowData from '@repo/design-system/ui/block-cancel-flow-data';
import type { Reason } from '@repo/design-system/ui/block-cancel-flow-data';
import { defaultCancelHoldMs } from '@repo/design-system/ui/block-cancel-flow-options';
import * as BlockCancelFlowState from '@repo/design-system/ui/block-cancel-flow-state';
import type { CancelModel } from '@repo/design-system/ui/block-cancel-flow-state';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockCancelFlow,
  blockCancelFlowNative,
} from '@repo/design-system/ui/native/styles/block-cancel-flow';
import { button } from '@repo/design-system/ui/native/styles/button';
import { textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';
import { Check, CircleCheck, Info, Tag } from 'lucide';

type H = ThemedH<typeof BlockCancelFlowState.CancelMessage.Type>;

/** The block's styles with the phone's overrides laid over them. */
export const cancelStyles = (theme: NativePalette) => {
  const own = blockCancelFlow(theme);
  const over = blockCancelFlowNative(theme);
  return {
    ...own,
    reason: { ...own.reason, view: { ...own.reason.view, ...over.reason.view } },
    list: { ...own.list, view: { ...own.list.view, ...over.list.view } },
    footer: { ...own.footer, view: { ...own.footer.view, ...over.footer.view } },
    actions: { ...own.actions, view: { ...own.actions.view, ...over.actions.view } },
  };
};

const tabular = { fontVariant: ['tabular-nums'] } as const;

const stepState = (done: boolean, active: boolean): string => {
  if (done) {
    return ', done';
  }
  return active ? ', current step' : '';
};

export const stepHeader = (h: H, model: CancelModel) => {
  const st = cancelStyles(h.reads.theme);
  return h.view
    .prop('accessibilityLabel', 'Progress')
    .style(st.steps.view)
    .children(
      BlockCancelFlowData.STEP_NAMES.map((name, i) => {
        const done = i < model.step || (model.cancelled && i === 2);
        const active = i === model.step && !model.cancelled;
        const state = stepState(done, active);
        return h.view
          .key(name)
          .prop('accessible', true)
          .prop('accessibilityLabel', `${i + 1}, ${name}${state}`)
          .style(st.stepItem.view)
          .children(
            h.view
              .style({
                ...st.marker.view,
                ...(active && st.markerOn.view),
                ...(done && st.markerDone.view),
                ...(done && { backgroundColor: nativeColor(BlockCancelFlowData.DONE_FILL) }),
              })
              .children(
                done
                  ? icon(h, { icon: Check, size: 12, strokeWidth: 3, color: h.reads.theme.cardFg })
                  : h.text
                      .style({
                        ...st.markerText.text,
                        ...(active && st.markerOnText.text),
                        ...tabular,
                      })
                      .children(String(i + 1)),
              ),
            h.text.style({ ...st.stepName.text, ...(active && st.stepNameOn.text) }).children(name),
          );
      }),
    );
};

export const reasonStep = (h: H, model: CancelModel) => {
  const st = cancelStyles(h.reads.theme);
  return h.view.children(
    h.text
      .prop('accessibilityRole', 'header')
      .style(st.heading.text)
      .children('Why are you cancelling?'),
    h.view.style(st.reasons.view).children(
      BlockCancelFlowData.REASONS.map((r) => {
        const picked = r.id === model.reason;
        return Pressable(h, {
          onPress: BlockCancelFlowState.CancelMessage.PickedReason({ id: r.id }),
          props: { pressedStyle: { opacity: 0.8 } },
        })
          .key(r.id)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${r.title}. ${r.description}`)
          .prop('accessibilityState', { selected: picked })
          .style({
            ...st.reason.view,
            ...(picked && st.reasonOn.view),
            ...(picked && { backgroundColor: nativeColor(BlockCancelFlowData.PICKED_WASH) }),
          })
          .children(
            h.text.style(st.reasonName.text).children(r.title),
            h.text.style(st.reasonNote.text).children(r.description),
          );
      }),
    ),
    h.view
      .style(st.hint.view)
      .children(
        icon(h, { icon: Info, size: 14, color: h.reads.theme.fgMuted }),
        h.text.style(st.hintText.text).children('Nothing changes until the last step.'),
      ),
  );
};

const status = (h: H, title: string, body: string) => {
  const st = cancelStyles(h.reads.theme);
  return h.view
    .prop('accessibilityLiveRegion', 'polite')
    .style(st.status.view)
    .children(
      icon(h, { icon: CircleCheck, size: 20, color: h.reads.theme.successFg }),
      h.view
        .style(st.statusText.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(st.heading.text).children(title),
          h.text.style(st.statusBody.text).children(body),
        ),
    );
};

const offering = (h: H, r: Reason, model: CancelModel) => {
  const { theme } = h.reads;
  const st = cancelStyles(theme);
  const { offer } = r;
  return h.view.children(
    h.view
      .style(st.offerTitle.view)
      .children(
        icon(h, { icon: Tag, size: 16, color: theme.accent }),
        h.text.prop('accessibilityRole', 'header').style(st.heading.text).children(offer.title),
      ),
    offer.kind === 'note'
      ? h.view.style(st.note.view).children(
          h.text.style(st.noteLabel.text).children(offer.body),
          textarea(h)
            .prop('accessibilityLabel', 'What is missing')
            .prop('numberOfLines', 3)
            .value(model.note)
            .on('input', ({ value }: { readonly value: string }) =>
              BlockCancelFlowState.CancelMessage.EditedNote({ value }),
            ),
        )
      : h.text
          .style(st.offerBody.text)
          .children(BlockCancelFlowData.fill(offer.body, model.pauseMonths)),
    offer.kind === 'pause' &&
      h.view.style(st.pause.view).children(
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
      ),
    offer.price !== undefined &&
      h.text
        .style(st.price.text)
        .children(
          `${offer.price.label} `,
          h.text
            .style({ ...st.price.text, ...st.priceValue.text })
            .children(rollingNumber(h, { key: 'offer-price', text: offer.price.value })),
          ` ${offer.price.suffix}`,
        ),
    offer.kind === 'export' &&
      model.exported &&
      h.view
        .prop('accessibilityLiveRegion', 'polite')
        .style(st.exported.view)
        .children(
          icon(h, { icon: CircleCheck, size: 16, color: theme.successFg }),
          h.text.style(st.offerBody.text).children(offer.done),
        ),
  );
};

export const offerStep = (h: H, r: Reason, model: CancelModel) =>
  model.accepted
    ? status(h, 'Your plan is updated', BlockCancelFlowData.fill(r.offer.done, model.pauseMonths))
    : offering(h, r, model);

export const confirmStep = (h: H, model: CancelModel) => {
  const st = cancelStyles(h.reads.theme);
  return model.cancelled
    ? status(
        h,
        'Your plan is cancelled',
        'Your team keeps full access until Dec 1, 2026. We keep your data for 90 days after that.',
      )
    : h.view.children(
        h.text.prop('accessibilityRole', 'header').style(st.heading.text).children('Before you go'),
        h.view.style(st.list.view).children(
          BlockCancelFlowData.BEFORE_YOU_GO.map((line) =>
            h.view
              .key(line)
              .style(st.bullet.view)
              .children(
                h.text.style(st.item.text).children('•'),
                h.text.style({ ...st.item.text, ...st.bulletText.text }).children(line),
              ),
          ),
        ),
      );
};

const holdButton = (h: H, model: CancelModel, holdMs: number) => {
  const { theme } = h.reads;
  const buttons = button(theme);
  const st = cancelStyles(theme);
  const fade = model.holding
    ? Animation.timing({ duration: holdMs, easing: (t: number) => t })
    : Animation.timing({ duration: 180 });
  return Pressable(h, {
    onPressIn: BlockCancelFlowState.CancelMessage.HoldStarted(),
    onPressOut: BlockCancelFlowState.CancelMessage.HoldEnded(),
  })
    .key('hold')
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', BlockCancelFlowData.HOLD_NAME)
    .prop('accessibilityState', { busy: model.holding })
    .style({
      ...buttons.base.view,
      ...buttons.destructive.view,
      ...buttons.regular.view,
      overflow: 'hidden',
    })
    .children(
      h.view
        .prop('pointerEvents', 'none')
        .style({
          ...st.holdFill.view,
          right: 0,
          backgroundColor: nativeColor(BlockCancelFlowData.HOLD_FILL),
          transformOrigin: ['0%', '50%', 0],
        })
        .pipe(
          Animation.style(
            { transform: [{ scaleX: model.holding ? 1 : 0 }] },
            theme.reducedMotion === true ? Animation.immediate : fade,
          ),
        ),
      h.text
        .style({ ...buttons.base.text, ...buttons.destructive.text })
        .children('Hold to cancel plan'),
    );
};

export const footer = (h: H, model: CancelModel, holdMs = defaultCancelHoldMs) => {
  const st = cancelStyles(h.reads.theme);
  const reason = BlockCancelFlowData.reasonOf(model.reason);
  const left = model.cancelled
    ? h.view.key('left')
    : uiButton(h, {
        variant: 'ghost',
        label: 'Back',
        disabled: model.step === 0,
        onPress: BlockCancelFlowState.CancelMessage.WentBack(),
      }).key('back');
  let right;
  if (model.cancelled) {
    right = uiButton(h, {
      variant: 'secondary',
      label: 'Keep my plan',
      onPress: BlockCancelFlowState.CancelMessage.Restarted(),
    }).key('keep');
  } else if (model.step === 0) {
    right = uiButton(h, {
      disabled: model.reason === '',
      label: 'Continue',
      onPress: BlockCancelFlowState.CancelMessage.Continued(),
    }).key('continue');
  } else if (model.step === 1) {
    if (model.accepted) {
      right = uiButton(h, {
        variant: 'secondary',
        label: 'Done',
        onPress: BlockCancelFlowState.CancelMessage.Restarted(),
      }).key('done');
    } else {
      const kind = reason?.offer.kind;
      const accept =
        kind === 'export'
          ? uiButton(h, {
              label: reason?.offer.accept ?? 'Accept',
              onPress: BlockCancelFlowState.CancelMessage.Exported(),
            })
          : uiButton(h, {
              disabled: kind === 'note' && model.note.trim() === '',
              label: BlockCancelFlowData.fill(reason?.offer.accept ?? 'Accept', model.pauseMonths),
              onPress: BlockCancelFlowState.CancelMessage.AcceptedOffer(),
            });
      right = h.view
        .key('actions')
        .style(st.actions.view)
        .children(
          uiButton(h, {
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
  return h.view.style(st.footer.view).children(left, right);
};
