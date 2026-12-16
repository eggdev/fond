import { streamingCode } from '@repo/design-system/ui/native/streaming-code';
import { streamingText } from '@repo/design-system/ui/native/streaming-text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

// The source starts each demo from a Start button; here a stream starts on mount and loops,
// and the controls replay, pause and step it.
export function galleryStreaming<M>(h: ThemedH<M>) {
  return {
    'streaming-code': () =>
      h.view
        .style({ gap: 32, width: 420, maxWidth: '100%' })
        .children(streamingCode(h, { key: 'code' })),
    'streaming-text': () =>
      h.view
        .style({ gap: 32, width: 420, maxWidth: '100%' })
        .children(streamingText(h, { key: 'answer' })),
  };
}
