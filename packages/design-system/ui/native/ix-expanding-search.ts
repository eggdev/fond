import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxExpandingSearchOptions } from '@repo/design-system/ui/ix-expanding-search-options';
import * as IxExpandingSearchState from '@repo/design-system/ui/ix-expanding-search-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixExpandingSearch as ixExpandingSearchStyles } from '@repo/design-system/ui/native/styles/ix-expanding-search';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxExpandingSearchControl = Native.component({
  ...IxExpandingSearchState.ixExpandingSearchSpec,
  reads: Theme.nativeThemeReads,
}).make({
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
      const next = ($.props.open === undefined ? $.evolve({ open: true }) : $).emit(
        IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: true }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Closed: ($) => {
      if (!IxExpandingSearchState.currentIxSearchOpen($.props, $.model)) {
        return $.model;
      }
      const next = (
        $.props.open === undefined ? $.evolve({ open: false, focused: false }) : $
      ).emit(IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: false }));
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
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
      const next = (
        $.props.open === undefined
          ? $.evolve({ focused: false, open: false })
          : $.evolve({ focused: false })
      ).emit(IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: false }));
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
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
      const next = (
        $.props.open === undefined ? $.evolve({ open: false, focused: false }) : $
      ).emit(IxExpandingSearchState.ixExpandingSearchEvents.OpenChanged({ open: false }));
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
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
      root: p.part('view', (view) =>
        view.onMount(
          IxExpandingSearchState.ixExpandingSearchTimingEffect({
            open,
            query,
            resultCount: p.props.resultCount ?? -1,
            debounce: p.props.debounce,
          }),
        ),
      ),
      trigger: p.part('view', (view, disabled: boolean) =>
        Pressable(
          { view },
          {
            onPress: IxExpandingSearchState.ixExpandingSearchMessage.Opened(),
            props: { disabled },
          },
        ),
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
          .on('submit', () => IxExpandingSearchState.ixExpandingSearchMessage.Submitted())
          .on('keyPress', ({ key }) =>
            key === 'Escape'
              ? IxExpandingSearchState.ixExpandingSearchMessage.EscapePressed()
              : undefined,
          ),
      ),
      clear: p.part('view', (view) =>
        Pressable({ view }, { onPress: IxExpandingSearchState.ixExpandingSearchMessage.Cleared() }),
      ),
    };
  },
});

export function ixExpandingSearch<M>(h: ThemedH<M>, options: IxExpandingSearchOptions<M> = {}) {
  const {
    label = 'Search',
    placeholder = 'Search',
    resultCount,
    align = 'right',
    disabled = false,
  } = options;
  const styles = ixExpandingSearchStyles(h.reads.theme);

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

      return parts
        .root(
          h.view.style({
            ...styles.root.view,
            ...(align === 'left' ? styles.rootAlignLeft.view : styles.rootAlignRight.view),
          }),
        )
        .children(
          h.view
            .style({
              ...styles.shell.view,
              ...(parts.open ? styles.shellExpanded.view : styles.shellCollapsed.view),
              ...(parts.focused ? styles.shellFocused.view : styles.shellIdle.view),
              ...(disabled ? styles.disabled.view : {}),
            })
            .children(
              parts.open
                ? h.view
                    .prop('accessibilityElementsHidden', true)
                    .style(styles.trigger.view)
                    .children(
                      icon(h, {
                        icon: IxExpandingSearchState.ixSearchMagnifierIcon,
                        size: 15,
                        strokeWidth: 1.75,
                        color: h.reads.theme.fgMuted,
                      }),
                    )
                : parts
                    .trigger(h.view, disabled)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', label)
                    .prop('accessibilityState', { expanded: false, disabled })
                    .style(styles.trigger.view)
                    .children(
                      icon(h, {
                        icon: IxExpandingSearchState.ixSearchMagnifierIcon,
                        size: 15,
                        strokeWidth: 1.75,
                        color: h.reads.theme.fgMuted,
                      }),
                    ),
              parts.open &&
                parts.input(
                  h.input
                    .value(parts.query)
                    .prop('nativeID', parts.inputId)
                    .prop('placeholder', placeholder)
                    .prop('placeholderTextColor', h.reads.theme.fgMuted)
                    .prop('editable', !disabled)
                    .prop('returnKeyType', 'search')
                    .prop('accessibilityRole', 'search')
                    .prop('accessibilityLabel', label)
                    .style({ ...styles.input.view, ...styles.input.text }),
                ),
              parts.open &&
                (resultCount !== undefined || filled) &&
                h.view.style(styles.tools.view).children(
                  resultCount !== undefined &&
                    filled &&
                    h.text
                      .style({ ...styles.count.view, ...styles.count.text })
                      .children(String(resultCount)),
                  filled &&
                    parts
                      .clear(h.view)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', 'Clear search')
                      .style(styles.clearButton.view)
                      .children(
                        icon(h, {
                          icon: IxExpandingSearchState.ixSearchClearIcon,
                          size: 12,
                          strokeWidth: 2,
                          color: h.reads.theme.fgMuted,
                        }),
                      ),
                ),
            ),
          parts.announced.length > 0 &&
            h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style({ opacity: 0, height: 0, width: 0 })
              .children(parts.announced),
        );
    },
  });
}
