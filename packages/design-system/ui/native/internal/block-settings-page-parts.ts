import { Pressable } from '@effect/ui-native/kit';
import * as BlockSettingsPageState from '@repo/design-system/ui/block-settings-page-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck } from 'lucide';

const sp = NativeTokens.nativeMetrics.spacing;
type H = ThemedH<typeof BlockSettingsPageState.BlockSettingsPageMessage.Type>;

export function renderNativeSettingsSaveBar(h: H, pending: number, notice: string | null) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  if (pending > 0) {
    return h.view
      .key('save-bar')
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Unsaved changes')
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: sp * 3,
        margin: sp * 4,
        paddingHorizontal: sp * 4,
        paddingVertical: sp * 2.5,
        borderRadius: sp * 3,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        backgroundColor: theme.surfaceRaised,
      })
      .children(
        h.view.style({ flexDirection: 'row', alignItems: 'center' }).children(
          rollingNumber(h, { key: 'pending', text: String(pending) }),
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fg,
            })
            .children(pending === 1 ? ' unsaved change' : ' unsaved changes'),
        ),
        h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
          Pressable(h, {
            onPress: BlockSettingsPageState.BlockSettingsPageMessage.Discarded(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Discard')
            .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.ghostOnFg.view })
            .children(
              h.text
                .style({
                  ...chrome.button.text,
                  ...chrome.semibold.text,
                  ...chrome.ghostOnFg.text,
                })
                .children('Discard'),
            ),
          Pressable(h, {
            onPress: BlockSettingsPageState.BlockSettingsPageMessage.Saved(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Save')
            .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.primary.view })
            .children(
              h.text
                .style({
                  ...chrome.button.text,
                  ...chrome.semibold.text,
                  ...chrome.primary.text,
                })
                .children('Save'),
            ),
        ),
      );
  }
  if (notice === null) {
    return null;
  }
  return h.view
    .key('saved')
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: sp * 2,
      margin: sp * 4,
      paddingHorizontal: sp * 4,
      paddingVertical: sp * 2.5,
      borderRadius: sp * 3,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      backgroundColor: theme.surfaceRaised,
    })
    .children(
      icon(h, { icon: CircleCheck, size: 16, color: theme.successFg }),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: sp * 3.5,
          color: theme.fg,
        })
        .children(notice),
    );
}
