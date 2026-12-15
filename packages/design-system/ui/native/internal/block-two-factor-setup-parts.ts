import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const sp = NativeTokens.nativeMetrics.spacing;

/** The text styles of the two-factor steps: a step heading, its lede and the centred done copy. */
export function twoFactorText<M>(h: ThemedH<M>) {
  const { theme } = h.reads;
  return {
    heading: (text: string) =>
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: sp * 4.5,
          lineHeight: sp * 7,
          fontWeight: '500',
          color: theme.fg,
        })
        .children(text),
    lede: (text: string) =>
      h.text
        .style({
          marginTop: sp,
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: sp * 3.5,
          lineHeight: sp * 5,
          color: theme.fgMuted,
        })
        .children(text),
    done: (text: string) =>
      h.text
        .style({
          textAlign: 'center',
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: sp * 3.5,
          lineHeight: sp * 5,
          fontVariant: ['tabular-nums'],
          color: theme.fgMuted,
        })
        .children(text),
  };
}

/** The scan step's shape while the secret loads: the title, the QR code and the key panel. */
export function twoFactorLoading<M>(h: ThemedH<M>) {
  return h.view
    .key('loading')
    .prop('accessibilityState', { busy: true })
    .style({ gap: sp * 5 })
    .children(
      skeleton(h).style({ height: sp * 7, width: '60%' }),
      skeleton(h).style({ height: sp * 40, width: sp * 40 }),
      skeleton(h).style({ height: sp * 24 }),
    );
}
