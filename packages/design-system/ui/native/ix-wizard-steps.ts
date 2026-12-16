import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxWizardStepsOptions } from '@repo/design-system/ui/ix-wizard-steps-options';
import * as IxWizardStepsState from '@repo/design-system/ui/ix-wizard-steps-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixWizardSteps as ixWizardStepsStyles } from '@repo/design-system/ui/native/styles/ix-wizard-steps';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { Check } from 'lucide';

const IxWizardStepsView = Native.component({
  ...IxWizardStepsState.ixWizardStepsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => {
    const internal = IxWizardStepsState.clampIxWizardIndex(
      $.props.defaultIndex ?? 0,
      $.props.steps.length,
    );
    const current = IxWizardStepsState.clampIxWizardIndex(
      $.props.index ?? internal,
      $.props.steps.length,
    );
    return {
      internal,
      furthest: current,
      focusSeq: 0,
      focusIntent: 'list' as const,
    };
  },
  update: {
    Went: ($, { target, intent }) => {
      const transition = IxWizardStepsState.stepIxWizardTransition($.props, $.model, target);
      if (transition === undefined) {
        return $.model;
      }
      const next = $.evolve({
        ...($.props.index === undefined ? { internal: transition.next } : {}),
        furthest: transition.nextFurthest,
        focusSeq: (n) => n + 1,
        focusIntent: intent,
      }).emit(
        IxWizardStepsState.ixWizardStepsEvents.ChangedIndex({
          index: transition.next,
          direction: transition.direction,
        }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    PressedKey: ($) => $.model,
    PressedNext: ($) => {
      const current = IxWizardStepsState.currentIxWizardIndex($.props, $.model);
      if (current >= $.props.steps.length - 1) {
        const done = $.emit(IxWizardStepsState.ixWizardStepsEvents.Completed());
        return $.reads.theme.reducedMotion ? done : done.viewTransition([LayoutAnimation.spring]);
      }
      const transition = IxWizardStepsState.stepIxWizardTransition($.props, $.model, current + 1);
      if (transition === undefined) {
        return $.model;
      }
      const next = $.evolve({
        ...($.props.index === undefined ? { internal: transition.next } : {}),
        furthest: transition.nextFurthest,
        focusSeq: (n) => n + 1,
        focusIntent: 'panel' as const,
      }).emit(
        IxWizardStepsState.ixWizardStepsEvents.ChangedIndex({
          index: transition.next,
          direction: transition.direction,
        }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const index = IxWizardStepsState.currentIxWizardIndex(p.props, model);
    const total = p.props.steps.length;
    const furthest = IxWizardStepsState.furthestIxWizardIndex(p.props, model);
    return {
      index,
      total,
      furthest,
      isFirst: index === 0,
      isLast: index === total - 1,
      complete: p.props.complete,
      tileButton: p.part('view', (view, i: number, stepLabel: string, selected: boolean) =>
        Pressable(
          { view },
          {
            onPress:
              i === index
                ? undefined
                : IxWizardStepsState.ixWizardStepsMessage.Went({ target: i, intent: 'list' }),
          },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', stepLabel)
          .prop('accessibilityState', { selected }),
      ),
      back: p.part('view', (view, label: string) =>
        Pressable(
          { view },
          {
            onPress: IxWizardStepsState.ixWizardStepsMessage.Went({
              target: index - 1,
              intent: 'panel',
            }),
          },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label),
      ),
      advance: p.part('view', (view, label: string) =>
        Pressable({ view }, { onPress: IxWizardStepsState.ixWizardStepsMessage.PressedNext() })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label),
      ),
    };
  },
});

export function ixWizardSteps<M, R = never>(
  h: ThemedH<M>,
  options: IxWizardStepsOptions<M, Exclude<View.Content<M, R>, View.Text>>,
) {
  const defaultIndex = options.defaultIndex ?? 0;
  const complete = options.complete ?? false;
  const height = options.height ?? 184;
  const backLabel = options.backLabel ?? 'Back';
  const nextLabel = options.nextLabel ?? 'Next';
  const finishLabel = options.finishLabel ?? 'Finish';
  const completeLabel = options.completeLabel ?? 'All set';
  const completeHint = options.completeHint ?? 'Step back to change anything';
  const label = options.label ?? 'Steps';
  const styles = ixWizardStepsStyles(h.reads.theme);

  const renderContent = (content: Exclude<View.Content<M, R>, View.Text> | string) =>
    typeof content === 'string' ? h.text.style(styles.panelBody.text).children(content) : content;

  return IxWizardStepsView(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      steps: options.steps.map((step) => ({ id: step.id, label: step.label })),
      ...(options.index === undefined ? {} : { index: options.index }),
      defaultIndex,
      complete,
    },
    onEmit: {
      ChangedIndex: ({ index, direction }) => options.onIndexChange?.(index, direction),
      Completed: () => options.onComplete?.(),
    },
    view: (wizard) => {
      const step = options.steps[wizard.index];
      if (step === undefined) {
        return h.view;
      }
      const position = wizard.complete
        ? completeLabel
        : `Step ${wizard.index + 1} of ${wizard.total}: ${step.label}`;
      const advanceLabel = wizard.isLast ? finishLabel : nextLabel;

      return h.view.style(styles.root.view).children(
        h.text.style(styles.title.text).children(wizard.complete ? completeLabel : step.label),
        h.view
          .prop('accessibilityLabel', label)
          .style(styles.rail.view)
          .children(
            options.steps.map((item, i) => {
              const done = wizard.complete || i < wizard.index;
              const here = !wizard.complete && i === wizard.index;
              const stepAria = `Step ${i + 1} of ${wizard.total}: ${item.label}`;

              const tile = h.view
                .style({
                  ...styles.tile.view,
                  ...(done && styles.tileDone.view),
                  ...(here && styles.tileCurrent.view),
                })
                .children(
                  done
                    ? icon(h, { icon: Check, size: 12, color: h.reads.theme.onAccent })
                    : h.text
                        .style({
                          ...styles.tile.text,
                          ...(here && styles.tileCurrent.text),
                        })
                        .children(String(i + 1)),
                );

              return h.view
                .key(item.id)
                .style({
                  ...styles.stepItem.view,
                  ...(i === wizard.total - 1 && styles.stepItemLast.view),
                })
                .children(
                  i <= wizard.furthest
                    ? wizard
                        .tileButton(h.view, i, stepAria, here)
                        .key('tile-button')
                        .style(styles.tileButton.view)
                        .children(tile)
                    : h.view
                        .key('tile-static')
                        .prop('accessible', true)
                        .prop('accessibilityLabel', stepAria)
                        .children(tile),
                  i < wizard.total - 1 &&
                    h.view.style(styles.connector.view).children(
                      h.view.style({
                        ...styles.connectorFill.view,
                        width: done ? '100%' : '0%',
                      }),
                    ),
                );
            }),
          ),
        h.view
          .prop('accessibilityLabel', position)
          .style({ ...styles.panel.view, height })
          .children(
            wizard.complete
              ? h.view
                  .style(styles.completeBox.view)
                  .children(
                    h.text.style(styles.completeTitle.text).children(completeLabel),
                    h.text.style(styles.completeHint.text).children(completeHint),
                  )
              : renderContent(step.content),
          ),
        h.view
          .style(styles.footer.view)
          .children(
            !wizard.isFirst &&
              wizard
                .back(h.view, backLabel)
                .key('back')
                .style(styles.backButton.view)
                .children(h.text.style(styles.backButton.text).children(backLabel)),
            !wizard.complete &&
              wizard
                .advance(h.view, advanceLabel)
                .key('advance')
                .style(styles.advanceButton.view)
                .children(h.text.style(styles.advanceButton.text).children(advanceLabel)),
          ),
      );
    },
  });
}
