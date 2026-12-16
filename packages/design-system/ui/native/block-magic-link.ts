import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockMagicLinkOptions } from '@repo/design-system/ui/block-magic-link-options';
import * as BlockMagicLinkState from '@repo/design-system/ui/block-magic-link-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  Building2,
  CircleAlert,
  CircleCheck,
  CircleX,
  Copy,
  Mail,
  MailOpen,
  ShieldCheck,
  Sprout,
} from 'lucide';
import type { IconNode } from 'lucide';

function envelopeNative(surface: string, warningColor: string, infoColor: string) {
  return ChartSvg.chartSurface
    .style({ width: 96, height: 72 })
    .prop('vbWidth', 96)
    .prop('vbHeight', 72)
    .prop('bbWidth', 96)
    .prop('bbHeight', 72)
    .children(
      ChartSvg.chartPath
        .prop(
          'd',
          'M25,2 H71 A3,3 0 0 1 74,5 V33 A3,3 0 0 1 71,36 H25 A3,3 0 0 1 22,33 V5 A3,3 0 0 1 25,2 Z',
        )
        .prop('fill', 'transparent')
        .prop('stroke', warningColor)
        .prop('strokeWidth', 2),
      ChartSvg.chartPath
        .prop('d', 'M30 12H66M30 19H58')
        .prop('fill', 'transparent')
        .prop('stroke', warningColor)
        .prop('strokeWidth', 2)
        .prop('strokeLinecap', 1),
      ChartSvg.chartPath
        .prop('d', 'M2 22H94V62a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z')
        .prop('fill', surface)
        .prop('stroke', infoColor)
        .prop('strokeWidth', 2)
        .prop('strokeLinejoin', 1),
      ChartSvg.chartPath
        .prop('d', 'M2 22L48 46L94 22')
        .prop('fill', 'transparent')
        .prop('stroke', infoColor)
        .prop('strokeWidth', 2)
        .prop('strokeLinecap', 1)
        .prop('strokeLinejoin', 1),
    );
}

const Control = Native.component({
  ...BlockMagicLinkState.blockMagicLinkSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockMagicLinkState.blockMagicLinkState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const l = BlockMagicLinkState.magicLinkLabels(props);

    const titleText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 18,
      lineHeight: 26,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const ledeText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };

    const outlineBtn = (
      key: string,
      label: string,
      icon: IconNode,
      onPress: typeof BlockMagicLinkState.BlockMagicLinkMessage.Type,
      loading = false,
    ) => h.view.key(key).children(button(h, { variant: 'outline', icon, label, loading, onPress }));

    const { copyWord, error, serverError } = BlockMagicLinkState.magicLinkView(model, props, l);
    const hasError = error !== null;
    const hasSuggestion = model.suggestion !== null;

    const askForm = h.view
      .key('ask')
      .style({ gap: 0 })
      .children(
        h.view
          .style({
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: theme.successFill,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(uiIcon(h, { icon: Sprout, size: 18, color: theme.onAccent })),
        h.text.style({ ...titleText, marginTop: 12 }).children(l.title),
        h.text.style({ ...ledeText, marginTop: 4 }).children(l.lede),
        h.view
          .style({ gap: 8, marginTop: 20 })
          .children(
            outlineBtn(
              'work',
              l.workAccount,
              Building2,
              BlockMagicLinkState.BlockMagicLinkMessage.UsedWorkAccount(),
              props.pending === 'workAccount',
            ),
            outlineBtn(
              'sso',
              l.sso,
              ShieldCheck,
              BlockMagicLinkState.BlockMagicLinkMessage.UsedSso(),
              props.pending === 'sso',
            ),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 20 })
          .children(
            h.view.style({
              flex: 1,
              height: NativeTokens.nativeMetrics.hairline,
              backgroundColor: theme.line,
            }),
            h.text.style({ ...ledeText, fontSize: 12 }).children(l.orEmail),
            h.view.style({
              flex: 1,
              height: NativeTokens.nativeMetrics.hairline,
              backgroundColor: theme.line,
            }),
          ),
        h.view.style({ marginTop: 22 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: '500',
              color: theme.fg,
              marginBottom: 8,
            })
            .children(l.workEmail),
          input(h, {})
            .prop('placeholder', l.emailPlaceholder)
            .prop('keyboardType', 'email-address')
            .prop('autoCapitalize', 'none')
            .prop('accessibilityLabel', l.workEmail)
            .prop('value', model.email)
            .on('input', ({ value }) =>
              BlockMagicLinkState.BlockMagicLinkMessage.Edited({ value }),
            ),
          (() => {
            if (hasError) {
              return h.text
                .prop('accessibilityRole', 'alert')
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  lineHeight: 16,
                  color: theme.errorFg,
                  paddingTop: 6,
                  minHeight: 20,
                })
                .children(error);
            }
            if (hasSuggestion) {
              return h.view
                .style({
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  paddingTop: 6,
                  minHeight: 20,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      lineHeight: 16,
                      color: theme.fgMuted,
                    })
                    .children(`${l.didYouMean} `),
                  Pressable(h, {
                    onPress: BlockMagicLinkState.BlockMagicLinkMessage.AcceptedSuggestion(),
                    props: { pressedStyle: { opacity: 0.7 } },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', model.suggestion ?? '')
                    .children(
                      h.text
                        .style({
                          fontFamily: NativeTokens.nativeMetrics.fontFamily,
                          fontSize: 12,
                          lineHeight: 16,
                          fontWeight: '500',
                          color: theme.fg,
                          textDecorationLine: 'underline',
                        })
                        .children(model.suggestion ?? ''),
                    ),
                  h.text
                    .style({
                      fontFamily: NativeTokens.nativeMetrics.fontFamily,
                      fontSize: 12,
                      lineHeight: 16,
                      color: theme.fgMuted,
                    })
                    .children(l.keepTyped),
                );
            }
            return h.view.style({ minHeight: 20 });
          })(),
        ),
        serverError !== '' &&
          h.view.style({ marginTop: 8 }).children(
            NativeAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              description: serverError,
            }),
          ),
        h.view.style({ marginTop: 14 }).children(
          button(h, {
            variant: 'primary',
            icon: Mail,
            label: l.submit,
            loading: props.pending === 'email',
            onPress: BlockMagicLinkState.BlockMagicLinkMessage.Submitted(),
          }),
        ),
        props.termsHref !== '' &&
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              lineHeight: 20,
              color: theme.fgMuted,
              marginTop: 20,
            })
            .children(`${l.legalLead} ${l.terms} ${l.and} ${l.privacy}.`),
      );

    const copyIcon = { idle: Copy, copied: CircleCheck, failed: CircleX }[model.copied];
    const sentActions = [
      props.hasOpenMail
        ? outlineBtn(
            'mail',
            l.openMail,
            MailOpen,
            BlockMagicLinkState.BlockMagicLinkMessage.OpenedMail(),
          )
        : null,
      props.subject === ''
        ? null
        : outlineBtn(
            'copy',
            copyWord,
            copyIcon,
            BlockMagicLinkState.BlockMagicLinkMessage.CopyPressed(),
          ),
    ].filter((node) => node !== null);

    const sentView = h.view
      .key('sent')
      .style({ gap: 0 })
      .children(
        h.view
          .style({ alignItems: 'center', paddingTop: 12 })
          .children(envelopeNative(theme.surface, theme.warningFill, theme.infoFg)),
        h.text.style({ ...titleText, marginTop: 24, textAlign: 'center' }).children(l.sentTitle),
        h.text
          .style({ ...ledeText, marginTop: 4, textAlign: 'center' })
          .children(`${l.sentLede} ${props.sentTo ?? ''}. ${l.sentLedeEnd}`),
        sentActions.length !== 0 &&
          h.view.style({ gap: 8, marginTop: 20 }).children(...sentActions),
        serverError !== '' &&
          h.view
            .key('sent-error')
            .style({ marginTop: 16 })
            .children(
              NativeAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                icon: CircleAlert,
                description: serverError,
              }),
            ),
        props.notice !== '' &&
          h.text
            .key('notice')
            .prop('accessibilityLiveRegion', 'polite')
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 12,
              color: theme.successFg,
              textAlign: 'center',
              marginTop: 16,
            })
            .children(props.notice),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 40,
            gap: 12,
          })
          .children(
            button(h, {
              variant: 'link',
              label: l.changeEmail,
              onPress: BlockMagicLinkState.BlockMagicLinkMessage.ChangedEmail(),
            }),
            props.resendInSeconds > 0
              ? h.text
                  .key('wait')
                  .style({ ...ledeText, fontVariant: ['tabular-nums'] })
                  .children(`${l.resendIn} ${props.resendInSeconds} ${l.seconds}`)
              : h.view.key('resend').children(
                  button(h, {
                    variant: 'link',
                    label: l.resend,
                    loading: props.pending === 'resend',
                    onPress: BlockMagicLinkState.BlockMagicLinkMessage.ResentLink(),
                  }),
                ),
          ),
      );

    const doneView = h.view
      .key('done')
      .style({ alignItems: 'center', paddingTop: 24, gap: 0 })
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
        h.text.style({ ...titleText, marginTop: 16 }).children(l.doneTitle),
        h.text
          .style({ ...ledeText, marginTop: 4, textAlign: 'center', maxWidth: 280 })
          .children(l.doneLede),
      );

    let activeView = askForm;
    if (props.done) {
      activeView = doneView;
    } else if (props.sentTo !== undefined) {
      activeView = sentView;
    }

    return h.view
      .style({
        ...chrome.card.view,
        maxWidth: 384,
        alignSelf: 'center',
        padding: 24,
        minHeight: 480,
      })
      .children(activeView);
  },
});

/**
 * Passwordless sign-in: the user asks for a link by email, then checks the
 * inbox. The block checks the address and offers a fix for a mistyped domain;
 * the caller sends the link and answers each intent.
 */
export function blockMagicLink<M>(h: ThemedH<M>, options: BlockMagicLinkOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMagicLinkState.blockMagicLinkProps(options, {
      labels: { keepTyped: '? Tap the button again to keep what you typed.' },
    }),
    onEmit: BlockMagicLinkState.blockMagicLinkEmit(options),
  });
}
