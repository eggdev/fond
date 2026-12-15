import type { BlockTwoFactorSetupOptions } from '@repo/design-system/ui/block-two-factor-setup-options';
import * as BlockTwoFactorSetupState from '@repo/design-system/ui/block-two-factor-setup-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as InputOtp from '@repo/design-system/ui/web/input-otp';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockStates from '@repo/design-system/ui/web/internal/block-states';
import { blockTwoFactorSetupWeb as web } from '@repo/design-system/ui/web/internal/block-two-factor-setup.stylex';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, CircleAlert, CircleCheck, CircleX, Copy, Download, Smartphone } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const writeWebClipboard = (value: string) => navigator.clipboard.writeText(value);

const FocusTitle = Mount.make(
  'TwoFactorFocusTitle',
  { args: { seq: Schema.Number } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ seq }) =>
      Effect.sync(() => {
        if (seq === 0 || !(node instanceof HTMLElement)) {
          return;
        }
        requestAnimationFrame(() => {
          const target = node.querySelector('[data-step-title]');
          if (target instanceof HTMLElement) {
            target.focus({ preventScroll: false });
          }
        });
      }),
    ).pipe(Effect.as(Component.noop)),
);

const DownloadText = Mount.make(
  'TwoFactorDownloadText',
  { args: { seq: Schema.Number, name: Schema.String, text: Schema.String } },
  (_node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ seq, name, text }) =>
      Effect.sync(() => {
        if (seq === 0 || typeof document === 'undefined') {
          return;
        }
        const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        URL.revokeObjectURL(url);
      }),
    ).pipe(Effect.as(Component.noop)),
);

const Control = Html.component(BlockTwoFactorSetupState.blockTwoFactorSetupSpec).make({
  ...BlockTwoFactorSetupState.blockTwoFactorSetupState,
  view: (h, model) => {
    const { props } = h;
    const { l, step, check, copyWord } = BlockTwoFactorSetupState.twoFactorView(props, model);
    const stepTitle = (text: string, extra?: stylex.StyleXStyles) =>
      h.h2
        .class(css(web.stepTitle, extra))
        .attr('data-step-title', step === 1 ? undefined : '')
        .attr('tabindex', '-1')
        .children(text);
    const lede = (text: string) => h.p.class(css(web.lede)).children(text);

    const copyButton = (what: 'key' | 'codes', label: string) => {
      let icon = Copy;
      if (model.copied === what) {
        icon = model.copyFailed ? CircleX : Check;
      }
      return button(h, {
        variant: 'outline',
        size: 'sm',
        className: css(blockChrome.semibold),
        onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.CopyPressed({ what }),
      }).children(
        uiIcon(h, { icon, size: 14 }),
        h.span.attr('aria-live', 'polite').children(copyWord(what, label)),
      );
    };

    const stepNames = [l.stepScan, l.stepConfirm, l.stepSave];
    const progress = h.ol
      .class(css(web.progressList))
      .attr('aria-label', l.progress)
      .children(
        stepNames.map((label, i) => {
          const reached = i <= step;
          const done = i < step || step === 3;
          const current = i === step && step < 3;
          const activeLabel = i === step || step === 3;
          return h.li
            .key(`step-${i}`)
            .class(css(web.progressItem))
            .attr('aria-current', current ? 'step' : undefined)
            .children(
              h.span
                .class(css(web.progressTrack))
                .attr('aria-hidden', 'true')
                .children(
                  h.span.class(
                    css(web.progressFill, reached ? web.progressFillOn : web.progressFillOff),
                  ),
                ),
              h.span
                .class(css(web.stepLabel, activeLabel && web.stepLabelOn))
                .children(
                  `${i + 1}. ${label}`,
                  done ? h.span.class(css(blockChromeWeb.srOnly)).children(`, ${l.stepDone}`) : '',
                ),
            );
        }),
      );

    const scan = h.div
      .key('scan')
      .class(css(web.col))
      .children(
        stepTitle(l.scanTitle),
        lede(l.scanLede),
        h.div.class(css(web.scanRow)).children(
          h.div.class(css(web.qrBox)).children(
            h.svg
              .attrs({
                viewBox: `0 0 ${props.qrSize} ${props.qrSize}`,
                class: css(web.qrSvg),
                role: 'img',
                'aria-label': l.qrLabel,
                'shape-rendering': 'crispEdges',
              })
              .children(h.path.attrs({ d: props.qrPath, class: css(web.qrPath) })),
          ),
          h.ul.class(css(web.tipList)).children(
            [l.scanTipApp, l.scanTipManager, l.scanTipDesktop].map((text) =>
              h.li
                .key(text)
                .class(css(web.tipItem))
                .children(
                  uiIcon(h, { icon: Smartphone, size: 16, className: css(web.tipIcon) }),
                  text,
                ),
            ),
          ),
        ),
        h.div
          .class(css(web.keyPanel))
          .children(
            h.p.class(css(web.lede)).children(l.keyLede),
            h.div
              .class(css(web.keyRow))
              .children(
                h.code
                  .class(css(web.secretCode))
                  .attr('aria-label', l.keyLabel)
                  .children(props.secret),
                copyButton('key', l.copy),
              ),
          ),
        button(h, {
          variant: 'primary',
          className: css(web.fullButton),
          onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Continued(),
          label: l.continue,
        }),
      );

    const confirm = h.form
      .key('confirm')
      .class(css(web.col))
      .on('submit', BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Verified({ value: null }), {
        preventDefault: true,
      })
      .children(
        stepTitle(l.confirmTitle),
        lede(l.confirmLede),
        h.div.class(css(web.otpWrap)).children(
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
        h.div.class(css(web.navRow)).children(
          button(h, {
            variant: 'outline',
            onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.WentBack(),
            label: l.back,
          }),
          button(h, {
            variant: 'primary',
            label: l.confirm,
            loading: props.verifyPending,
            onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Verified({ value: null }),
          }),
        ),
      );

    const codes = h.div
      .key('codes')
      .class(css(web.col))
      .children(
        stepTitle(l.saveTitle),
        lede(l.saveLede),
        h.ol
          .class(css(web.codesGrid))
          .attr('aria-label', l.codesLabel)
          .children(
            props.backupCodes.map((code, i) =>
              h.li
                .key(code)
                .class(css(web.codeItem))
                .children(
                  h.span
                    .class(css(web.codeNum, blockChromeWeb.tabular))
                    .attr('aria-hidden', 'true')
                    .children(String(i + 1)),
                  code,
                ),
            ),
          ),
        h.div.class(css(web.codeActions)).children(
          copyButton('codes', l.copyAll),
          button(h, {
            variant: 'outline',
            size: 'sm',
            className: css(blockChrome.semibold),
            onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Downloaded(),
          })
            .onMount(
              DownloadText({
                seq: model.downloadSeq,
                name: props.codesFileName,
                text: props.codesText,
              }),
            )
            .children(uiIcon(h, { icon: Download, size: 14 }), l.download),
        ),
        h.div.class(css(web.savedRow)).children(
          WebCheckbox.checkbox(h, {
            key: 'two-factor-saved',
            id: 'two-factor-saved',
            checked: model.saved,
            onCheckedChange: (on) =>
              BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.Saved({ on }),
          }),
          h.label.attr('for', 'two-factor-saved').class(css(web.savedLabel)).children(l.saved),
        ),
        h.div.class(css(web.codesNavRow)).children(
          button(h, {
            variant: 'outline',
            onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.WentBack(),
            label: l.back,
          }),
          button(h, {
            variant: 'primary',
            disabled: !model.saved,
            loading: props.enablePending,
            onPress: BlockTwoFactorSetupState.BlockTwoFactorSetupMessage.TurnedOn(),
            label: l.turnOn,
          }),
        ),
        props.enableError === ''
          ? ''
          : WebAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              description: props.enableError,
              className: css(web.enableError),
            }),
      );

    const done = h.div
      .key('done')
      .class(css(web.doneWrap))
      .attr('role', 'status')
      .children(
        h.span
          .class(css(web.doneBadge))
          .attr('aria-hidden', 'true')
          .children(uiIcon(h, { icon: CircleCheck, size: 20 })),
        stepTitle(l.doneTitle, web.doneTitle),
        h.p.class(css(web.doneCopy)).children(l.doneLede),
        h.p
          .class(css(web.doneCopy, blockChromeWeb.tabular))
          .children(
            `${l.codesLeft}: ${new Intl.NumberFormat(props.locale).format(props.backupCodes.length)}`,
          ),
      );

    const loading = h.div
      .key('loading')
      .class(css(web.col))
      .attr('aria-busy', 'true')
      .children(
        skeleton(h, { className: css(web.skeletonTitle) }),
        h.div.class(css(web.scanRow)).children(skeleton(h, { className: css(web.skeletonQr) })),
        skeleton(h, { className: css(web.skeletonPanel) }),
      );

    const body = () => {
      if (props.status === 'loading') {
        return loading;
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

    return h.section
      .class(css(blockChrome.card, web.card), props.className)
      .attr('aria-labelledby', h.id('two-factor-title'))
      .onMount(FocusTitle({ seq: model.focusSeq * 4 + step }))
      .children(
        h.header
          .class(css(web.header))
          .children(
            h.h1
              .attr('id', h.id('two-factor-title'))
              .class(css(blockChrome.title))
              .children(l.title),
            progress,
          ),
        h.div.class(css(web.body)).children(body()),
      );
  },
});

/**
 * Guided two-factor setup: scan the QR code or type the key, confirm a code
 * from the app, save the backup codes, then turn two-factor on. The caller
 * owns the secret and answers `onVerify` and `onEnable`.
 */
export function blockTwoFactorSetup<M>(h: Html.H<M>, options: BlockTwoFactorSetupOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockTwoFactorSetupState.blockTwoFactorSetupProps(
      options,
      options.writeText ?? writeWebClipboard,
    ),
    onEmit: BlockTwoFactorSetupState.blockTwoFactorSetupEmit(options),
  });
}
