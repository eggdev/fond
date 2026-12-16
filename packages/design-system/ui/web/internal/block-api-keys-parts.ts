import * as BlockApiKeysCopy from '@repo/design-system/ui/block-api-keys-copy';
import type { ApiKeyCopyLabels } from '@repo/design-system/ui/block-api-keys-copy';
import * as BlockApiKeysData from '@repo/design-system/ui/block-api-keys-data';
import type { PillTone } from '@repo/design-system/ui/block-api-keys-data';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { blockApiKeys as s } from '@repo/design-system/ui/styles/block-api-keys';
import { blockApiKeysForm as f } from '@repo/design-system/ui/styles/block-api-keys-form';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { blockApiKeysWeb as web } from '@repo/design-system/ui/web/internal/block-api-keys.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, CircleX, Copy } from 'lucide';

const writeWebClipboard = (value: string) => navigator.clipboard.writeText(value);

export const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/** Focuses the element it is mounted on, as the panel that holds it opens. */
export const FocusOnMount = Mount.make('BlockApiKeysFocus', {}, (node: unknown) =>
  Effect.sync(() => {
    if (node instanceof HTMLElement) {
      requestAnimationFrame(() => node.focus());
    }
    return Component.noop;
  }),
);

/** A rounded status pill: `Live`, `Test`, `Unused for 143 days`. The caller chains its children. */
export const statusPill = <M>(h: Html.H<M>, tone: PillTone) =>
  h.span.class(css(s.pill)).style({
    backgroundColor: BlockApiKeysData.PILL[tone].bg,
    color: BlockApiKeysData.PILL[tone].ink,
  });

/** A monospace tag: a scope such as `bookings:read`. */
export const monoTag = <M>(h: Html.H<M>) => h.span.class(css(s.tag));

const Copier = Html.component(BlockApiKeysCopy.apiKeyCopySpec).make({
  ...BlockApiKeysCopy.apiKeyCopyState,
  view: (h, model) => {
    const view = BlockApiKeysCopy.apiKeyCopyView(model, h.props.label, h.props.labels);
    const { ink: successInk } = BlockApiKeysData.PILL.success;
    let ink: string | undefined;
    let icon = Copy;
    if (view.copied) {
      ink = successInk;
      icon = Check;
    } else if (view.failed) {
      ink = BlockApiKeysData.DANGER_INK;
      icon = CircleX;
    }
    return h.button
      .attr('type', 'button')
      .attr('aria-label', view.name)
      .attr('data-copy-state', model.state)
      .class(css(f.copy, blockChromeWeb.buttonReset, blockChromeWeb.interactive, web.copyHover))
      .style(ink === undefined ? {} : { color: ink })
      .on('click', CopyState.CopyMessage.Pressed())
      .children(
        uiIcon(h, { icon, size: 14 }),
        h.span.children(view.word),
        h.span.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(view.status),
      );
  },
});

/** A monospace row for a secret with a copy button at the end. */
export const codeRow = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string;
    readonly text: string;
    readonly label: string;
    /** The button's words in each state; English by default. */
    readonly labels?: ApiKeyCopyLabels | undefined;
  },
) =>
  h.div
    .key(options.key)
    .class(css(f.code))
    .children(
      h.span.class(css(f.codeText, blockChromeWeb.truncate)).children(options.text),
      Copier(h, {
        key: `${options.key}-copy`,
        props: {
          value: options.text,
          label: options.label,
          ...(options.labels === undefined ? {} : { labels: options.labels }),
          writeText: writeWebClipboard,
        },
      }),
    );
