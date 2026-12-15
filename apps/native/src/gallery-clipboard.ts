import { clipboardSamples as sample } from '@repo/application/ui/gallery-clipboard';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { inputCopy } from '@repo/design-system/ui/native/input-copy';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryClipboard<M>(h: ThemedH<M>) {
  return {
    'copy-button': () =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 16 }).children(
        copyButton(h, sample.install),
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.monoFamily,
            color: h.reads.theme.fg,
            fontSize: 14,
            lineHeight: 20,
          })
          .children(sample.install.value),
        copyButton(h, sample.short),
        copyButton(h, sample.denied),
      ),
    'input-copy': () =>
      h.view
        .style({ gap: 24, width: 360, maxWidth: '100%' })
        .children(inputCopy(h, sample.apiKey), inputCopy(h, sample.repository)),
  };
}
