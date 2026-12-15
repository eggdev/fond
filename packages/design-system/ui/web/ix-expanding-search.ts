import type { IxExpandingSearchOptions } from '@repo/design-system/ui/ix-expanding-search-options';
import * as IxExpandingSearchState from '@repo/design-system/ui/ix-expanding-search-state';
import { ixExpandingSearch as ixExpandingSearchStyles } from '@repo/design-system/ui/styles/ix-expanding-search';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixInputsAWeb } from '@repo/design-system/ui/web/internal/ix-inputs-a.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const ixSearchFocusSync = Mount.makeStream(
  'IxExpandingSearchFocusSync',
  { args: { open: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof IxExpandingSearchState.ixExpandingSearchMessage.Type>(() =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          let wasOpen = args.open;
          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                if (next.open === wasOpen) {
                  return;
                }
                wasOpen = next.open;
                if (next.open) {
                  node.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
                } else if (node.contains(document.activeElement)) {
                  node.querySelector<HTMLButtonElement>('button[aria-expanded]')?.focus();
                }
              }),
            ),
          );
          return null;
        }),
        () => Effect.void,
      ),
    ),
);

const IxExpandingSearchControl = Html.component(IxExpandingSearchState.ixExpandingSearchSpec).make({
  init: ($) => ({
    query: $.props.defaultValue ?? '',
    open: $.props.defaultOpen ?? false,
    focused: false,
    announced: '',
  }),
  update: {
    ChangedQuery: ($, { value }) =>
      ($.props.value === undefined ? $.evolve({ query: value }) : $).emit(
        IxExpandingSearchState.ixExpandingSearchEvents.Changed({ value }),
      ),
    Cleared: ($) =>
      ($.props.value === undefined ? $.evolve({ query: '' }) : $)
        .emit(IxExpandingSearchState.ixExpandingSearchEvents.Changed({ value: '' }))
        .emit(IxExpandingSearchState.ixExpandingSearchEvents.Searched({ value: '' })),
    Opened: ($) => {
      if ($.props.disabled || IxExpandingSearchState.currentIxSearchOpen($.props, $.model)) {
        return $.model;
      }
      return ($.props.open === undefined ? $.evolve({ open: true }) : $).emit(
        IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: true }),
      );
    },
    Closed: ($) => {
      if (!IxExpandingSearchState.currentIxSearchOpen($.props, $.model)) {
        return $.model;
      }
      return ($.props.open === undefined ? $.evolve({ open: false, focused: false }) : $).emit(
        IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: false }),
      );
    },
    SetFocused: ($, { focused }) => ($.model.focused === focused ? $.model : $.evolve({ focused })),
    Blurred: ($) => {
      const query = IxExpandingSearchState.currentIxSearchQuery($.props, $.model);
      const shouldCollapse =
        $.props.collapseOnBlur &&
        query.length === 0 &&
        IxExpandingSearchState.currentIxSearchOpen($.props, $.model);
      if (!shouldCollapse) {
        return $.model.focused ? $.evolve({ focused: false }) : $.model;
      }
      return (
        $.props.open === undefined
          ? $.evolve({ focused: false, open: false })
          : $.evolve({ focused: false })
      ).emit(IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: false }));
    },
    EscapePressed: ($) => {
      const query = IxExpandingSearchState.currentIxSearchQuery($.props, $.model);
      if (query.length > 0) {
        return ($.props.value === undefined ? $.evolve({ query: '' }) : $)
          .emit(IxExpandingSearchState.ixExpandingSearchEvents.Changed({ value: '' }))
          .emit(IxExpandingSearchState.ixExpandingSearchEvents.Searched({ value: '' }));
      }
      if (!IxExpandingSearchState.currentIxSearchOpen($.props, $.model)) {
        return $.model;
      }
      return ($.props.open === undefined ? $.evolve({ open: false, focused: false }) : $).emit(
        IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: false }),
      );
    },
    Submitted: ($) => {
      const query = IxExpandingSearchState.currentIxSearchQuery($.props, $.model);
      return $.emit(IxExpandingSearchState.ixExpandingSearchEvents.Searched({ value: query })).emit(
        IxExpandingSearchState.ixExpandingSearchEvents.Submitted({ value: query }),
      );
    },
    Searched: ($, { value }) =>
      $.emit(IxExpandingSearchState.ixExpandingSearchEvents.Searched({ value })),
    Announced: ($, { text }) =>
      $.model.announced === text ? $.model : $.evolve({ announced: text }),
  },
  parts: (p, model) => {
    const query = IxExpandingSearchState.currentIxSearchQuery(p.props, model);
    const open = IxExpandingSearchState.currentIxSearchOpen(p.props, model);
    return {
      query,
      open,
      focused: model.focused && !p.props.disabled,
      announced: model.announced,
      inputId: p.id('field'),
      liveId: p.id('live'),
      root: p.part('div', (div) =>
        div.onMount(
          IxExpandingSearchState.ixExpandingSearchTimingEffect({
            open,
            query,
            resultCount: p.props.resultCount ?? -1,
            debounce: p.props.debounce,
          }),
        ),
      ),
      shell: p.part('div', (div) => div.onMount(ixSearchFocusSync({ open }))),
      trigger: p.part('button', (button) =>
        button.on('click', () => IxExpandingSearchState.ixExpandingSearchMessage.Opened()),
      ),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) =>
            IxExpandingSearchState.ixExpandingSearchMessage.ChangedQuery({ value }),
          )
          .on('focus', () =>
            IxExpandingSearchState.ixExpandingSearchMessage.SetFocused({ focused: true }),
          )
          .on('blur', () => IxExpandingSearchState.ixExpandingSearchMessage.Blurred())
          .on(
            'keydown',
            ({ key }): typeof IxExpandingSearchState.ixExpandingSearchMessage.Type | undefined => {
              if (key === 'Escape') {
                return IxExpandingSearchState.ixExpandingSearchMessage.EscapePressed();
              }
              return key === 'Enter'
                ? IxExpandingSearchState.ixExpandingSearchMessage.Submitted()
                : undefined;
            },
          ),
      ),
      clear: p.part('button', (button) =>
        button.on('click', () => IxExpandingSearchState.ixExpandingSearchMessage.Cleared()),
      ),
    };
  },
});

export function ixExpandingSearch<M>(h: Html.H<M>, options: IxExpandingSearchOptions<M> = {}) {
  const {
    label = 'Search',
    placeholder = 'Search',
    resultCount,
    align = 'right',
    disabled = false,
    className,
  } = options;

  return IxExpandingSearchControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      debounce: options.debounce ?? 220,
      collapseOnBlur: options.collapseOnBlur ?? true,
      disabled,
      ...(resultCount === undefined ? {} : { resultCount }),
    },
    onEmit: {
      Changed: ({ value }) => options.onChange?.(value),
      Searched: ({ value }) => options.onSearch?.(value),
      Submitted: ({ value }) => options.onSubmit?.(value),
      OpenChanged: ({ open }) => options.onOpenChange?.(open),
    },
    view: (parts) => {
      const filled = parts.query.length > 0;
      const showClear = parts.open && filled;

      return parts
        .root(
          h.div
            .attrs({
              role: 'search',
              'data-state': parts.open ? 'open' : 'closed',
            })
            .class(
              stylex.props(
                ixExpandingSearchStyles.root,
                align === 'left'
                  ? ixExpandingSearchStyles.rootAlignLeft
                  : ixExpandingSearchStyles.rootAlignRight,
              ).className,
              className,
            ),
        )
        .children(
          parts
            .shell(
              h.div.class(
                stylex.props(
                  ixExpandingSearchStyles.shell,
                  parts.open
                    ? ixExpandingSearchStyles.shellExpanded
                    : ixExpandingSearchStyles.shellCollapsed,
                  parts.focused
                    ? ixExpandingSearchStyles.shellFocused
                    : ixExpandingSearchStyles.shellIdle,
                  disabled && ixExpandingSearchStyles.disabled,
                  ixInputsAWeb.searchShell,
                ).className,
              ),
            )
            .children(
              parts
                .trigger(
                  h.button
                    .attrs({
                      type: 'button',
                      disabled: disabled ? '' : undefined,
                      tabindex: parts.open ? '-1' : '0',
                      'aria-expanded': parts.open ? 'true' : 'false',
                      'aria-label': label,
                      'aria-controls': parts.inputId,
                    })
                    .class(
                      stylex.props(
                        ixExpandingSearchStyles.trigger,
                        ixInputsAWeb.searchButton,
                        parts.open && ixInputsAWeb.searchTriggerInactive,
                      ).className,
                    ),
                )
                .children(
                  icon(h, {
                    icon: IxExpandingSearchState.ixSearchMagnifierIcon,
                    size: 15,
                    strokeWidth: 1.75,
                  }),
                ),
              parts.input(
                h.input
                  .attrs({
                    id: parts.inputId,
                    type: 'search',
                    placeholder,
                    'aria-label': label,
                    'aria-describedby': parts.liveId,
                    autocomplete: 'off',
                    spellcheck: 'false',
                    enterkeyhint: 'search',
                    tabindex: parts.open ? '0' : '-1',
                    disabled: disabled ? '' : undefined,
                  })
                  .value(parts.query)
                  .class(
                    stylex.props(
                      ixExpandingSearchStyles.input,
                      ixInputsAWeb.searchInput,
                      parts.open ? ixInputsAWeb.searchInputVisible : ixInputsAWeb.searchInputHidden,
                    ).className,
                  ),
              ),
              parts.open &&
                h.div.class(stylex.props(ixExpandingSearchStyles.tools).className).children(
                  resultCount !== undefined &&
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(
                        stylex.props(
                          ixExpandingSearchStyles.count,
                          ixInputsAWeb.tabular,
                          ixInputsAWeb.truncate,
                        ).className,
                      )
                      .children(filled ? String(resultCount) : ''),
                  parts
                    .clear(
                      h.button
                        .attrs({
                          type: 'button',
                          tabindex: showClear ? '0' : '-1',
                          'aria-label': 'Clear search',
                          'aria-controls': parts.inputId,
                          'aria-hidden': showClear ? undefined : 'true',
                        })
                        .class(
                          stylex.props(
                            ixExpandingSearchStyles.clearButton,
                            ixInputsAWeb.searchButton,
                            showClear ? ixInputsAWeb.clearVisible : ixInputsAWeb.clearHidden,
                          ).className,
                        ),
                    )
                    .children(
                      icon(h, {
                        icon: IxExpandingSearchState.ixSearchClearIcon,
                        size: 12,
                        strokeWidth: 2,
                      }),
                    ),
                ),
            ),
          h.span
            .attrs({
              id: parts.liveId,
              role: 'status',
              'aria-live': 'polite',
            })
            .class(stylex.props(ixInputsAWeb.srOnly).className)
            .children(parts.announced),
        );
    },
  });
}
