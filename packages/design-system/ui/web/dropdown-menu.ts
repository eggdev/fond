import type { DropdownMenuOptions } from '@repo/design-system/ui/menu-options';
import * as MenuFamily from '@repo/design-system/ui/web/internal/menu-family';
import { renderMenu } from '@repo/design-system/ui/web/internal/menu-view';
import type { Html } from 'effect/ui/html';

type Trigger<M> = ReturnType<Html.H<M>['button']['attr']>;

/**
 * A button that opens a menu under it. The menu is declared with its nodes:
 * items, checkbox and radio items, labels, separators and submenus. The arrow
 * keys, Home, End and typing move the highlight, Enter picks, and Escape
 * closes it and gives focus back to the button.
 */
export function dropdownMenu<M>(h: Html.H<M>, options: DropdownMenuOptions<M, Trigger<M>>) {
  const { key, open, defaultOpen, onOpenChange, modal, trigger, nodes, ...content } = options;
  return renderMenu(h, {
    key,
    open,
    defaultOpen,
    onOpenChange,
    modal,
    content,
    nodes,
    trigger: (parts) => parts.trigger({ element: trigger }),
    triggerKind: 'button',
    family: MenuFamily.dropdownFamily,
  });
}
