import type { IxWizardStepsOptions } from '@repo/design-system/ui/ix-wizard-steps-options';
import * as IxWizardStepsState from '@repo/design-system/ui/ix-wizard-steps-state';
import { ixWizardSteps as ixWizardStepsStyles } from '@repo/design-system/ui/styles/ix-wizard-steps';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixNavStepsWeb } from '@repo/design-system/ui/web/internal/ix-nav-steps.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check } from 'lucide';

const handledKeys = new Set(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End']);

const wizardFocus = Mount.make(
  'IxWizardStepsFocus',
  { args: { seq: Schema.Number, intent: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let { seq } = args;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) {
            return;
          }
          ({ seq } = next);
          if (next.intent === 'list') {
            node.querySelector<HTMLButtonElement>('[data-ix-wizard-current="true"]')?.focus();
          } else {
            node.querySelector<HTMLElement>('[data-ix-wizard-panel]')?.focus({
              preventScroll: true,
            });
          }
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

const IxWizardStepsView = Html.component(IxWizardStepsState.ixWizardStepsSpec).make({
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
      return $.evolve({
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
    },
    PressedKey: ($, { key }) => {
      const target = IxWizardStepsState.nextIxWizardKeyTarget($.props, $.model, key);
      if (target === undefined) {
        return $.model;
      }
      const transition = IxWizardStepsState.stepIxWizardTransition($.props, $.model, target);
      if (transition === undefined) {
        return $.model;
      }
      return $.evolve({
        ...($.props.index === undefined ? { internal: transition.next } : {}),
        furthest: transition.nextFurthest,
        focusSeq: (n) => n + 1,
        focusIntent: 'list' as const,
      }).emit(
        IxWizardStepsState.ixWizardStepsEvents.ChangedIndex({
          index: transition.next,
          direction: transition.direction,
        }),
      );
    },
    PressedNext: ($) => {
      const current = IxWizardStepsState.currentIxWizardIndex($.props, $.model);
      if (current >= $.props.steps.length - 1) {
        return $.emit(IxWizardStepsState.ixWizardStepsEvents.Completed());
      }
      const transition = IxWizardStepsState.stepIxWizardTransition($.props, $.model, current + 1);
      if (transition === undefined) {
        return $.model;
      }
      return $.evolve({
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
      root: p.part('div', (element) =>
        element.onMount(wizardFocus({ seq: model.focusSeq, intent: model.focusIntent })),
      ),
      tileButton: p.part('button', (button, i: number) =>
        button
          .on('click', () =>
            i === index
              ? undefined
              : IxWizardStepsState.ixWizardStepsMessage.Went({ target: i, intent: 'list' }),
          )
          .on(
            'keydown',
            (event) =>
              handledKeys.has(event.key)
                ? IxWizardStepsState.ixWizardStepsMessage.PressedKey({ key: event.key })
                : undefined,
            { preventDefault: true },
          ),
      ),
      back: p.part('button', (button) =>
        button.on(
          'click',
          IxWizardStepsState.ixWizardStepsMessage.Went({ target: index - 1, intent: 'panel' }),
        ),
      ),
      advance: p.part('button', (button) =>
        button.on('click', IxWizardStepsState.ixWizardStepsMessage.PressedNext()),
      ),
    };
  },
});

export function ixWizardSteps<M, R = never>(
  h: Html.H<M>,
  options: IxWizardStepsOptions<M, View.Content<M, R>>,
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
        return h.div;
      }
      const position = wizard.complete
        ? completeLabel
        : `Step ${wizard.index + 1} of ${wizard.total}: ${step.label}`;

      return wizard
        .root(h.div.class(stylex.props(ixWizardStepsStyles.root).className, options.className))
        .children(
          h.p
            .attrs({ 'aria-live': 'polite' })
            .class(stylex.props(a11y.hidden).className)
            .children(position),
          h.span
            .attrs({ 'aria-hidden': 'true' })
            .class(stylex.props(ixWizardStepsStyles.title).className)
            .children(wizard.complete ? completeLabel : step.label),
          h.ol
            .attrs({ 'aria-label': label })
            .class(stylex.props(ixWizardStepsStyles.rail, ixNavStepsWeb.wizardRail).className)
            .children(
              options.steps.map((item, i) => {
                const done = wizard.complete || i < wizard.index;
                const here = !wizard.complete && i === wizard.index;
                const stepAria = `Step ${i + 1} of ${wizard.total}: ${item.label}`;

                const tile = h.span
                  .attrs({ 'aria-hidden': 'true' })
                  .class(
                    stylex.props(
                      ixWizardStepsStyles.tile,
                      ixNavStepsWeb.wizardTile,
                      done && ixWizardStepsStyles.tileDone,
                      here && ixWizardStepsStyles.tileCurrent,
                      !here && ixNavStepsWeb.wizardTileScaled,
                    ).className,
                  )
                  .children(done ? icon(h, { icon: Check, size: 12 }) : String(i + 1));

                return h.li
                  .key(item.id)
                  .class(
                    stylex.props(
                      ixWizardStepsStyles.stepItem,
                      i === wizard.total - 1 && ixWizardStepsStyles.stepItemLast,
                    ).className,
                  )
                  .children(
                    i <= wizard.furthest
                      ? wizard
                          .tileButton(
                            h.button
                              .key('tile-button')
                              .attrs({
                                type: 'button',
                                'data-ix-wizard-current': here ? 'true' : undefined,
                                tabindex: here ? '0' : '-1',
                                'aria-current': here ? 'step' : undefined,
                                'aria-label': stepAria,
                              })
                              .class(
                                stylex.props(
                                  ixWizardStepsStyles.tileButton,
                                  ixNavStepsWeb.wizardTileButton,
                                ).className,
                              ),
                            i,
                          )
                          .children(tile)
                      : h.span
                          .key('tile-static')
                          .children(
                            h.span.class(stylex.props(a11y.hidden).className).children(stepAria),
                            tile,
                          ),
                    i < wizard.total - 1 &&
                      h.span
                        .attrs({ 'aria-hidden': 'true' })
                        .class(stylex.props(ixWizardStepsStyles.connector).className)
                        .children(
                          h.span
                            .class(
                              stylex.props(
                                ixWizardStepsStyles.connectorFill,
                                ixNavStepsWeb.wizardConnectorFill,
                              ).className,
                            )
                            .style({ transform: `scaleX(${done ? 1 : 0})` }),
                        ),
                  );
              }),
            ),
          h.div
            .attrs({
              tabindex: '-1',
              role: 'group',
              'aria-label': position,
              'data-ix-wizard-panel': '',
            })
            .style({ height: `${height}px` })
            .class(stylex.props(ixWizardStepsStyles.panel, ixNavStepsWeb.wizardPanel).className)
            .children(
              wizard.complete
                ? h.div
                    .class(stylex.props(ixWizardStepsStyles.completeBox).className)
                    .children(
                      h.p
                        .class(stylex.props(ixWizardStepsStyles.completeTitle).className)
                        .children(completeLabel),
                      h.p
                        .class(stylex.props(ixWizardStepsStyles.completeHint).className)
                        .children(completeHint),
                    )
                : h.div
                    .class(stylex.props(ixWizardStepsStyles.panelBody).className)
                    .children(step.content),
            ),
          h.div.class(stylex.props(ixWizardStepsStyles.footer).className).children(
            !wizard.isFirst &&
              wizard
                .back(
                  h.button
                    .key('back')
                    .attrs({ type: 'button' })
                    .class(
                      stylex.props(ixWizardStepsStyles.backButton, ixNavStepsWeb.wizardBackButton)
                        .className,
                    ),
                )
                .children(backLabel),
            !wizard.complete &&
              wizard
                .advance(
                  h.button
                    .key('advance')
                    .attrs({
                      type: 'button',
                      'aria-label': wizard.isLast ? finishLabel : nextLabel,
                    })
                    .class(
                      stylex.props(
                        ixWizardStepsStyles.advanceButton,
                        ixNavStepsWeb.wizardAdvanceButton,
                      ).className,
                    ),
                )
                .children(wizard.isLast ? finishLabel : nextLabel),
          ),
        );
    },
  });
}
