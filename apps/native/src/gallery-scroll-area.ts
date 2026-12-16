import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { scrollArea } from '@repo/design-system/ui/native/scroll-area';
import { separator } from '@repo/design-system/ui/native/separator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const tags = globalThis.Array.from({ length: 50 }, (_, index) => `v1.2.0-beta.${50 - index}`);
const artists = [
  'Ornella Binni',
  'Tom Byrom',
  'Vladimir Malyavko',
  'Aaron Burden',
  'Kari Shea',
  'Sebastian Pichler',
];
/** `rounded-md`: 1.6 steps of the spacing scale. */
const rounded = NativeTokens.nativeMetrics.spacing * 1.6;

/** The scroll area demos of the source gallery: a tall list, a strip of photos and a grid that scrolls both ways. */
export function galleryScrollArea<M>(h: ThemedH<M>) {
  return {
    'scroll-area': () => {
      const { line, fg, fgMuted, surface } = h.reads.theme;
      const frame = {
        borderWidth: NativeTokens.nativeMetrics.hairline,
        borderColor: line,
        borderRadius: rounded,
      };
      return h.view.style({ gap: 48, alignItems: 'flex-start' }).children(
        scrollArea(h, { style: { ...frame, height: 288, width: 192 } }).children(
          h.view.style({ padding: 16 }).children(
            h.text
              .style({
                marginBottom: 16,
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 14,
                lineHeight: 14,
                fontWeight: '500',
                color: fg,
              })
              .children('Tags'),
            tags.map((tag) =>
              h.view.key(tag).children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    lineHeight: 20,
                    color: fg,
                  })
                  .children(tag),
                separator(h).style({ marginVertical: 8 }),
              ),
            ),
          ),
        ),
        scrollArea(h, {
          orientation: 'horizontal',
          style: { ...frame, width: '100%', maxWidth: 384 },
        }).children(
          h.view.style({ flexDirection: 'row', gap: 16, padding: 16 }).children(
            artists.map((artist) =>
              h.view.key(artist).children(
                h.view.style({
                  width: 144,
                  height: 96,
                  borderRadius: rounded,
                  backgroundColor: surface,
                }),
                h.text
                  .style({
                    paddingTop: 8,
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 12,
                    lineHeight: 16,
                    color: fgMuted,
                  })
                  .children(
                    'Photo by ',
                    h.text.style({ fontWeight: '600', color: fg }).children(artist),
                  ),
              ),
            ),
          ),
        ),
        scrollArea(h, {
          orientation: 'both',
          style: { ...frame, height: 192, width: 288, maxWidth: '100%' },
        }).children(
          h.view
            .style({ width: 640, flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16 })
            .children(
              globalThis.Array.from({ length: 40 }, (_, index) =>
                h.view
                  .key(`cell-${index}`)
                  .style({
                    width: 146,
                    paddingVertical: 12,
                    paddingHorizontal: 8,
                    borderRadius: rounded,
                    backgroundColor: surface,
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: NativeTokens.nativeMetrics.fontFamily,
                        fontSize: 14,
                        lineHeight: 20,
                        color: fg,
                      })
                      .children(`Cell ${index + 1}`),
                  ),
              ),
            ),
        ),
      );
    },
  };
}
