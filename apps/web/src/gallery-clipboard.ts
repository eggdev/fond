import { clipboardSamples as sample } from '@repo/application/ui/gallery-clipboard';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { inputCopy } from '@repo/design-system/ui/web/input-copy';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  inputs: { display: 'flex', flexDirection: 'column', gap: 24, width: 360, maxWidth: '100%' },
  row: { display: 'flex', alignItems: 'center', gap: 16 },
  command: { fontSize: 14, lineHeight: '20px' },
});
// The source's input-copy demo gives the page a clipboard that accepts every write, so the
// copied state shows in a browser that denies clipboard access. The inputs here take the same writer.
const acceptWrite = () => Promise.resolve();
export function galleryClipboard<M>(h: Html.H<M>) {
  return {
    'copy-button': () =>
      h.div
        .class(stylex.props(styles.row).className)
        .children(
          copyButton(h, sample.install),
          h.code.class(stylex.props(styles.command).className).children(sample.install.value),
          copyButton(h, sample.short),
          copyButton(h, sample.denied),
        ),
    'input-copy': () =>
      h.div
        .class(stylex.props(styles.inputs).className)
        .children(
          inputCopy(h, { ...sample.apiKey, writeText: acceptWrite }),
          inputCopy(h, { ...sample.repository, writeText: acceptWrite }),
        ),
  };
}
