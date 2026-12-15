import type { IxContextMenuOptions } from '@repo/design-system/ui/ix-context-menu-options';
import * as IxContextMenuState from '@repo/design-system/ui/ix-context-menu-state';
import { ixContextMenu as styles } from '@repo/design-system/ui/styles/ix-context-menu';
import { ixNavOverlaysWeb as web } from '@repo/design-system/ui/web/internal/ix-nav-overlays.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const HOLD_DURATION_MS = 460;
const MOVE_TOLERANCE_PX = 8;

const contextMenuEffectArgs = {
  open: Schema.Boolean,
  disabled: Schema.Boolean,
  active: Schema.Number,
  triggerSeq: Schema.Number,
};

const ContextMenuEffects = Mount.makeStream(
  'IxContextMenuEffects',
  { args: contextMenuEffectArgs },
  (node: unknown, first, changes) =>
    Stream.callback<typeof IxContextMenuState.ixContextMenuMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const trigger = () =>
          node.firstElementChild instanceof HTMLElement ? node.firstElementChild : null;
        const menu = () => node.querySelector<HTMLElement>('[role="menu"]');
        let current = first;
        let holdTimer: ReturnType<typeof setTimeout> | null = null;
        let holdOrigin: { readonly x: number; readonly y: number } | null = null;
        let undoDismiss: (() => void) | undefined;

        const clearHold = () => {
          if (holdTimer !== null) {
            clearTimeout(holdTimer);
            holdTimer = null;
          }
          holdOrigin = null;
        };

        const onTriggerPointerDown = (event: PointerEvent) => {
          if (current.disabled || event.pointerType !== 'touch') {
            return;
          }
          clearHold();
          const origin = { x: event.clientX, y: event.clientY };
          holdOrigin = origin;
          holdTimer = setTimeout(() => {
            holdTimer = null;
            holdOrigin = null;
            Queue.offerUnsafe(
              queue,
              IxContextMenuState.ixContextMenuMessage.OpenRequested({
                x: origin.x,
                y: origin.y,
                viewportWidth: node.ownerDocument.documentElement.clientWidth || 1024,
                viewportHeight: node.ownerDocument.documentElement.clientHeight || 768,
                keyboard: false,
              }),
            );
          }, HOLD_DURATION_MS);
        };

        const onTriggerPointerMove = (event: PointerEvent) => {
          if (holdOrigin === null) {
            return;
          }
          if (
            Math.hypot(event.clientX - holdOrigin.x, event.clientY - holdOrigin.y) >
            MOVE_TOLERANCE_PX
          ) {
            clearHold();
          }
        };

        const apply = (prev: typeof first | undefined, next: typeof first) => {
          current = next;
          const openChanged = prev === undefined || prev.open !== next.open;
          if (openChanged) {
            undoDismiss?.();
            undoDismiss = undefined;
            if (next.open) {
              menu()?.focus();
              const onPointerDown = (event: PointerEvent) => {
                if (!(event.target instanceof Node && menu()?.contains(event.target))) {
                  Queue.offerUnsafe(
                    queue,
                    IxContextMenuState.ixContextMenuMessage.CloseRequested({ restore: false }),
                  );
                }
              };
              const onClose = () =>
                Queue.offerUnsafe(
                  queue,
                  IxContextMenuState.ixContextMenuMessage.CloseRequested({ restore: false }),
                );
              const ac = new AbortController();
              document.addEventListener('pointerdown', onPointerDown, {
                capture: true,
                signal: ac.signal,
              });
              window.addEventListener('scroll', onClose, {
                capture: true,
                passive: true,
                signal: ac.signal,
              });
              window.addEventListener('resize', onClose, { signal: ac.signal });
              window.addEventListener('blur', onClose, { signal: ac.signal });
              undoDismiss = () => ac.abort();
            }
          }
          if (prev !== undefined && prev.triggerSeq !== next.triggerSeq) {
            trigger()?.focus();
          }
        };

        const triggerEl = trigger();
        const triggerAbort = new AbortController();
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const sig = { signal: triggerAbort.signal };
            triggerEl?.addEventListener('pointerdown', onTriggerPointerDown, sig);
            triggerEl?.addEventListener('pointermove', onTriggerPointerMove, sig);
            triggerEl?.addEventListener('pointerup', clearHold, sig);
            triggerEl?.addEventListener('pointercancel', clearHold, sig);
            apply(undefined, first);
          }),
          () =>
            Effect.sync(() => {
              clearHold();
              undoDismiss?.();
              undoDismiss = undefined;
              triggerAbort.abort();
            }),
        );

        let last = first;
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              const previous = last;
              last = next;
              apply(previous, next);
            }),
          ),
        );
      }),
    ),
);

function viewportSize() {
  const doc = typeof document === 'undefined' ? undefined : document.documentElement;
  return { width: doc?.clientWidth || 1024, height: doc?.clientHeight || 768 };
}

function triggerOrigin(triggerId: string): { readonly x: number; readonly y: number } {
  if (typeof document === 'undefined') {
    return { x: 16, y: 16 };
  }
  const rect = document.querySelector<HTMLElement>(`[id="${triggerId}"]`)?.getBoundingClientRect();
  return rect !== undefined && (rect.width > 0 || rect.height > 0)
    ? { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) }
    : { x: 16, y: 16 };
}

const Control = Html.component(IxContextMenuState.ixContextMenuSpec).make({
  ...IxContextMenuState.ixContextMenuState,
  parts: (p, model) => ({
    open: model.open,
    active: model.active,
    placement: model.placement,
    root: p.part('div', (div) =>
      div.onMount(
        ContextMenuEffects({
          open: model.open,
          disabled: p.props.disabled,
          active: model.active,
          triggerSeq: model.triggerSeq,
        }),
      ),
    ),
    trigger: p.part('div', (div, triggerId: string) =>
      div
        .on(
          'contextmenu',
          ({ x, y }) => {
            if (p.props.disabled) {
              return;
            }
            const vp = viewportSize();
            const origin = x > 0 || y > 0 ? { x, y } : triggerOrigin(triggerId);
            return IxContextMenuState.ixContextMenuMessage.OpenRequested({
              x: origin.x,
              y: origin.y,
              viewportWidth: vp.width,
              viewportHeight: vp.height,
              keyboard: false,
            });
          },
          { preventDefault: true },
        )
        .on(
          'keydown',
          ({ key, shift }) => {
            if (p.props.disabled || model.open) {
              return;
            }
            const wants = key === 'ContextMenu' || (shift && key === 'F10') || key === 'Enter';
            if (!wants) {
              return;
            }
            const vp = viewportSize();
            const origin = triggerOrigin(triggerId);
            return IxContextMenuState.ixContextMenuMessage.OpenRequested({
              x: origin.x,
              y: origin.y,
              viewportWidth: vp.width,
              viewportHeight: vp.height,
              keyboard: true,
            });
          },
          { preventDefault: true },
        ),
    ),
    menu: p.part('div', (div) =>
      div.on(
        'keydown',
        ({ key, ctrl, alt, meta }) =>
          key === 'ArrowDown' ||
          key === 'ArrowUp' ||
          key === 'Home' ||
          key === 'End' ||
          key === 'Enter' ||
          key === ' ' ||
          key === 'Escape' ||
          key === 'Tab' ||
          (key.length === 1 && !ctrl && !alt && !meta)
            ? IxContextMenuState.ixContextMenuMessage.KeyPressed({ key })
            : undefined,
        { preventDefault: true },
      ),
    ),
    item: p.part('button', (button, index: number) =>
      button
        .on('pointermove', IxContextMenuState.ixContextMenuMessage.Hovered({ index }))
        .on('click', IxContextMenuState.ixContextMenuMessage.Selected({ index })),
    ),
  }),
});

/**
 * A context menu opened by right-click, touch long-press, or Shift+F10 / ContextMenu key,
 * with arrow/Home/End/typeahead navigation and Escape / outside dismissal.
 */
export function ixContextMenu<M, R = never>(
  h: Html.H<M>,
  options: IxContextMenuOptions<M, View.Content<M, R>>,
) {
  const uid = h.id('ix-context-menu', options.key);
  const triggerId = `${uid}-trigger`;
  const menuId = `${uid}-menu`;
  const hintId = `${uid}-hint`;
  const label = options.label ?? 'Context menu';
  const disabled = options.disabled === true;
  return Control(h, {
    key: options.key,
    props: {
      items: options.items.map((item) =>
        item.type === 'separator'
          ? { id: item.id, separator: true, label: '', disabled: false }
          : {
              id: item.id,
              separator: false,
              label: item.label,
              disabled: item.disabled === true,
            },
      ),
      width: options.width ?? 224,
      disabled,
    },
    onEmit: {
      ItemSelected: ({ id }) => {
        const match = options.items.find((item) => item.id === id);
        return match === undefined || match.type === 'separator' ? undefined : match.onSelect?.(id);
      },
      Selected: ({ id }) => options.onSelect?.(id),
    },
    view: (parts) =>
      parts.root(h.div.class(stylex.props(web.contents).className)).children(
        parts
          .trigger(
            h.div
              .attrs({
                id: triggerId,
                role: 'button',
                tabindex: disabled ? '-1' : '0',
                'aria-haspopup': 'menu',
                'aria-expanded': `${parts.open}`,
                'aria-controls': parts.open ? menuId : undefined,
                'aria-describedby': hintId,
                'aria-disabled': disabled ? 'true' : undefined,
                'data-state': parts.open ? 'open' : 'closed',
              })
              .class(
                stylex.props(styles.trigger, web.contextTrigger, disabled && styles.triggerDisabled)
                  .className,
                options.className,
              ),
            triggerId,
          )
          .children(
            options.children,
            h.span
              .attr('id', hintId)
              .class(stylex.props(web.srOnly).className)
              .children('Right-click, or press Shift plus F10, for options'),
          ),
        parts.open &&
          parts.placement !== null &&
          parts
            .menu(
              h.div
                .key(menuId)
                .attrs({
                  id: menuId,
                  role: 'menu',
                  tabindex: '-1',
                  'aria-orientation': 'vertical',
                  'aria-label': label,
                })
                .class(stylex.props(styles.menu, web.contextMenu).className)
                .style({
                  left: `${parts.placement.left}px`,
                  top: `${parts.placement.top}px`,
                  width: `${parts.placement.width}px`,
                  maxHeight: `${parts.placement.maxHeight}px`,
                }),
            )
            .children(
              ...options.items.map((item, index) => {
                if (item.type === 'separator') {
                  return h.div
                    .key(item.id)
                    .attr('role', 'separator')
                    .class(stylex.props(styles.separatorWrap).className)
                    .children(h.div.class(stylex.props(styles.separator).className));
                }
                const isActive = parts.active === index && !item.disabled;
                return parts
                  .item(
                    h.button
                      .key(item.id)
                      .attrs({
                        type: 'button',
                        role: 'menuitem',
                        tabindex: '-1',
                        'aria-disabled': item.disabled ? 'true' : undefined,
                        'data-active': isActive ? 'true' : undefined,
                      })
                      .class(
                        stylex.props(
                          styles.item,
                          web.contextItem,
                          isActive && styles.itemActive,
                          item.disabled && styles.itemDisabled,
                        ).className,
                      ),
                    index,
                  )
                  .children(
                    h.span
                      .class(
                        stylex.props(
                          styles.itemLabel,
                          web.truncate,
                          item.disabled && styles.itemLabelDisabled,
                        ).className,
                      )
                      .children(item.label),
                    item.shortcut &&
                      h.span
                        .attr('aria-hidden', 'true')
                        .class(stylex.props(styles.shortcut).className)
                        .children(item.shortcut),
                  );
              }),
            ),
      ),
  });
}
