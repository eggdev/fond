import { aiCssCodeBlock } from '@repo/design-system/ui/web/aicss-code-block';
import { aiCssDataTable } from '@repo/design-system/ui/web/aicss-data-table';
import { aiCssStreamingText } from '@repo/design-system/ui/web/aicss-streaming-text';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  code: { width: 520, maxWidth: '100%' },
  table: { width: 480, maxWidth: '100%' },
  stream: { width: 420, maxWidth: '100%' },
});

const aicssSampleCode = `export function getToken() {
  const t = cookies.get("session");
  if (!t) throw new Error("no session");
  return t;
}`;
export const aicssSampleText =
  'Streaming text reveals a reply two characters at a time, so the answer appears as it is written, with a solid caret that blinks once the stream is done.';
// A browser denies clipboard writes without a grant, so the gallery accepts every write and the copied state shows.
const acceptWrite = () => Promise.resolve();

export function galleryAicss<M>(h: Html.H<M>) {
  return {
    'aicss-code-block': () =>
      h.div.class(stylex.props(styles.code).className).children(
        aiCssCodeBlock(h, {
          key: 'code',
          lang: 'typescript',
          code: aicssSampleCode,
          writeText: acceptWrite,
        }),
      ),
    'aicss-data-table': () =>
      h.div.class(stylex.props(styles.table).className).children(aiCssDataTable(h)),
    'aicss-streaming-text': () =>
      h.div
        .class(stylex.props(styles.stream).className)
        .children(aiCssStreamingText(h, { key: 'stream', text: aicssSampleText })),
  };
}
