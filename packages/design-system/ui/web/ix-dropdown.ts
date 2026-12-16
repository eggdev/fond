import type { IxDropdownOptions } from '@repo/design-system/ui/ix-dropdown-options';
import * as IxDropdownState from '@repo/design-system/ui/ix-dropdown-state';
import { ixDropdown as styles } from '@repo/design-system/ui/styles/ix-dropdown';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixPopupsWeb as web } from '@repo/design-system/ui/web/internal/ix-popups.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown } from 'lucide';

const dropdownEffectArgs = {
  open: Schema.Boolean,
  active: Schema.Number,
  viaKey: Schema.Boolean,
  triggerSeq: Schema.Number,
};

const sender =
  (queue: Queue.Queue<typeof IxDropdownState.ixDropdownMessage.Type, Cause.Done>) =>
  (message: typeof IxDropdownState.ixDropdownMessage.Type) =>
    Queue.offerUnsafe(queue, message);

/**
 * Manages focus transfer to the listbox on open and back to the trigger on
 * close, scrolls keyboard-highlighted options into view, and closes on outside
 * pointerdown or window blur.
 */
const IxDropdownEffects = Mount.makeStream(
  'IxDropdownEffects',
  { args: dropdownEffectArgs },
  (node: unknown, first, changes) =>
    Stream.callback<typeof IxDropdownState.ixDropdownMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const send = sender(queue);
        const trigger = () =>
          node.firstElementChild instanceof HTMLElement ? node.firstElementChild : null;
        const list = () => node.querySelector<HTMLElement>('[role="listbox"]');
        let undoDismiss: (() => void) | undefined;

        const apply = (prev: typeof first | undefined, next: typeof first) => {
          const openChanged = prev === undefined || prev.open !== next.open;
          if (openChanged) {
            undoDismiss?.();
            undoDismiss = undefined;
            if (next.open) {
              list()?.focus();
              const onPointerDown = (event: PointerEvent) => {
                if (!(event.target instanceof Node && node.contains(event.target))) {
                  send(IxDropdownState.ixDropdownMessage.CloseRequested({ restore: false }));
                }
              };
              const onWindowBlur = () =>
                send(IxDropdownState.ixDropdownMessage.CloseRequested({ restore: false }));
              document.addEventListener('pointerdown', onPointerDown, true);
              window.addEventListener('blur', onWindowBlur);
              undoDismiss = () => {
                document.removeEventListener('pointerdown', onPointerDown, true);
                window.removeEventListener('blur', onWindowBlur);
              };
            }
          }
          if (prev !== undefined && prev.triggerSeq !== next.triggerSeq) {
            trigger()?.focus();
          }
          if (
            (openChanged || (prev !== undefined && prev.active !== next.active)) &&
            next.open &&
            next.active >= 0 &&
            next.viaKey
          ) {
            const options = node.querySelectorAll<HTMLElement>('[role="option"]');
            options[next.active]?.scrollIntoView({ block: 'nearest' });
            send(IxDropdownState.ixDropdownMessage.Scrolled());
          }
        };

        let last = first;
        yield* Effect.acquireRelease(
          Effect.sync(() => apply(undefined, first)),
          () =>
            Effect.sync(() => {
              undoDismiss?.();
              undoDismiss = undefined;
            }),
        );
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

const Control = Html.component(IxDropdownState.ixDropdownSpec).make({
  ...IxDropdownState.ixDropdownState,
  parts: (p, model) => {
    const selected = p.props.value === undefined ? model.internal : p.props.value;
    const selectedIndex = p.props.items.findIndex((item) => item.value === selected);
    return {
      open: model.open,
      active: model.active,
      selectedIndex,
      selectedItem: selectedIndex === -1 ? undefined : p.props.items[selectedIndex],
      root: p.part('div', (div) =>
        div.onMount(
          IxDropdownEffects({
            open: model.open,
            active: model.active,
            viaKey: model.viaKey,
            triggerSeq: model.triggerSeq,
          }),
        ),
      ),
      trigger: p.part('button', (button) =>
        button
          .on('click', IxDropdownState.ixDropdownMessage.TriggerClicked())
          .on(
            'keydown',
            ({ key }) =>
              key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' '
                ? IxDropdownState.ixDropdownMessage.TriggerKey({ key })
                : undefined,
            { preventDefault: true },
          ),
      ),
      list: p.part('ul', (ul) =>
        ul.on(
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
            (key.length === 1 && !meta && !ctrl && !alt)
              ? IxDropdownState.ixDropdownMessage.ListKey({ key })
              : undefined,
          { preventDefault: true },
        ),
      ),
      item: p.part('li', (li, index: number) =>
        li
          .on('pointermove', IxDropdownState.ixDropdownMessage.Hovered({ index }))
          .on('click', IxDropdownState.ixDropdownMessage.Selected({ index })),
      ),
    };
  },
});

/**
 * A select-style dropdown menu with arrow-key navigation, Home/End,
 * typeahead search, disabled items, and outside/Escape dismissal.
 */
export function ixDropdown<M>(h: Html.H<M>, options: IxDropdownOptions<M>) {
  const uid = h.id('ix-dropdown', options.key);
  const listId = `${uid}-list`;
  const label = options.label ?? 'Options';
  const placeholder = options.placeholder ?? 'Select an option';
  const emptyLabel = options.emptyLabel ?? 'Nothing to choose';
  const disabled = options.disabled === true;
  return Control(h, {
    key: options.key,
    props: {
      items: options.items.map((item) => ({
        value: item.value,
        label: item.label,
        hint: item.hint,
        disabled: item.disabled,
      })),
      value: options.value,
      defaultValue: options.defaultValue,
      disabled,
    },
    onEmit: { ValueChanged: ({ value }) => options.onChange?.(value) },
    view: (parts) =>
      parts
        .root(
          h.div
            .attr('data-open', String(parts.open))
            .class(stylex.props(styles.root, web.inlineRoot).className, options.className),
        )
        .children(
          parts
            .trigger(
              h.button
                .attrs({
                  type: 'button',
                  disabled: disabled ? '' : undefined,
                  'aria-haspopup': 'listbox',
                  'aria-expanded': `${parts.open}`,
                  'aria-controls': parts.open ? listId : undefined,
                  'data-state': parts.open ? 'open' : 'closed',
                })
                .class(
                  stylex.props(
                    styles.trigger,
                    web.triggerInteractive,
                    parts.open && styles.triggerOpen,
                    disabled && styles.triggerDisabled,
                  ).className,
                ),
            )
            .children(
              h.span
                .class(stylex.props(web.srOnly).className)
                .children(
                  `${label}: ${parts.selectedItem ? parts.selectedItem.label : placeholder}`,
                ),
              h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(styles.triggerLabel).className)
                .children(label),
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(web.dropdownChevron, parts.open && web.dropdownChevronOpen)
                    .className,
                )
                .children(icon(h, { icon: ChevronDown, size: 14 })),
            ),
          parts.open &&
            h.div
              .key('menu')
              .class(stylex.props(styles.menu, web.dropdownMenu).className)
              .children(
                parts
                  .list(
                    h.ul
                      .attrs({
                        id: listId,
                        role: 'listbox',
                        tabindex: '-1',
                        'aria-activedescendant':
                          parts.active >= 0 ? `${uid}-opt-${parts.active}` : undefined,
                        'aria-label': label,
                      })
                      .class(stylex.props(styles.list, web.dropdownList).className),
                  )
                  .children(
                    ...options.items.map((item, index) => {
                      const isActive = index === parts.active && !item.disabled;
                      const picked = index === parts.selectedIndex;
                      return parts
                        .item(
                          h.li
                            .key(item.value)
                            .attrs({
                              id: `${uid}-opt-${index}`,
                              role: 'option',
                              'aria-selected': `${picked}`,
                              'aria-disabled': item.disabled ? 'true' : undefined,
                              'data-active': isActive ? 'true' : undefined,
                            })
                            .class(
                              stylex.props(
                                styles.option,
                                web.dropdownOption,
                                isActive && styles.optionActive,
                                item.disabled && styles.optionDisabled,
                              ).className,
                            ),
                          index,
                        )
                        .children(
                          h.span
                            .class(stylex.props(styles.optionBody).className)
                            .children(
                              h.span
                                .class(stylex.props(styles.optionLabel).className)
                                .children(item.label),
                              item.hint &&
                                h.span
                                  .class(stylex.props(styles.optionHint).className)
                                  .children(item.hint),
                            ),
                          h.span
                            .attr('aria-hidden', 'true')
                            .class(stylex.props(web.dropdownCheck).className)
                            .children(picked && icon(h, { icon: Check, size: 14 })),
                        );
                    }),
                    options.items.length === 0 &&
                      h.li
                        .key('empty')
                        .attr('role', 'presentation')
                        .class(stylex.props(styles.empty).className)
                        .children(emptyLabel),
                  ),
              ),
        ),
  });
}
