import { KeyboardAvoidingView, Modal, Pressable, SafeArea } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  CollectionOptions,
  DetailOptions,
  RowOptions,
  WorkspaceOptions,
  WorkspaceSearch,
} from '@repo/design-system/ui/workspace-options';
import { Plus, Search, X } from 'lucide';

const { nativeMetrics: m } = NativeTokens;

const inset = m.spacing * 5;

function searchBar<M>(h: ThemedH<M>, search: WorkspaceSearch<M>) {
  const t = h.reads.theme;
  return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing }).children(
    h.view
      .style({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: m.spacing * 4,
        borderRadius: m.radiusPill,
        backgroundColor: t.glass,
        borderWidth: m.hairline,
        borderColor: t.focus,
      })
      .children(
        icon(h, { icon: Search, size: 18, color: t.fgMuted }),
        textField(h, {
          value: search.query,
          label: search.label,
          onUpdate: search.onUpdate,
        })
          .prop('autoFocus', true)
          .prop('autoCorrect', false)
          .prop('autoCapitalize', 'none')
          .prop('returnKeyType', 'search')
          .prop('clearButtonMode', 'while-editing')
          .style({
            flex: 1,
            borderWidth: 0,
            fontSize: m.textBody,
            minHeight: m.controlHeight,
            backgroundColor: 'transparent',
          }),
      ),
    button(h, {
      label: 'Cancel',
      accessibleName: 'Cancel search',
      variant: 'ghost',
      onPress: search.onClose,
    }),
  );
}

function renderTrailingOrb<M, R>(
  h: ThemedH<M>,
  options: WorkspaceOptions<M, Native.NoTextInput<M, R>>,
) {
  const t = h.reads.theme;
  const { search, quickAction } = options;
  const shell = {
    alignItems: 'center',
    minHeight: m.rowHeight,
    borderWidth: m.hairline,
    borderColor: t.line,
    borderRadius: m.radiusPill,
    backgroundColor: t.glass,
  } as const;

  if (quickAction !== undefined) {
    return Pressable(h, {
      onPress: quickAction.onPress,
      props: { pressedStyle: { opacity: 0.72 } },
    })
      .prop('accessible', true)
      .prop('accessibilityLabel', quickAction.label)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityState', { expanded: quickAction.active === true })
      .style({
        ...shell,
        width: m.rowHeight,
        justifyContent: 'center',
        borderColor: quickAction.active ? t.accent : t.line,
        backgroundColor: quickAction.active ? t.accent : t.surfaceRaised,
      })
      .children(
        icon(h, {
          icon: quickAction.icon ?? Plus,
          size: 22,
          color: quickAction.active ? t.onAccent : t.accentText,
        }),
      );
  }
  if (search !== undefined) {
    return Pressable(h, { onPress: search.onOpen, props: { pressedStyle: { opacity: 0.65 } } })
      .prop('accessible', true)
      .prop('accessibilityLabel', search.label)
      .prop('accessibilityRole', 'button')
      .style({ ...shell, width: m.rowHeight, justifyContent: 'center' })
      .children(icon(h, { icon: Search, size: 22 }));
  }
  return null;
}

function dock<M, R>(h: ThemedH<M>, options: WorkspaceOptions<M, Native.NoTextInput<M, R>>) {
  const t = h.reads.theme;
  const { search } = options;
  const shell = {
    alignItems: 'center',
    minHeight: m.rowHeight,
    borderWidth: m.hairline,
    borderColor: t.line,
    borderRadius: m.radiusPill,
    backgroundColor: t.glass,
  } as const;
  if (search?.open) {
    return searchBar(h, search);
  }
  const trailingOrb = renderTrailingOrb(h, options);

  return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 }).children(
    h.view.style({ ...shell, flex: 1, flexDirection: 'row', padding: m.spacing }).children(
      options.destinations.map(({ label, icon: glyph, active, onPress }) => {
        const color = active ? t.accentText : t.fgMuted;
        return (
          onPress !== undefined &&
          Pressable(h, { onPress, props: { pressedStyle: { opacity: 0.65 } } })
            .key(label)
            .prop('accessible', true)
            .prop('accessibilityLabel', label)
            .prop('accessibilityRole', 'tab')
            .prop('accessibilityState', { selected: active === true })
            .style({
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: m.controlHeight + m.spacing,
              gap: m.spacing / 2,
              borderRadius: m.radiusPill,
              ...(active && { backgroundColor: t.selected }),
            })
            .children(
              glyph && icon(h, { icon: glyph, size: 20, color }),
              h.text
                .prop('numberOfLines', 1)
                .style({
                  color,
                  fontFamily: m.fontFamily,
                  fontSize: m.textCaption - 2,
                  fontWeight: '500',
                })
                .children(label),
            )
        );
      }),
    ),
    trailingOrb,
  );
}

function desktopRail<M, R>(h: ThemedH<M>, options: WorkspaceOptions<M, Native.NoTextInput<M, R>>) {
  const t = h.reads.theme;
  const { quickAction } = options;
  return h.view
    .style({
      width: m.spacing * 58,
      backgroundColor: t.surface,
      borderRightWidth: m.hairline,
      borderRightColor: t.line,
      paddingHorizontal: m.spacing * 3.5,
      paddingVertical: m.spacing * 5,
      justifyContent: 'space-between',
      gap: m.spacing * 4,
    })
    .children(
      h.view.style({ gap: m.spacing * 5 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: m.spacing * 2.5,
            paddingHorizontal: m.spacing * 2,
          })
          .children(
            h.view.style({
              width: m.spacing * 6,
              height: m.spacing * 6,
              borderRadius: m.radiusPill,
              borderWidth: m.spacing * 1.4,
              borderColor: t.accent,
            }),
            h.text
              .prop('accessibilityRole', 'header')
              .style({
                color: t.fg,
                fontFamily: m.fontFamily,
                fontSize: m.textTitle,
                lineHeight: m.headingLineHeight,
                fontWeight: '700',
                letterSpacing: m.cardTitleTracking,
              })
              .children(options.name),
          ),
        h.view.style({ gap: m.spacing }).children(
          options.destinations.map(({ label, icon: glyph, active, onPress }) => {
            const color = active ? t.fg : t.fgMuted;
            return (
              onPress !== undefined &&
              Pressable(h, { onPress, props: { pressedStyle: { opacity: 0.72 } } })
                .key(label)
                .prop('accessible', true)
                .prop('accessibilityLabel', label)
                .prop('accessibilityRole', 'tab')
                .prop('accessibilityState', { selected: active === true })
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: m.spacing * 3,
                  minHeight: m.controlHeight + m.spacing,
                  paddingHorizontal: m.spacing * 3,
                  borderRadius: m.radiusControl,
                  ...(active && { backgroundColor: t.selected }),
                })
                .children(
                  glyph && icon(h, { icon: glyph, size: 19, color: active ? t.accentText : color }),
                  h.text
                    .prop('numberOfLines', 1)
                    .style({
                      color,
                      fontFamily: m.fontFamily,
                      fontSize: m.textLabel,
                      lineHeight: m.labelLineHeight,
                      fontWeight: active ? '600' : '500',
                    })
                    .children(label),
                )
            );
          }),
        ),
      ),
      quickAction !== undefined &&
        Pressable(h, { onPress: quickAction.onPress, props: { pressedStyle: { opacity: 0.78 } } })
          .prop('accessible', true)
          .prop('accessibilityLabel', quickAction.label)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityState', { expanded: quickAction.active === true })
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: m.spacing * 2,
            minHeight: m.rowHeight - m.spacing,
            paddingHorizontal: m.spacing * 3.5,
            borderRadius: m.radiusPill,
            backgroundColor: quickAction.active ? t.accent : t.surfaceRaised,
            borderWidth: m.hairline,
            borderColor: quickAction.active ? t.accent : t.line,
          })
          .children(
            icon(h, {
              icon: quickAction.icon ?? Plus,
              size: 18,
              color: quickAction.active ? t.onAccent : t.accentText,
            }),
            h.text
              .prop('numberOfLines', 1)
              .style({
                color: quickAction.active ? t.onAccent : t.fg,
                fontFamily: m.fontFamily,
                fontSize: m.textLabel,
                lineHeight: m.labelLineHeight,
                fontWeight: '600',
              })
              .children(quickAction.label),
          ),
    );
}

/** Native destinations send messages. Uses a left rail on wide screens and a floating dock on phones. */
export function workspace<M, R = never>(
  h: ThemedH<M>,
  options: WorkspaceOptions<M, Native.NoTextInput<M, R>>,
) {
  const isWide = h.reads.theme.isWide === true;
  if (isWide) {
    return KeyboardAvoidingView(h, {
      props: { behavior: 'padding', enabled: options.search?.open === true },
      view: (avoiding) =>
        avoiding.root(h.view.style({ flex: 1, flexDirection: 'row' })).children(
          (options.destinations.length > 0 || options.quickAction !== undefined) &&
            desktopRail(h, options),
          h.view.style({ flex: 1 }).children(
            options.search?.open &&
              h.view
                .style({
                  paddingHorizontal: m.spacing * 6,
                  paddingTop: m.spacing * 4,
                })
                .children(searchBar(h, options.search)),
            h.view.style({ flex: 1 }).children(options.content),
            options.footer,
          ),
        ),
    });
  }

  return KeyboardAvoidingView(h, {
    props: { behavior: 'padding', enabled: options.search?.open === true },
    view: (avoiding) =>
      avoiding
        .root(h.view.style({ flex: 1 }))
        .children(
          h.view.style({ flex: 1 }).children(options.content),
          options.footer,
          (options.destinations.length > 0 ||
            options.search !== undefined ||
            options.quickAction !== undefined) &&
            h.view
              .style({ paddingHorizontal: m.spacing * 3, paddingVertical: m.spacing * 2 })
              .children(dock(h, options)),
        ),
  });
}

/** Keep the title and primary action in view while a list or virtual viewport scrolls. */
export function collection<M, R = never>(
  h: ThemedH<M>,
  options: CollectionOptions<M, Native.NoTextInput<M, R>>,
) {
  const t = h.reads.theme;
  return h.view.style({ flex: 1 }).children(
    h.view
      .style({
        paddingHorizontal: inset,
        paddingVertical: m.spacing * 3,
        flexDirection: 'row',
        alignItems: 'center',
        gap: m.spacing * 2,
        minHeight: m.rowHeight,
      })
      .children(
        h.text
          .prop('accessibilityRole', 'header')
          .prop('numberOfLines', 1)
          .style({
            fontFamily: m.fontFamily,
            color: t.fg,
            fontSize: m.textTitle + m.spacing,
            lineHeight: m.headingLineHeight,
            fontWeight: '600',
            letterSpacing: m.cardTitleTracking,
            flexShrink: 1,
          })
          .children(options.title),
        options.count !== undefined &&
          h.text
            .style({ color: t.fgMuted, fontSize: m.textCaption })
            .children(String(options.count)),
        h.view.style({ flex: 1 }),
        options.action,
      ),
    options.filters &&
      h.view
        .style({ paddingHorizontal: inset, paddingBottom: m.spacing * 2 })
        .children(options.filters),
    options.children,
  );
}

/** Independent press targets avoid nesting an overflow action inside the row's open action. */
export function row<M, R = never>(h: ThemedH<M>, options: RowOptions<M, Native.NoTextInput<M, R>>) {
  const t = h.reads.theme;
  return h.view
    .style({
      minHeight: m.rowHeight + m.spacing * 4,
      borderBottomWidth: m.hairline,
      borderBottomColor: t.line,
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: m.spacing * 3,
    })
    .children(
      Pressable(h, {
        onPress: options.onOpen,
        props: { pressedStyle: { backgroundColor: t.press } },
      })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', options.title)
        .style({
          alignSelf: 'stretch',
          flexDirection: 'row',
          alignItems: 'flex-start',
          flex: 1,
          gap: m.spacing * 3,
          paddingHorizontal: m.spacing * 2,
          paddingVertical: m.spacing * 3,
        })
        .children(
          options.icon &&
            h.view
              .style({ paddingTop: m.spacing / 2 })
              .children(icon(h, { icon: options.icon, size: m.textBody, color: t.accentText })),
          h.view.style({ flex: 1, gap: m.spacing }).children(
            h.text
              .prop('numberOfLines', 3)
              .style({
                fontFamily: m.fontFamily,
                fontSize: m.textLabel,
                lineHeight: m.labelLineHeight,
                fontWeight: '500',
                color: t.fg,
              })
              .children(options.title),
            options.meta,
          ),
        ),
      h.view.style({ alignItems: 'flex-end', alignSelf: 'flex-start' }).children(
        options.actions,
        options.updated !== undefined &&
          h.text
            .style({
              color: t.fgMuted,
              fontSize: m.textCaption,
              lineHeight: m.captionLineHeight,
              paddingHorizontal: m.spacing * 2,
              paddingBottom: m.spacing * 2,
            })
            .children(options.updated),
      ),
    );
}

/** UIKit dismisses a swiped sheet before requestClose. Only enable that when Back exits the sheet. */
export function detail<M, R = never>(
  h: ThemedH<M>,
  options: DetailOptions<M, Native.NoTextInput<M, R>>,
) {
  const t = h.reads.theme;
  const dismissible = !options.dirty && options.dismissible !== false;
  return Modal(h, {
    onRequestClose: options.onClose,
    presentationStyle: 'formSheet',
    animationType: t.reducedMotion ? 'none' : 'slide',
    allowSwipeDismissal: dismissible,
  }).children(
    SafeArea(h)
      .prop('accessibilityViewIsModal', true)
      .style({ flex: 1, backgroundColor: t.surface })
      .children(
        h.view.style({
          width: m.controlHeight,
          height: m.spacing,
          borderRadius: m.radiusPill,
          backgroundColor: t.fgMuted,
          opacity: dismissible ? 0.45 : 0,
          marginTop: m.spacing * 2,
          alignSelf: 'center',
        }),
        h.view
          .prop('accessibilityElementsHidden', Boolean(options.menu))
          .prop('importantForAccessibility', options.menu ? 'no-hide-descendants' : 'auto')
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: m.spacing * 4,
            paddingVertical: m.spacing * 3,
            gap: m.spacing * 3,
          })
          .children(
            Pressable(h, { onPress: options.onClose, props: { pressedStyle: { opacity: 0.65 } } })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', options.closeLabel ?? 'Close')
              .style({
                width: m.controlHeight,
                height: m.controlHeight,
                borderRadius: m.radiusPill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: t.selected,
              })
              .children(icon(h, { icon: X, size: 20 })),
            h.text
              .prop('accessibilityRole', 'header')
              .prop('numberOfLines', 1)
              .style({ flex: 1, color: t.fg, fontWeight: '600', fontSize: m.textBody })
              .children(options.title),
            options.actions &&
              h.view
                .style({
                  backgroundColor: t.selected,
                  borderRadius: m.radiusPill,
                })
                .children(options.actions),
          ),
        h.scroll
          .prop('accessibilityElementsHidden', Boolean(options.menu))
          .prop('importantForAccessibility', options.menu ? 'no-hide-descendants' : 'auto')
          .prop('automaticallyAdjustKeyboardInsets', true)
          .prop('keyboardShouldPersistTaps', 'handled')
          .style({ flex: 1 })
          .children(
            h.view
              .style({
                padding: inset,
                gap: inset,
                ...(t.isWide === true
                  ? { width: '100%', maxWidth: m.spacing * 180, alignSelf: 'center' as const }
                  : {}),
              })
              .children(
                options.children,
                options.aside &&
                  h.view
                    .style({
                      backgroundColor: t.surfaceRaised,
                      borderRadius: m.radiusSurface,
                      paddingHorizontal: m.spacing * 3,
                    })
                    .children(options.aside),
              ),
          ),
        options.menu &&
          h.view
            .prop('accessibilityViewIsModal', true)
            .style({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
            .children(
              Pressable(h, { onPress: options.onClose })
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Close menu')
                .style({ flex: 1 }),
              h.view
                .style({
                  position: 'absolute',
                  right: m.spacing * 4,
                  top: m.rowHeight + m.spacing * 4,
                  minWidth: m.spacing * 52,
                  padding: m.spacing,
                  borderRadius: m.radiusSurface,
                  borderColor: t.line,
                  borderWidth: m.hairline,
                  backgroundColor: t.selected,
                })
                .children(options.menu),
            ),
      ),
  );
}
