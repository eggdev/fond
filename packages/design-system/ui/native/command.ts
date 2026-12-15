import type * as Native from '@effect/ui-native/Native';
import type {
  CommandDialogOptions,
  CommandOptions,
  CommandShortcutOptions,
} from '@repo/design-system/ui/command-options';
import type { CommandConfig } from '@repo/design-system/ui/command-state';
import * as CommandState from '@repo/design-system/ui/command-state';
import * as NativeDialog from '@repo/design-system/ui/native/dialog';
import * as CommandParts from '@repo/design-system/ui/native/internal/command-parts';
import type {
  NativeCommandParts,
  NativeInline,
} from '@repo/design-system/ui/native/internal/command-parts';
import { command as commandStyles } from '@repo/design-system/ui/native/styles/command';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function renderCommand<M>(
  h: ThemedH<M>,
  options: CommandOptions<
    M,
    NativeCommandParts<M>,
    Native.NoTextInput<M>,
    Native.NoTextInput<M>,
    NativeInline<M>
  >,
  dialog: boolean,
) {
  const selects = new Map<string, (value: string) => M | undefined>();
  const config: CommandConfig<M> = {
    filter: options.filter,
    shouldFilter: options.shouldFilter !== false,
    selects,
  };
  const s = commandStyles(h.reads.theme);
  return CommandParts.Control(h, {
    key: options.key,
    props: { value: options.value, defaultValue: options.defaultValue },
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
      Selected: ({ value }) => selects.get(value)?.(value),
    },
    view: (parts) => {
      const { children } = CommandState.commandChildren(
        CommandParts.commandPart<M>(h, parts, config, dialog),
        options.view,
      );
      return h.view
        .prop('accessibilityLabel', options.label)
        .style({ ...s.root.view, ...(dialog && { flexGrow: 1 }) })
        .children(...children);
    },
  });
}

/**
 * cmdk's `Command` with the design system's look: a search input over a list
 * of items that the search filters and sorts by score. A press selects an
 * item.
 */
export function command<M>(
  h: ThemedH<M>,
  options: CommandOptions<
    M,
    NativeCommandParts<M>,
    Native.NoTextInput<M>,
    Native.NoTextInput<M>,
    NativeInline<M>
  >,
) {
  return renderCommand(h, options, false);
}

/** `CommandShortcut`: a keyboard hint at the end of an item. */
export function commandShortcut<M>(h: ThemedH<M>, _options: CommandShortcutOptions = {}) {
  const s = commandStyles(h.reads.theme);
  return h.text.style({ ...s.shortcut.view, ...s.shortcut.text });
}

/** `CommandDialog`: a command inside a modal that a backdrop tap or a back request closes. */
export function commandDialog<M>(
  h: ThemedH<M>,
  options: CommandDialogOptions<
    M,
    NativeCommandParts<M>,
    Native.NoTextInput<M>,
    Native.NoTextInput<M>,
    NativeInline<M>
  >,
) {
  const { key, open, defaultOpen, onOpenChange, ...rest } = options;
  const s = commandStyles(h.reads.theme);
  return NativeDialog.dialog(h, {
    ...(key === undefined ? {} : { key }),
    ...(open === undefined ? {} : { open }),
    ...(defaultOpen === undefined ? {} : { defaultOpen }),
    ...(onOpenChange === undefined ? {} : { onOpenChange }),
    view: (d) =>
      h.view.children(
        d
          .content()
          ?.style(s.dialogPanel.view)
          .children(renderCommand(h, { ...rest, key: `${key ?? 'command-dialog'}-command` }, true)),
      ),
  });
}
