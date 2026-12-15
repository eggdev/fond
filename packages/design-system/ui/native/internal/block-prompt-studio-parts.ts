import { Pressable } from '@effect/ui-native/kit';
import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockPromptStudioData from '@repo/design-system/ui/block-prompt-studio-data';
import type { DiffPart, Version } from '@repo/design-system/ui/block-prompt-studio-data';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function formatDiffPart(p: DiffPart) {
  if (p.kind === 'del') {
    return `[-${p.text.trim()}-] `;
  }
  if (p.kind === 'add') {
    return `[+${p.text.trim()}+] `;
  }
  return p.text;
}

export function nativeDiffView<M>(
  h: ThemedH<M>,
  prod: Version,
  version: Version,
  tab: 'system' | 'user',
  text: string,
) {
  const { theme } = h.reads;
  return h.view
    .style({
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 12,
      gap: 6,
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 12,
          color: theme.fgMuted,
        })
        .children(`Changes from v${prod.n} to v${version.n}`),
      h.text
        .style({ fontFamily: NativeTokens.nativeMetrics.fontFamily, fontSize: 13, color: theme.fg })
        .children(BlockPromptStudioData.wordDiff(prod[tab], text).map(formatDiffPart).join('')),
    );
}

export function nativeVersionRow<M>(
  h: ThemedH<M>,
  v: Version,
  sel: number,
  production: number,
  onSelect: M,
) {
  const { theme } = h.reads;
  const selected = v.n === sel;
  const greenBg = nativeColor(BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.16));
  const greenInk = nativeColor(BlockColors.hueColors.green.ink);
  return Pressable(h, { onPress: onSelect })
    .key(`version-${v.n}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop(
      'accessibilityLabel',
      `Version ${v.n}: ${v.title}. ${v.saved}${v.n === production ? ', in production' : ''}`,
    )
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: selected ? theme.press : 'transparent',
    })
    .children(
      h.view
        .style({
          width: 32,
          height: 32,
          borderRadius: 6,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? theme.accent : 'transparent',
        })
        .children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              fontWeight: '600',
              color: selected ? theme.onAccent : theme.fgMuted,
            })
            .children(`v${v.n}`),
        ),
      h.view.style({ flex: 1, minWidth: 0 }).children(
        h.text
          .prop('numberOfLines', 1)
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 14,
            fontWeight: '600',
            color: theme.fg,
          })
          .children(v.title),
        h.text
          .prop('numberOfLines', 1)
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 12,
            color: theme.fgMuted,
          })
          .children(v.saved),
      ),
      v.n === production &&
        h.view
          .style({
            borderRadius: 9999,
            backgroundColor: greenBg,
            paddingHorizontal: 8,
            paddingVertical: 2,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 12,
                fontWeight: '500',
                color: greenInk,
              })
              .children('Production'),
          ),
    );
}
