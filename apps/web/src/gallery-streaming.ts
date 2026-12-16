import { streamingCode } from '@repo/design-system/ui/web/streaming-code';
import { streamingText } from '@repo/design-system/ui/web/streaming-text';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  stage: { display: 'flex', flexDirection: 'column', gap: 32, width: 420, maxWidth: '100%' },
});
// The source starts each demo from a Start button; here a stream starts on mount and loops,
// and the controls replay, pause and step it.
export function galleryStreaming<M>(h: Html.H<M>) {
  return {
    'streaming-code': () =>
      h.div.class(stylex.props(styles.stage).className).children(streamingCode(h, { key: 'code' })),
    'streaming-text': () =>
      h.div
        .class(stylex.props(styles.stage).className)
        .children(streamingText(h, { key: 'answer' })),
  };
}
