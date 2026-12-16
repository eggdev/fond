import type { DropdownMenuOptions, NativeMenuTrigger } from '@repo/design-system/ui/menu-options';
import { renderMenuSheet } from '@repo/design-system/ui/native/internal/menu-sheet';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * A button that opens its menu as a sheet over a modal. A tap on the backdrop
 * or the back request closes it, a pick runs its handler and closes it, and a
 * submenu opens as a page of the sheet with a way back.
 */
export function dropdownMenu<M>(h: ThemedH<M>, options: DropdownMenuOptions<M, NativeMenuTrigger>) {
  return renderMenuSheet(h, {
    key: options.key,
    nodes: options.nodes,
    label: options.trigger.label,
    trigger: 'button',
    variant: options.trigger.variant,
    open: options.open,
    defaultOpen: options.defaultOpen,
    onOpenChange: options.onOpenChange,
  });
}
