import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockApiKeysCopy from '@repo/design-system/ui/block-api-keys-copy';
import * as BlockApiKeysData from '@repo/design-system/ui/block-api-keys-data';
import type { PillTone } from '@repo/design-system/ui/block-api-keys-data';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockApiKeys } from '@repo/design-system/ui/native/styles/block-api-keys';
import { blockApiKeysForm } from '@repo/design-system/ui/native/styles/block-api-keys-form';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleX, Copy } from 'lucide';

/** A rounded status pill: `Live`, `Test`, `Unused for 143 days`. The caller adds the children. */
export const statusPill = <M>(h: ThemedH<M>, tone: PillTone) =>
  h.view.style({
    ...blockApiKeys(h.reads.theme).pill.view,
    backgroundColor: nativeColor(BlockApiKeysData.PILL[tone].bg),
  });

/** The text of a status pill. */
export const pillText = <M>(h: ThemedH<M>, tone: PillTone) =>
  h.text.style({
    ...blockApiKeys(h.reads.theme).pill.text,
    color: nativeColor(BlockApiKeysData.PILL[tone].ink),
  });

const Copier = Native.component({
  ...BlockApiKeysCopy.apiKeyCopySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockApiKeysCopy.apiKeyCopyState,
  view: (h, model) => {
    const f = blockApiKeysForm(h.reads.theme);
    const view = BlockApiKeysCopy.apiKeyCopyView(model, h.props.label);
    let ink = h.reads.theme.fgMuted;
    let icon = Copy;
    if (view.copied) {
      ink = nativeColor(BlockApiKeysData.PILL.success.ink);
      icon = Check;
    } else if (view.failed) {
      ink = nativeColor(BlockApiKeysData.DANGER_INK);
      icon = CircleX;
    }
    return Pressable(h, {
      onPress: CopyState.CopyMessage.Pressed(),
      props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', view.name)
      .style(f.copy.view)
      .children(
        uiIcon(h, { icon, size: 14, color: ink }),
        h.text.style({ ...f.copy.text, color: ink }).children(view.word),
      );
  },
});

/** A monospace row for a secret with a copy button at the end. */
export const codeRow = <M>(
  h: ThemedH<M>,
  options: { readonly key: string; readonly text: string; readonly label: string },
) => {
  const f = blockApiKeysForm(h.reads.theme);
  return h.view
    .key(options.key)
    .style(f.code.view)
    .children(
      h.text
        .prop('selectable', true)
        .prop('numberOfLines', 1)
        .style(f.codeText.text)
        .children(options.text),
      Copier(h, {
        key: `${options.key}-copy`,
        props: { value: options.text, label: options.label },
      }),
    );
};
