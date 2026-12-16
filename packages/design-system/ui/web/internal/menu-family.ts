import * as MenuIcons from '@repo/design-system/ui/menu-icons';
import type { MenuMarks } from '@repo/design-system/ui/menu-icons';
import { contextMenu } from '@repo/design-system/ui/styles/context-menu';
import { dropdownMenu } from '@repo/design-system/ui/styles/dropdown-menu';
import { menuParts } from '@repo/design-system/ui/styles/menu-parts';
import { menubar } from '@repo/design-system/ui/styles/menubar';
import { menuWeb } from '@repo/design-system/ui/web/internal/menu-motion.stylex';
import * as Popper from '@repo/design-system/ui/web/internal/popper';
import { origin } from '@repo/design-system/ui/web/internal/popper-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';

type Style = stylex.StaticStyles;
const cls = (...styles: ReadonlyArray<Style | boolean | null | undefined>) =>
  stylex.props(styles).className ?? '';
type Enter = {
  readonly enter: Style;
  readonly enterBottom: Style;
  readonly enterRight: Style;
  readonly enterLeft: Style;
  readonly enterTop: Style;
};

/** Where a popup is, as its classes need it. */
type PopupView = {
  readonly open: boolean;
  readonly side: string;
  readonly align: string;
  readonly nested: boolean;
};

/**
 * What tells the dropdown menu, the context menu and the menubar apart: the
 * marks, the classes of each kind of row, and how a popup is dressed.
 */
export type MenuFamily = {
  readonly marks: MenuMarks;
  /** The top popup's content scales and fades inside it, and the popup is held while that plays. */
  readonly spring: boolean;
  readonly sideOffset: number;
  readonly align: 'start' | 'center' | 'end';
  readonly alignOffset: number | undefined;
  readonly item: (flags: RowFlags) => string;
  readonly label: (inset: boolean) => string;
  readonly separator: string;
  readonly shortcut: string;
  readonly popup: (view: PopupView) => string;
  readonly motion: (view: PopupView) => string;
};

const originStyle = ({ side, align }: PopupView): Style =>
  origin[`${Popper.physicalSide(side)}-${Popper.physicalAlign(align)}`];

const entering = (enter: Enter, side: string): Style =>
  Match.value(Popper.physicalSide(side)).pipe(
    Match.when('top', () => enter.enterTop),
    Match.when('left', () => enter.enterLeft),
    Match.when('right', () => enter.enterRight),
    Match.orElse(() => enter.enterBottom),
  );

/** What a row adds to the family's own: room for a mark, dimmed, red, or open. */
type RowFlags = {
  readonly marked?: boolean;
  readonly disabled?: boolean;
  readonly destructive?: boolean;
  readonly open?: boolean;
};

const rows = (extra: {
  readonly item?: Style;
  readonly label?: Style;
  readonly separator: Style;
  readonly shortcut: Style;
}) => ({
  item: (flags: RowFlags) =>
    cls(
      menuParts.item,
      extra.item,
      flags.marked && menuParts.marked,
      flags.open && menuParts.open,
      flags.disabled && menuParts.disabled,
      flags.destructive && menuParts.destructive,
    ),
  label: (inset: boolean) => cls(menuParts.label, extra.label, inset && menuParts.marked),
  separator: cls(menuParts.separator, extra.separator),
  shortcut: cls(menuParts.shortcut, extra.shortcut),
});

/** A popup that grows from the side it opens on, as the context menu and the menubar's do. */
const entered = (view: PopupView, enter: Enter, top: Style, sub: Style) =>
  cls(
    menuParts.popup,
    view.nested ? sub : top,
    enter.enter,
    entering(enter, view.side),
    originStyle(view),
  );

const noMotion = () => '';

export const dropdownFamily: MenuFamily = {
  marks: MenuIcons.iconoirMarks,
  spring: true,
  sideOffset: 4,
  align: 'center',
  alignOffset: undefined,
  ...rows({
    item: dropdownMenu.item,
    label: dropdownMenu.label,
    separator: dropdownMenu.separator,
    shortcut: dropdownMenu.shortcut,
  }),
  popup: (view) =>
    view.nested
      ? entered(view, dropdownMenu, dropdownMenu.content, dropdownMenu.sub)
      : cls(menuParts.popup, dropdownMenu.content, !view.open && menuWeb.held),
  motion: (view) =>
    cls(view.open ? dropdownMenu.motionOpen : dropdownMenu.motionClosed, originStyle(view)),
};

export const contextFamily: MenuFamily = {
  marks: MenuIcons.iconoirMarks,
  spring: false,
  sideOffset: 2,
  align: 'start',
  alignOffset: undefined,
  ...rows({
    label: contextMenu.label,
    separator: contextMenu.separator,
    shortcut: contextMenu.shortcut,
  }),
  popup: (view) => entered(view, contextMenu, contextMenu.content, contextMenu.content),
  motion: noMotion,
};

export const menubarFamily: MenuFamily = {
  marks: MenuIcons.lucideMarks,
  spring: false,
  sideOffset: 8,
  align: 'start',
  alignOffset: -4,
  ...rows({
    separator: menubar.separator,
    shortcut: menubar.shortcut,
  }),
  popup: (view) => entered(view, menubar, menubar.content, menubar.sub),
  motion: noMotion,
};
