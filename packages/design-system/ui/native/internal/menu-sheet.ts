import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as MenuIcons from '@repo/design-system/ui/menu-icons';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import type { MenuNode } from '@repo/design-system/ui/menu-nodes';
import * as MenuSheetState from '@repo/design-system/ui/menu-sheet-state';
import type { SheetEntry } from '@repo/design-system/ui/menu-sheet-state';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { button } from '@repo/design-system/ui/native/styles/button';
import { menuParts } from '@repo/design-system/ui/native/styles/menu-parts';
import { menuSheet } from '@repo/design-system/ui/native/styles/menu-sheet';
import { menubar } from '@repo/design-system/ui/native/styles/menubar';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Options from '@repo/design-system/ui/options';

const roleOf = (entry: SheetEntry) => {
  if (entry.kind === 'checkbox' || entry.kind === 'radio') {
    return entry.kind;
  }
  return 'menuitem';
};

const Control = Native.component({
  ...MenuSheetState.menuSheetSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...MenuSheetState.menuSheetState,
  view: (h, model) => {
    const { entries, label, trigger, variant, disabled } = h.props;
    const open = h.props.open ?? model.open;
    const colors = h.reads.theme;
    const parts = menuParts(colors);
    const sheet = menuSheet(colors);
    const bar = menubar(colors);
    // The bar's menus draw lucide's marks, as on the web.
    const marks = trigger === 'bar' ? MenuIcons.lucideMarks : MenuIcons.iconoirMarks;
    const page = MenuSheetState.pageOf(model.path);
    const heading = entries.find((row) => row.kind === 'sub' && row.value === page)?.label;
    const glyph = (icon: typeof marks.check, size: number) =>
      uiIcon(h, { icon, size, strokeWidth: marks.strokeWidth, color: colors.fg });

    const row = (entry: SheetEntry) => {
      const marked = entry.kind === 'checkbox' || entry.kind === 'radio' || entry.inset;
      const text = h.text.style({
        ...parts.item.text,
        ...(entry.destructive && parts.destructive.text),
        ...(entry.disabled && parts.disabled.text),
      });
      const shortcut =
        entry.shortcut === ''
          ? false
          : h.text
              .style({ ...parts.shortcut.text, ...parts.shortcut.view, ...sheet.shortcut.text })
              .children(entry.shortcut);
      const markGlyph = () => {
        if (!entry.checked) {
          return false;
        }
        if (entry.kind !== 'radio') {
          return glyph(marks.check, 16);
        }
        return marks.dot === undefined
          ? h.view.style({ ...parts.dot.view, backgroundColor: colors.fg })
          : glyph(marks.dot, 8);
      };
      const mark =
        entry.kind === 'checkbox' || entry.kind === 'radio'
          ? h.view.style(parts.mark.view).children(markGlyph())
          : false;
      return Pressable(h, {
        onPress: MenuSheetState.menuSheetMessage.Press({ value: entry.value }),
        props: { disabled: entry.disabled, pressedStyle: parts.open.view },
      })
        .key(entry.key)
        .prop('accessible', true)
        .prop('accessibilityRole', roleOf(entry))
        .prop('accessibilityLabel', entry.label)
        .prop(
          'accessibilityState',
          entry.kind === 'checkbox' || entry.kind === 'radio'
            ? { checked: entry.checked, disabled: entry.disabled }
            : { disabled: entry.disabled },
        )
        .style({
          ...parts.item.view,
          ...sheet.row.view,
          ...(marked && parts.marked.view),
          ...(entry.disabled && parts.disabled.view),
        })
        .children(
          mark,
          text.children(entry.label),
          entry.kind === 'sub' ? glyph(marks.chevron, 16) : shortcut,
        );
    };

    const rows = entries
      .filter((entry) => entry.page === page)
      .map((entry) => {
        if (entry.kind === 'separator') {
          return h.view.key(entry.key).style({ ...parts.separator.view, ...sheet.line.view });
        }
        if (entry.kind === 'label') {
          return h.text
            .key(entry.key)
            .prop('accessibilityRole', 'header')
            .style({
              ...parts.label.view,
              ...parts.item.text,
              ...parts.label.text,
              ...(entry.inset && parts.marked.view),
            })
            .children(entry.label);
        }
        return row(entry);
      });

    const back = Pressable(h, { onPress: MenuSheetState.menuSheetMessage.Back() })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', 'Back')
      .style({ ...parts.item.view, ...sheet.row.view, ...sheet.back.view })
      .children(
        glyph(MenuIcons.menuBack, 16),
        h.text.style({ ...parts.item.text, ...parts.label.text }).children(heading ?? ''),
      );

    const buttons = button(colors);
    const look = Options.buttonParts({ variant });
    const triggerView = () => {
      if (trigger === 'bar') {
        return { ...bar.trigger.view, ...(open && bar.open.view) };
      }
      if (trigger === 'area') {
        return sheet.area.view;
      }
      return {
        ...buttons.base.view,
        ...buttons[look.variant].view,
        ...buttons[look.size].view,
        ...(disabled === true && buttons.disabled.view),
      };
    };
    const triggerText = () => {
      if (trigger === 'bar') {
        return bar.trigger.text;
      }
      if (trigger === 'area') {
        return sheet.areaText.text;
      }
      return {
        ...buttons.base.text,
        ...buttons[look.variant].text,
        ...buttons[look.size].text,
      };
    };
    const control = Pressable(h, {
      onPress: trigger === 'area' ? undefined : MenuSheetState.menuSheetMessage.Open(),
      onLongPress: trigger === 'area' ? MenuSheetState.menuSheetMessage.Open() : undefined,
      props: {
        disabled,
        pressedStyle: trigger === 'button' ? { opacity: 0.95 } : parts.open.view,
      },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', trigger === 'bar' ? 'menuitem' : 'button')
      .prop('accessibilityLabel', label)
      .prop('accessibilityHint', trigger === 'area' ? 'Long press to open the menu' : undefined)
      .prop('accessibilityState', { expanded: open, disabled: disabled === true })
      .style(triggerView())
      .children(h.text.style(triggerText()).children(label));

    return h.view.children(
      control,
      open &&
        h.view
          .forward((node) =>
            Modal(h, {
              onRequestClose: MenuSheetState.menuSheetMessage.Close(),
              animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
              transparent: true,
            }).children(node),
          )
          .style(sheet.modal.view)
          .children(
            Pressable(h, { onPress: MenuSheetState.menuSheetMessage.Close() })
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Close menu')
              .style(sheet.backdrop.view),
            h.view
              .prop('accessibilityRole', 'menu')
              .prop('accessibilityLabel', label)
              .style({ ...parts.popup.view, ...sheet.panel.view })
              .children(page !== '' && back, h.scroll.children(...rows)),
          ),
    );
  },
});

/** What a native menu is declared with, over the sheet: the nodes and how its trigger draws. */
export type MenuSheetOptions<M> = {
  readonly key?: string | undefined;
  readonly nodes: ReadonlyArray<MenuNode<M>>;
  readonly label: string;
  readonly trigger: 'button' | 'area' | 'bar';
  readonly variant?: 'primary' | 'outline' | 'secondary' | 'ghost' | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
};

/** Draws one menu as a trigger and a sheet, and sends each pick to the handler its node declared. */
export function renderMenuSheet<M>(h: ThemedH<M>, options: MenuSheetOptions<M>) {
  const handlers = MenuNodes.handlersOf(options.nodes);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      entries: [...MenuSheetState.sheetEntries(options.nodes)],
      label: options.label,
      trigger: options.trigger,
      variant: options.variant ?? 'outline',
      open: options.open,
      defaultOpen: options.defaultOpen,
      disabled: options.disabled,
    },
    onEmit: {
      OpenChanged: ({ open }) => options.onOpenChange?.(open),
      Picked: ({ value, checked }) => handlers.get(value)?.(checked),
    },
  });
}
