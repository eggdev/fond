import { commandMove } from '@repo/design-system/ui/command-navigation';
import type { CommandMove } from '@repo/design-system/ui/command-navigation';
import type {
  CommandDialogOptions,
  CommandOptions,
  CommandShortcutOptions,
} from '@repo/design-system/ui/command-options';
import type { CommandConfig } from '@repo/design-system/ui/command-state';
import * as CommandState from '@repo/design-system/ui/command-state';
import { command as styles } from '@repo/design-system/ui/styles/command';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import * as CommandParts from '@repo/design-system/ui/web/internal/command-parts';
import type { WebChild, WebCommandParts } from '@repo/design-system/ui/web/internal/command-parts';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/** The message a key makes: the highlight moves or the item is chosen. */
function messageOf(move: CommandMove | undefined, selected: string) {
  if (move === undefined) {
    // No move: the key stays the browser's.
    return move;
  }
  return Match.value(move).pipe(
    Match.discriminator('kind')('choose', () =>
      CommandState.commandMessage.Chosen({ value: selected }),
    ),
    Match.discriminator('kind')('highlight', ({ value }) =>
      CommandState.commandMessage.Highlighted({ value }),
    ),
    Match.exhaustive,
  );
}

function renderCommand<M>(
  h: Html.H<M>,
  options: CommandOptions<M, WebCommandParts<M>, View.Content<M>, WebChild<M>>,
  dialog: boolean,
) {
  const selects = new Map<string, (value: string) => M | undefined>();
  const config: CommandConfig<M> = {
    filter: options.filter,
    shouldFilter: options.shouldFilter !== false,
    selects,
  };
  const loop = options.loop === true;
  const vim = options.vimBindings !== false;
  return CommandParts.Control(h, {
    key: options.key,
    props: { value: options.value, defaultValue: options.defaultValue },
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
      Selected: ({ value }) => selects.get(value)?.(value),
    },
    view: (parts) => {
      const { children, layout } = CommandState.commandChildren(
        CommandParts.commandPart<M>(h, parts, config, dialog),
        options.view,
      );
      const selected = layout?.selectedValue ?? '';
      return parts
        .root(
          h.div
            .class(stylex.props(styles.root).className, options.className)
            .attr('tabindex', '-1'),
          {
            value: selected,
            search: parts.search,
            key: (payload) => {
              const move =
                layout &&
                commandMove(
                  layout.stops,
                  selected,
                  {
                    key: payload.key,
                    ctrl: payload.ctrl,
                    alt: payload.alt,
                    meta: payload.meta,
                    composing: payload.composing,
                  },
                  { loop, vim },
                );
              return messageOf(move, selected);
            },
          },
        )
        .children(
          h.label
            .class(stylex.props(a11y.hidden).className)
            .attrs({ id: `${parts.baseId}-label`, for: `${parts.baseId}-input` })
            .children(options.label ?? ''),
          ...children,
        );
    },
  });
}

/**
 * cmdk's `Command` with the design system's look: a search input over a list
 * of items that the search filters and sorts by score.
 *
 * ```ts
 * Command(h, {
 *   view: (c) => [
 *     c.input({ placeholder: 'Type a command or search...' }),
 *     c.list({}, c.empty({}, 'No results found.'), c.item({ value: 'Calendar' }, 'Calendar')),
 *   ],
 * })
 * ```
 */
export function command<M>(
  h: Html.H<M>,
  options: CommandOptions<M, WebCommandParts<M>, View.Content<M>, WebChild<M>>,
) {
  return renderCommand(h, options, false);
}

/** `CommandShortcut`: a keyboard hint at the end of an item. */
export function commandShortcut<M>(h: Html.H<M>, options: CommandShortcutOptions = {}) {
  return h.span.class(stylex.props(styles.shortcut).className, options.className);
}

/** `CommandDialog`: a command inside a dialog. */
export function commandDialog<M>(
  h: Html.H<M>,
  options: CommandDialogOptions<M, WebCommandParts<M>, View.Content<M>, WebChild<M>>,
) {
  const { key, open, defaultOpen, onOpenChange, ...commandOptions } = options;
  return WebDialog.dialog(h, {
    ...(key === undefined ? {} : { key }),
    ...(open === undefined ? {} : { open }),
    ...(defaultOpen === undefined ? {} : { defaultOpen }),
    ...(onOpenChange === undefined ? {} : { onOpenChange }),
    view: (d) =>
      h.div
        .class(stylex.props(styles.scope).className)
        .children(
          d
            .content({ className: stylex.props(styles.dialogPanel).className })
            ?.children(
              renderCommand(
                h,
                { ...commandOptions, key: `${key ?? 'command-dialog'}-command` },
                true,
              ),
            ),
        ),
  });
}
