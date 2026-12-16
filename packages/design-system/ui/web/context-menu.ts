import type { ContextMenuOptions } from '@repo/design-system/ui/menu-options';
import { contextMenu as contextMenuStyles } from '@repo/design-system/ui/styles/context-menu';
import * as MenuFamily from '@repo/design-system/ui/web/internal/menu-family';
import { renderMenu } from '@repo/design-system/ui/web/internal/menu-view';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Trigger<M> = ReturnType<Html.H<M>['div']['attr']>;

/**
 * An area that opens a menu at the pointer on a right click. The menu opens to
 * the right of the pointer and lines up with its top, and Shift+F10 or the menu
 * key opens it from the keyboard.
 */
export function contextMenu<M>(h: Html.H<M>, options: ContextMenuOptions<M, Trigger<M>>) {
  const { key, open, defaultOpen, onOpenChange, modal, disabled, trigger, nodes, ...content } =
    options;
  return renderMenu(h, {
    key,
    open,
    defaultOpen,
    onOpenChange,
    modal,
    disabled,
    content: { ...content, side: content.side ?? 'right', alignOffset: content.alignOffset ?? 0 },
    nodes,
    // The area is not a tab stop and draws no focus ring.
    trigger: (parts) =>
      parts.contextTrigger(
        trigger.attr('tabindex', '-1').class(stylex.props(contextMenuStyles.area).className),
      ),
    triggerKind: 'context',
    family: MenuFamily.contextFamily,
  });
}
