import type { IxCommandPaletteOptions } from '@repo/design-system/ui/ix-command-palette-options';
import * as IxCommandPaletteState from '@repo/design-system/ui/ix-command-palette-state';
import { ixCommandPalette as styles } from '@repo/design-system/ui/styles/ix-command-palette';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixNavOverlaysWeb as web } from '@repo/design-system/ui/web/internal/ix-nav-overlays.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Search } from 'lucide';

const paletteEffectArgs = {
  open: Schema.Boolean,
  autoFocus: Schema.Boolean,
  overlaid: Schema.Boolean,
};

const focusableSelector = 'input, button, select, textarea, a[href], [tabindex]';

/** The overlay is modal: Tab cycles inside it, and Escape closes it from any control in it. */
function trapFocus(
  node: HTMLElement,
  event: KeyboardEvent,
  dismiss: () => void,
  field: HTMLElement | null,
) {
  if (event.key === 'Escape' && event.target !== field) {
    event.preventDefault();
    dismiss();
    return;
  }
  if (event.key !== 'Tab') {
    return;
  }
  const tabbable = [...node.querySelectorAll<HTMLElement>(focusableSelector)].filter(
    (candidate) => candidate.tabIndex >= 0 && !candidate.hasAttribute('disabled'),
  );
  const first = tabbable[0];
  const last = tabbable.at(-1);
  const active = node.ownerDocument.activeElement;
  if (first === undefined || last === undefined) {
    event.preventDefault();
    return;
  }
  if (event.shiftKey ? active === first || !node.contains(active) : active === last) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (!node.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

const CommandPaletteEffects = Mount.makeStream(
  'IxCommandPaletteEffects',
  { args: paletteEffectArgs },
  (node: unknown, first, changes) =>
    Stream.callback<typeof IxCommandPaletteState.ixCommandPaletteMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const focusInput = () => {
          node.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus();
        };
        if (first.overlaid) {
          const previous = node.ownerDocument.activeElement;
          const onKeyDown = (event: KeyboardEvent) =>
            trapFocus(
              node,
              event,
              () =>
                Queue.offerUnsafe(queue, IxCommandPaletteState.ixCommandPaletteMessage.Dismissed()),
              node.querySelector<HTMLInputElement>('input[role="combobox"]'),
            );
          node.addEventListener('keydown', onKeyDown);
          yield* Effect.addFinalizer(() =>
            Effect.sync(() => {
              node.removeEventListener('keydown', onKeyDown);
              if (previous instanceof HTMLElement && previous.isConnected) {
                previous.focus();
              }
            }),
          );
        }

        const apply = (prev: typeof first | undefined, next: typeof first) => {
          const opened = (prev === undefined || !prev.open) && next.open;
          const closed = prev !== undefined && prev.open && !next.open;
          if (opened && next.autoFocus) {
            focusInput();
          }
          if (closed) {
            Queue.offerUnsafe(queue, IxCommandPaletteState.ixCommandPaletteMessage.Reset());
          }
        };

        let last = first;
        apply(undefined, first);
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

const Control = Html.component(IxCommandPaletteState.ixCommandPaletteSpec).make({
  ...IxCommandPaletteState.ixCommandPaletteState,
  parts: (p, model) => {
    const results = IxCommandPaletteState.rankCommandItems(p.props.items, model.query);
    const activeId = IxCommandPaletteState.resolveActiveCommandId(results, model.pinnedId);
    return {
      open: p.props.open,
      query: model.query,
      results,
      activeId,
      surface: p.part('div', (div, autoFocus: boolean) =>
        div.onMount(
          CommandPaletteEffects({ open: p.props.open, autoFocus, overlaid: p.props.overlaid }),
        ),
      ),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) =>
            IxCommandPaletteState.ixCommandPaletteMessage.QueryChanged({ value }),
          )
          .on(
            'keydown',
            ({ key }): typeof IxCommandPaletteState.ixCommandPaletteMessage.Type | undefined => {
              if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
                return IxCommandPaletteState.ixCommandPaletteMessage.Moved({ key });
              }
              if (key === 'Enter') {
                return IxCommandPaletteState.ixCommandPaletteMessage.ConfirmActive();
              }
              return key === 'Escape'
                ? IxCommandPaletteState.ixCommandPaletteMessage.Dismissed()
                : undefined;
            },
            { preventDefault: true },
          ),
      ),
      option: p.part('li', (li, id: string) =>
        li
          .on('pointermove', IxCommandPaletteState.ixCommandPaletteMessage.Pinned({ id }))
          .on('click', IxCommandPaletteState.ixCommandPaletteMessage.Selected({ id })),
      ),
      backdrop: p.part('div', (div) =>
        div.on('click', IxCommandPaletteState.ixCommandPaletteMessage.Dismissed()),
      ),
    };
  },
});

/**
 * A searchable command palette supporting inline and modal-overlay modes,
 * subsequence ranking, keyboard navigation (Arrow/Home/End/Enter/Escape), and
 * live result announcements.
 */
export function ixCommandPalette<M>(h: Html.H<M>, options: IxCommandPaletteOptions<M>) {
  const uid = h.id('ix-command-palette', options.key);
  const listId = `${uid}-list`;
  const overlaid = options.open !== undefined;
  const isOpen = overlaid ? options.open === true : true;
  const label = options.label ?? 'Command palette';
  const placeholder = options.placeholder ?? 'Search commands';
  const emptyLabel = options.emptyLabel ?? 'No matching commands';
  const autoFocus = options.autoFocus ?? overlaid;

  return Control(h, {
    key: options.key,
    props: {
      items: options.items.map((item) => ({
        id: item.id,
        label: item.label,
        hint: item.hint,
        keywords: item.keywords,
        shortcut: item.shortcut ? [...item.shortcut] : undefined,
      })),
      overlaid,
      open: isOpen,
    },
    onEmit: {
      Selected: ({ id }) => {
        const item = options.items.find((candidate) => candidate.id === id);
        return item ? options.onSelect?.(item) : undefined;
      },
      Dismissed: () => options.onDismiss?.(),
    },
    view: (parts) => {
      if (overlaid && !parts.open) {
        return h.div.class(stylex.props(web.contents).className);
      }
      const count = parts.results.length;
      const liveText = count === 0 ? emptyLabel : `${count} ${count === 1 ? 'result' : 'results'}`;

      const surface = parts
        .surface(
          h.div
            .attrs({
              role: overlaid ? 'dialog' : 'region',
              'aria-modal': overlaid ? 'true' : undefined,
              'aria-label': label,
            })
            .class(
              stylex.props(styles.surface, overlaid && styles.surfaceOverlay).className,
              options.className,
            ),
          autoFocus,
        )
        .children(
          h.div.class(stylex.props(styles.header).className).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(stylex.props(styles.searchIcon).className)
              .children(icon(h, { icon: Search, size: 15 })),
            parts.input(
              h.input
                .attrs({
                  type: 'text',
                  role: 'combobox',
                  'aria-label': label,
                  'aria-expanded': 'true',
                  'aria-controls': listId,
                  'aria-autocomplete': 'list',
                  'aria-activedescendant':
                    parts.activeId.length > 0 ? `${uid}-${parts.activeId}` : undefined,
                  autocomplete: 'off',
                  spellcheck: 'false',
                  placeholder,
                })
                .value(parts.query)
                .class(stylex.props(styles.input, web.paletteInput).className),
            ),
            h.span.class(stylex.props(styles.count).className).children(String(count)),
          ),
          h.div.class(stylex.props(styles.listWrap).className).children(
            h.ul
              .attrs({
                id: listId,
                role: 'listbox',
                'aria-label': label,
              })
              .class(stylex.props(styles.list, web.paletteList).className)
              .children(
                ...parts.results.map((item) => {
                  const active = item.id === parts.activeId;
                  return parts
                    .option(
                      h.li
                        .key(item.id)
                        .attrs({
                          id: `${uid}-${item.id}`,
                          role: 'option',
                          'aria-selected': `${active}`,
                          'data-active': active ? 'true' : undefined,
                        })
                        .class(
                          stylex.props(
                            styles.option,
                            web.paletteOption,
                            active && styles.optionActive,
                          ).className,
                        ),
                      item.id,
                    )
                    .children(
                      h.span
                        .class(stylex.props(styles.optionMain).className)
                        .children(
                          h.span
                            .class(stylex.props(styles.optionLabel, web.truncate).className)
                            .children(item.label),
                          item.hint &&
                            h.span
                              .class(stylex.props(styles.optionHint).className)
                              .children(item.hint),
                        ),
                      item.shortcut &&
                        h.span
                          .class(stylex.props(styles.shortcutRow).className)
                          .children(
                            ...item.shortcut.map((key) =>
                              h.span
                                .key(key)
                                .class(stylex.props(styles.shortcutKey).className)
                                .children(key),
                            ),
                          ),
                    );
                }),
              ),
            count === 0 && h.p.class(stylex.props(styles.empty).className).children(emptyLabel),
          ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(web.srOnly).className)
            .children(liveText),
        );

      if (!overlaid) {
        return surface;
      }
      return h.div.class(stylex.props(web.contents).className).children(
        h.div
          .key('palette-layer')
          .class(stylex.props(styles.layer, web.paletteLayer).className)
          .children(
            parts.backdrop(
              h.div
                .attr('aria-hidden', 'true')
                .class(stylex.props(styles.backdrop, web.paletteBackdrop).className),
            ),
            h.div.class(stylex.props(web.palettePanelWrap).className).children(surface),
          ),
      );
    },
  });
}
