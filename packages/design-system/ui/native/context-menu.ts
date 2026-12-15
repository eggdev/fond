import type { ContextMenuOptions, NativeMenuTrigger } from '@repo/design-system/ui/menu-options';
import { renderMenuSheet } from '@repo/design-system/ui/native/internal/menu-sheet';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * An area that opens its menu as a sheet on a long press, where a pointer
 * opens it on a right click. A tap on the backdrop or the back request closes
 * it, and a pick runs its handler and closes it.
 */
export function contextMenu<M>(h: ThemedH<M>, options: ContextMenuOptions<M, NativeMenuTrigger>) {
  return renderMenuSheet(h, {
    key: options.key,
    nodes: options.nodes,
    label: options.trigger.label,
    trigger: 'area',
    open: options.open,
    defaultOpen: options.defaultOpen,
    disabled: options.disabled,
    onOpenChange: options.onOpenChange,
  });
}
