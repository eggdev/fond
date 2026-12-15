import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import * as BlockLoginArt from '@repo/design-system/ui/block-login-art';
import type { BlockLoginLabels } from '@repo/design-system/ui/block-login-options';
import * as BlockLoginState from '@repo/design-system/ui/block-login-state';
import type { LoginFlagField, LoginTextField } from '@repo/design-system/ui/block-login-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { input as uiInput } from '@repo/design-system/ui/native/input';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleAlert, CircleCheck, Eye, EyeOff, Sprout } from 'lucide';
import type { IconNode } from 'lucide';

export type LoginNativeH = ThemedH<typeof BlockLoginState.BlockLoginMessage.Type>;
export type LoginNativeContent = Native.NoTextInput<
  typeof BlockLoginState.BlockLoginMessage.Type,
  never
>;

export function loginNativeLogoTile(theme: NativePalette, h: LoginNativeH, small = false) {
  const size = small ? 28 : 36;
  return h.view
    .style({
      width: size,
      height: size,
      borderRadius: small ? 8 : 10,
      backgroundColor: theme.successFill,
      alignItems: 'center',
      justifyContent: 'center',
    })
    .children(uiIcon(h, { icon: Sprout, size: small ? 14 : 18, color: theme.onAccent }));
}

export function loginNativeField(
  h: LoginNativeH,
  theme: NativePalette,
  opts: {
    readonly label: string;
    readonly note?: string | undefined;
    readonly error?: string | undefined;
    readonly hint?: string | undefined;
    readonly marginTop?: number;
  },
  control: LoginNativeContent,
) {
  const msg = opts.error ?? opts.hint;
  return h.view.style({ gap: 6, marginTop: opts.marginTop ?? 0 }).children(
    h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 14,
          fontWeight: '500',
          color: theme.fg,
        })
        .children(opts.label),
      opts.note !== undefined &&
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 13,
            color: theme.fgMuted,
          })
          .children(opts.note),
    ),
    control,
    h.text
      .style({
        minHeight: 16,
        fontFamily: NativeTokens.nativeMetrics.fontFamily,
        fontSize: 12,
        lineHeight: 16,
        color: opts.error === undefined ? theme.fgMuted : theme.errorFg,
      })
      .children(msg ?? ''),
  );
}

export function loginNativeTextInput(
  h: LoginNativeH,
  field: LoginTextField,
  value: string,
  placeholder?: string,
) {
  let input = uiInput(h, {})
    .value(value)
    .on('input', ({ value: next }) =>
      BlockLoginState.BlockLoginMessage.Edited({ field, value: next }),
    );
  if (placeholder !== undefined) {
    input = input.prop('placeholder', placeholder);
  }
  return input;
}

export function loginNativePasswordInput(
  h: LoginNativeH,
  theme: NativePalette,
  field: 'pw' | 'suPw',
  value: string,
  shown: boolean,
  flag: LoginFlagField,
  labels: BlockLoginLabels,
) {
  const chrome = blockChrome(theme);
  return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
    h.view.style({ flex: 1 }).children(
      uiInput(h, {})
        .prop('secureTextEntry', !shown)
        .value(value)
        .on('input', ({ value: next }) =>
          BlockLoginState.BlockLoginMessage.Edited({ field, value: next }),
        ),
    ),
    Pressable(h, {
      onPress: BlockLoginState.BlockLoginMessage.Flagged({ field: flag, on: !shown }),
      props: { pressedStyle: { opacity: 0.85 } },
    })
      .key(`${field}-toggle`)
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', shown ? labels.hidePassword : labels.showPassword)
      .style({
        ...chrome.button.view,
        ...chrome.outline.view,
        width: NativeTokens.nativeMetrics.spacing * 11,
        height: NativeTokens.nativeMetrics.spacing * 11,
      })
      .children(uiIcon(h, { icon: shown ? EyeOff : Eye, size: 16, color: theme.fg })),
  );
}

export function loginNativeMethodBtn(
  h: LoginNativeH,
  key: string,
  label: string,
  icon: IconNode,
  onPress: typeof BlockLoginState.BlockLoginMessage.Type,
  quiet = false,
  loading = false,
) {
  return h.view
    .key(key)
    .children(
      button(h, { variant: quiet ? 'secondary' : 'outline', icon, label, loading, onPress }),
    );
}

export function loginNativePrimaryBtn(
  h: LoginNativeH,
  key: string,
  label: string,
  onPress: typeof BlockLoginState.BlockLoginMessage.Type,
  marginTop = 12,
  loading = false,
  icon?: IconNode,
) {
  return h.view
    .key(key)
    .style({ marginTop })
    .children(button(h, { variant: 'primary', icon, label, loading, onPress }));
}

/**
 * The server's answer to a form: its refusal as a destructive alert, with a
 * border, an icon and its text, or what it did as a status.
 */
export function loginNativeServerNote(
  h: LoginNativeH,
  theme: NativePalette,
  error: string,
  notice: string,
) {
  return [
    error === ''
      ? null
      : h.view
          .style({ marginTop: 10 })
          .children(
            NativeAlert.alert(h, { variant: 'destructive', icon: CircleAlert, description: error }),
          ),
    notice === ''
      ? null
      : h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 12,
            color: theme.successFg,
            marginTop: 10,
          })
          .children(notice),
  ];
}

export function loginNativeDoneView(
  h: LoginNativeH,
  theme: NativePalette,
  key: string,
  heading: string,
  text: string,
) {
  return h.view
    .key(`done-${key}`)
    .prop('accessibilityLiveRegion', 'polite')
    .style({ alignItems: 'center', paddingVertical: 16, gap: 8 })
    .children(
      h.view
        .style({
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: theme.successTint,
          alignItems: 'center',
          justifyContent: 'center',
        })
        .children(uiIcon(h, { icon: CircleCheck, size: 20, color: theme.successFg })),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 18,
          fontWeight: '500',
          color: theme.fg,
          marginTop: 8,
          textAlign: 'center',
        })
        .children(heading),
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 14,
          lineHeight: 20,
          color: theme.fgMuted,
          textAlign: 'center',
          maxWidth: 300,
        })
        .children(text),
    );
}

export function loginNativeCalendarArt(h: LoginNativeH, theme: NativePalette) {
  const toneColor = {
    blue: theme.infoFg,
    orange: theme.warningFill,
    green: theme.successFill,
    violet: theme.accent,
    pink: theme.errorFg,
  } as const;
  return h.view.style({ gap: 6, marginVertical: 12 }).children(
    h.view.style({ flexDirection: 'row', gap: 6 }).children(
      BlockLoginArt.LOGIN_DAYS.map((d) =>
        h.text
          .key(d)
          .style({
            flex: 1,
            fontSize: 10,
            color: theme.fgMuted,
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
          })
          .children(d),
      ),
    ),
    h.view.style({ height: 140, position: 'relative' }).children(
      BlockLoginArt.LOGIN_HOUR_LINES.slice(0, 5).map((top) =>
        h.view.key(`line-${top}`).style({
          position: 'absolute',
          left: 0,
          right: 0,
          top: top * 0.7,
          height: 1,
          backgroundColor: theme.line,
        }),
      ),
      h.view.style({ flexDirection: 'row', gap: 6, flex: 1 }).children(
        BlockLoginArt.LOGIN_DAYS.map((d, day) =>
          h.view
            .key(`col-${d}`)
            .style({ flex: 1, position: 'relative' })
            .children(
              BlockLoginArt.LOGIN_SCHEDULE.filter((s) => s.day === day).map((s) =>
                h.view.key(`slot-${day}-${s.top}`).style({
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: s.top * 0.7,
                  height: s.height * 0.7,
                  borderRadius: 6,
                  backgroundColor: toneColor[s.tone],
                  opacity: 0.8,
                }),
              ),
            ),
        ),
      ),
    ),
  );
}

const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`;

export function loginNativeImmersiveArt(theme: NativePalette) {
  return ChartSvg.chartSurface
    .style({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
    .prop('vbWidth', 1008)
    .prop('vbHeight', 580)
    .prop('bbWidth', 360)
    .prop('bbHeight', 360)
    .children(
      ChartSvg.chartPath
        .prop('d', circlePath(70, 110, 270))
        .prop('fill', theme.data1Fill)
        .prop('fillOpacity', 0.45),
      ChartSvg.chartPath
        .prop('d', circlePath(960, 60, 250))
        .prop('fill', theme.data4Fill)
        .prop('fillOpacity', 0.45),
      ChartSvg.chartPath
        .prop('d', 'M0 400 C 180 320 330 330 520 390 S 860 450 1008 340 L1008 580 L0 580 Z')
        .prop('fill', theme.data2Fill)
        .prop('fillOpacity', 0.4),
      ChartSvg.chartPath
        .prop('d', 'M0 470 C 200 440 360 500 560 480 S 860 400 1008 430 L1008 580 L0 580 Z')
        .prop('fill', theme.data5Fill)
        .prop('fillOpacity', 0.6),
    );
}
