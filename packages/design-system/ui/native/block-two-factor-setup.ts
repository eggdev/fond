import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockTwoFactorSetupOptions } from '@repo/design-system/ui/block-two-factor-setup-options';
import * as BlockTwoFactorSetupState from '@repo/design-system/ui/block-two-factor-setup-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as InputOtp from '@repo/design-system/ui/native/input-otp';
import * as BlockStates from '@repo/design-system/ui/native/internal/block-states';
import * as BlockTwoFactorSetupParts from '@repo/design-system/ui/native/internal/block-two-factor-setup-parts';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleAlert, CircleCheck, CircleX, Copy, Smartphone } from 'lucide';

const Control = Native.component({
  ...BlockTwoFactorSetupState.blockTwoFactorSetupSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockTwoFactorSetupState.blockTwoFactorSetupState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = NativeTokens.nativeMetrics.spacing;
    const { props } = h;
    const { l, step, check, copyWord } = BlockTwoFactorSetupState.twoFactorView(props, model);

    const { heading, lede, done: doneText } = BlockTwoFactorSetupParts.twoFactorText(h);

    const outlineAction = (
      label: string,
      icon: typeof Copy,
      onPress: typeof BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Type,
    ) =>
      Pressable(h, { onPress })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityLiveRegion', 'polite')
        .style({
          ...chrome.button.view,
          ...chrome.h8.view,
          ...chrome.outline.view,
        })
        .children(
          uiIcon(h, { icon, size: 14, color: theme.fg }),
          h.text
            .style({ ...chrome.button.text, ...chrome.semibold.text, ...chrome.outline.text })
            .children(label),
        );

    const copyAction = (what: 'key' | 'codes', label: string) => {
      let icon = Copy;
      if (model.copied === what) {
        icon = model.copyFailed ? CircleX : Check;
      }
      return outlineAction(
        copyWord(what, label),
        icon,
        BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.CopyPressed({ what }),
      );
    };

    const progress = h.view
      .prop('accessibilityLabel', l.progress)
      .style({ flexDirection: 'row', gap: sp * 2 })
      .children(
        [l.stepScan, l.stepConfirm, l.stepSave].map((label, i) => {
          const reached = i <= step;
          const activeLabel = i === step || step === 3;
          return h.view
            .key(`step-${i}`)
            .style({ flex: 1, flexDirection: 'column', gap: sp * 2 })
            .children(
              h.view.prop('accessible', false).style({
                height: sp * 0.75,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                backgroundColor: reached ? theme.infoFg : theme.line,
              }),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: sp * 3,
                  lineHeight: sp * 4,
                  fontWeight: activeLabel ? '500' : '400',
                  color: activeLabel ? theme.fg : theme.fgMuted,
                })
                .children(`${i + 1}. ${label}`),
            );
        }),
      );

    const scan = h.view
      .key('scan')
      .style({ flexDirection: 'column' })
      .children(
        heading(l.scanTitle),
        lede(l.scanLede),
        h.view.style({ marginTop: sp * 5, alignItems: 'flex-start', gap: sp * 4 }).children(
          h.view
            .prop('accessible', true)
            .prop('accessibilityRole', 'image')
            .prop('accessibilityLabel', l.qrLabel)
            .style({
              borderRadius: NativeTokens.nativeMetrics.radiusControl,
              // Dark modules on a light field, as scanners read best.
              backgroundColor: theme.fg,
              padding: sp * 4,
            })
            .children(
              ChartSvg.chartSurface
                .style({ width: sp * 32, height: sp * 32 })
                .prop('vbWidth', props.qrSize)
                .prop('vbHeight', props.qrSize)
                .prop('bbWidth', sp * 32)
                .prop('bbHeight', sp * 32)
                .children(ChartSvg.chartPath.prop('d', props.qrPath).prop('fill', theme.bg)),
            ),
          h.view.style({ flexDirection: 'column', gap: sp * 2.5 }).children(
            [l.scanTipApp, l.scanTipManager, l.scanTipDesktop].map((tip) =>
              h.view
                .key(tip)
                .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
                .children(
                  uiIcon(h, { icon: Smartphone, size: 16, color: theme.infoFg }),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      lineHeight: sp * 5,
                      color: theme.fg,
                    })
                    .children(tip),
                ),
            ),
          ),
        ),
        h.view
          .style({
            marginTop: sp * 5,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            borderWidth: NativeTokens.nativeMetrics.hairline,
            borderColor: theme.line,
            backgroundColor: theme.panelTint,
            padding: sp * 3.5,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fgMuted,
              })
              .children(l.keyLede),
            h.view
              .style({
                marginTop: sp * 3,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: sp * 3,
              })
              .children(
                h.text
                  .prop('accessibilityLabel', l.keyLabel)
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.monoFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(props.secret),
                copyAction('key', l.copy),
              ),
          ),
        h.view.style({ marginTop: sp * 5 }).children(
          button(h, {
            variant: 'primary',
            label: l.continue,
            onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Continued(),
          }),
        ),
      );

    const confirm = h.view
      .key('confirm')
      .style({ flexDirection: 'column' })
      .children(
        heading(l.confirmTitle),
        lede(l.confirmLede),
        h.view.style({ marginTop: sp * 5 }).children(
          InputOtp.inputOTP(h, {
            key: 'two-factor-otp',
            maxLength: BlockTwoFactorSetupState.TWO_FACTOR_CODE_LENGTH,
            mode: 'numeric',
            groupEvery: 3,
            label: l.codeLabel,
            autoFocus: true,
            fill: true,
            value: model.code,
            status: check.status,
            errorMessage: check.message,
            successMessage: l.codeAccepted,
            pending: props.verifyPending,
            labels: { pending: l.checking },
            onChange: (value) =>
              BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.CodeEdited({ value }),
            onComplete: (value) =>
              BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Verified({ value }),
          }),
        ),
        h.view
          .style({
            marginTop: sp * 10,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
          })
          .children(
            button(h, {
              variant: 'outline',
              label: l.back,
              onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.WentBack(),
            }),
            button(h, {
              variant: 'primary',
              label: l.confirm,
              loading: props.verifyPending,
              onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Verified({
                value: null,
              }),
            }),
          ),
      );

    const codes = h.view
      .key('codes')
      .style({ flexDirection: 'column' })
      .children(
        heading(l.saveTitle),
        lede(l.saveLede),
        h.view
          .prop('accessibilityLabel', l.codesLabel)
          .style({
            marginTop: sp * 5,
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: sp * 3,
            borderRadius: NativeTokens.nativeMetrics.radiusControl,
            borderWidth: NativeTokens.nativeMetrics.hairline,
            borderColor: theme.line,
            backgroundColor: theme.panelTint,
            padding: sp * 4,
          })
          .children(
            props.backupCodes.map((code, i) =>
              h.view
                .key(code)
                .style({ width: '46%', flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                .children(
                  h.text
                    .prop('accessible', false)
                    .style({
                      width: sp * 5,
                      textAlign: 'right',
                      fontFamily: NativeTokens.nativeMetrics.monoFamily,
                      fontSize: sp * 3.5,
                      color: theme.fgMuted,
                    })
                    .children(String(i + 1)),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.monoFamily,
                      fontSize: sp * 3.5,
                      color: theme.fg,
                    })
                    .children(code),
                ),
            ),
          ),
        h.view
          .style({ marginTop: sp * 3, flexDirection: 'row', gap: sp * 2 })
          .children(copyAction('codes', l.copyAll)),
        h.view
          .style({ marginTop: sp * 6, flexDirection: 'row', alignItems: 'center', gap: sp * 2.5 })
          .children(
            NativeCheckbox.checkbox(h, {
              key: 'two-factor-saved',
              label: l.saved,
              checked: model.saved,
              onCheckedChange: (on) =>
                BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Saved({ on }),
            }),
          ),
        h.view
          .style({
            marginTop: sp * 5,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
          })
          .children(
            button(h, {
              variant: 'outline',
              label: l.back,
              onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.WentBack(),
            }),
            button(h, {
              variant: 'primary',
              disabled: !model.saved,
              loading: props.enablePending,
              label: l.turnOn,
              onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.TurnedOn(),
            }),
          ),
        props.enableError !== '' &&
          h.view.style({ marginTop: sp * 3 }).children(
            NativeAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              description: props.enableError,
            }),
          ),
      );

    const done = h.view
      .key('done')
      .prop('accessibilityLiveRegion', 'polite')
      .style({ alignItems: 'center', paddingVertical: sp * 6, gap: sp * 2 })
      .children(
        h.view
          .prop('accessible', false)
          .style({
            width: sp * 11,
            height: sp * 11,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            backgroundColor: theme.successTint,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(uiIcon(h, { icon: CircleCheck, size: 20, color: theme.successFg })),
        heading(l.doneTitle),
        doneText(l.doneLede),
        doneText(
          `${l.codesLeft}: ${new Intl.NumberFormat(props.locale).format(props.backupCodes.length)}`,
        ),
      );

    const body = () => {
      if (props.status === 'loading') {
        return BlockTwoFactorSetupParts.twoFactorLoading(h);
      }
      if (props.status === 'error') {
        return BlockStates.blockErrorState(h, {
          message: props.errorMessage,
          retryLabel: l.retry,
          onRetry: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Retried(),
        });
      }
      return [scan, confirm, codes, done][step] ?? done;
    };
    return h.view
      .key('two-factor-setup')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 5,
            paddingBottom: sp * 4,
            borderBottomWidth: NativeTokens.nativeMetrics.hairline,
            borderBottomColor: theme.line,
          })
          .children(h.text.style(chrome.title.text).children(l.title), progress),
        h.view.style({ padding: sp * 5 }).children(body()),
      );
  },
});

/**
 * Guided two-factor setup: scan the QR code or type the key, confirm a code
 * from the app, save the backup codes, then turn two-factor on. The caller
 * owns the secret and answers `onVerify` and `onEnable`.
 */
export function blockTwoFactorSetup<M>(h: ThemedH<M>, options: BlockTwoFactorSetupOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockTwoFactorSetupState.blockTwoFactorSetupProps(options),
    onEmit: BlockTwoFactorSetupState.blockTwoFactorSetupEmit(options),
  });
}
