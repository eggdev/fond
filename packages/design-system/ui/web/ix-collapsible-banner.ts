import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import type { IxCollapsibleBannerOptions } from '@repo/design-system/ui/ix-collapsible-banner-options';
import * as IxCollapsibleBannerState from '@repo/design-system/ui/ix-collapsible-banner-state';
import { ixCollapsibleBanner as ixCollapsibleBannerStyles } from '@repo/design-system/ui/styles/ix-collapsible-banner';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixDisclosureWeb } from '@repo/design-system/ui/web/internal/ix-disclosure.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const escapeFold = Mount.makeStream(
  'IxBannerEscapeFold',
  { args: { open: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof IxCollapsibleBannerState.ixCollapsibleBannerMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          let isOpen = args.open;
          const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || !isOpen) {
              return;
            }
            event.stopPropagation();
            Queue.offerUnsafe(queue, IxCollapsibleBannerState.ixCollapsibleBannerMessage.Folded());
          };
          node.addEventListener('keydown', onKeyDown);
          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                isOpen = next.open;
              }),
            ),
          );
          return () => node.removeEventListener('keydown', onKeyDown);
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxBannerControl = Html.component(IxCollapsibleBannerState.ixCollapsibleBannerSpec).make({
  init: ($) => ({ internal: $.props.defaultState }),
  update: {
    Toggled: ($) => {
      const current = IxCollapsibleBannerState.currentIxBannerState($.props, $.model);
      const next = IxCollapsibleBannerState.nextIxBannerToggleState(current);
      return ($.props.state === undefined ? $.evolve({ internal: next }) : $).emit(
        IxCollapsibleBannerState.ixCollapsibleBannerEvents.StateChanged({ state: next }),
      );
    },
    Folded: ($) =>
      ($.props.state === undefined ? $.evolve({ internal: 'folded' as const }) : $).emit(
        IxCollapsibleBannerState.ixCollapsibleBannerEvents.StateChanged({ state: 'folded' }),
      ),
    Dismissed: ($) =>
      ($.props.state === undefined ? $.evolve({ internal: 'dismissed' as const }) : $)
        .emit(
          IxCollapsibleBannerState.ixCollapsibleBannerEvents.StateChanged({ state: 'dismissed' }),
        )
        .emit(IxCollapsibleBannerState.ixCollapsibleBannerEvents.Dismissed()),
  },
  parts: (p, model) => {
    const state = IxCollapsibleBannerState.currentIxBannerState(p.props, model);
    return {
      state,
      titleId: p.id('title'),
      bodyId: p.id('body'),
      toggle: p.part('button', (button) =>
        button
          .on('click', IxCollapsibleBannerState.ixCollapsibleBannerMessage.Toggled())
          .onMount(escapeFold({ open: state === 'open' })),
      ),
      dismiss: p.part('button', (button) =>
        button.on('click', IxCollapsibleBannerState.ixCollapsibleBannerMessage.Dismissed()),
      ),
    };
  },
});

export function ixCollapsibleBanner<M, R = never>(
  h: Html.H<M>,
  options: IxCollapsibleBannerOptions<M, View.Content<M, R>>,
) {
  const dismissible = options.dismissible ?? true;
  const dismissLabel = options.dismissLabel ?? 'Dismiss notice';
  const dismissedMessage = options.dismissedMessage ?? 'Notice dismissed.';
  const hasBody = Boolean(options.description || options.children || options.action);

  return IxBannerControl(h, {
    key: options.key,
    props: {
      ...(options.state === undefined ? {} : { state: options.state }),
      defaultState: options.defaultState ?? 'open',
    },
    onEmit: {
      StateChanged: ({ state }) => options.onStateChange?.(state),
      Dismissed: () => options.onDismiss?.(),
    },
    view: (parts) => {
      const open = parts.state === 'open';
      const dismissed = parts.state === 'dismissed';
      const titleNode = h.span
        .id(parts.titleId)
        .class(stylex.props(ixCollapsibleBannerStyles.title, ixDisclosureWeb.truncate).className)
        .children(options.title);

      return h.div.children(
        h.div
          .attrs({
            'aria-hidden': dismissed ? 'true' : undefined,
            inert: dismissed ? '' : undefined,
            'data-state': parts.state,
          })
          .class(
            stylex.props(
              ixDisclosureWeb.bannerShell,
              dismissed && ixDisclosureWeb.bannerShellDismissed,
            ).className,
          )
          .children(
            h.div.class(stylex.props(ixDisclosureWeb.collapseClip).className).children(
              h.div
                .attrs({ role: 'region', 'aria-labelledby': parts.titleId })
                .class(
                  stylex.props(ixCollapsibleBannerStyles.card, ixDisclosureWeb.cardShadow)
                    .className,
                  options.className,
                )
                .children(
                  h.div.class(stylex.props(ixCollapsibleBannerStyles.header).className).children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(stylex.props(ixCollapsibleBannerStyles.iconBadge).className)
                      .children(
                        options.icon ??
                          icon(h, {
                            icon: IxCollapsibleBannerState.ixBannerNoticeIcon,
                            size: 15,
                            strokeWidth: 1.75,
                          }),
                      ),
                    hasBody
                      ? parts
                          .toggle(
                            h.button
                              .attrs({
                                type: 'button',
                                'aria-expanded': `${open}`,
                                'aria-controls': parts.bodyId,
                              })
                              .class(
                                stylex.props(
                                  ixCollapsibleBannerStyles.toggle,
                                  ixDisclosureWeb.interactive,
                                  ixDisclosureWeb.bannerToggle,
                                ).className,
                              ),
                          )
                          .children(
                            titleNode,
                            h.span
                              .attr('aria-hidden', 'true')
                              .class(
                                stylex.props(
                                  ixCollapsibleBannerStyles.caret,
                                  ixDisclosureWeb.chevron,
                                  open && ixDisclosureWeb.chevronOpen,
                                ).className,
                              )
                              .children(
                                icon(h, {
                                  icon: DisclosureState.disclosureChevron,
                                  size: 14,
                                  strokeWidth: 1.75,
                                }),
                              ),
                          )
                      : titleNode,
                    dismissible &&
                      parts
                        .dismiss(
                          h.button
                            .attrs({ type: 'button', 'aria-label': dismissLabel })
                            .class(
                              stylex.props(
                                ixCollapsibleBannerStyles.dismiss,
                                ixDisclosureWeb.interactive,
                                ixDisclosureWeb.bannerDismiss,
                              ).className,
                            ),
                        )
                        .children(
                          icon(h, {
                            icon: IxCollapsibleBannerState.ixBannerCloseIcon,
                            size: 13,
                            strokeWidth: 1.75,
                          }),
                        ),
                  ),
                  hasBody &&
                    h.div
                      .id(parts.bodyId)
                      .attrs({
                        'aria-hidden': open ? undefined : 'true',
                        inert: open ? undefined : '',
                      })
                      .class(
                        stylex.props(
                          ixDisclosureWeb.collapseGrid,
                          open && ixDisclosureWeb.collapseGridOpen,
                        ).className,
                      )
                      .children(
                        h.div
                          .class(stylex.props(ixDisclosureWeb.collapseClip).className)
                          .children(
                            h.div
                              .class(
                                stylex.props(
                                  ixCollapsibleBannerStyles.bodyInner,
                                  ixDisclosureWeb.bannerNudge,
                                  open && ixDisclosureWeb.bannerNudgeOpen,
                                ).className,
                              )
                              .children(
                                options.description !== undefined &&
                                  h.p
                                    .class(
                                      stylex.props(ixCollapsibleBannerStyles.description).className,
                                    )
                                    .children(options.description),
                                options.children ?? null,
                                options.action !== undefined &&
                                  h.div
                                    .class(stylex.props(ixCollapsibleBannerStyles.action).className)
                                    .children(options.action),
                              ),
                          ),
                      ),
                ),
            ),
          ),
        h.span
          .attrs({ role: 'status', 'aria-live': 'polite' })
          .class(stylex.props(ixDisclosureWeb.srOnly).className)
          .children(dismissed ? dismissedMessage : ''),
      );
    },
  });
}
