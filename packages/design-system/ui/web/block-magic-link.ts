import type { BlockMagicLinkOptions } from '@repo/design-system/ui/block-magic-link-options';
import * as BlockMagicLinkState from '@repo/design-system/ui/block-magic-link-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { magicLinkFocusTitle } from '@repo/design-system/ui/web/internal/block-magic-link-mount';
import { blockMagicLinkWeb as web } from '@repo/design-system/ui/web/internal/block-magic-link.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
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

const writeWebClipboard = (value: string) => navigator.clipboard.writeText(value);

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function envelope<M>(h: Html.H<M>) {
  return h.svg
    .attrs({
      viewBox: '0 0 96 72',
      fill: 'none',
      'stroke-width': '2',
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
      'aria-hidden': 'true',
      class: css(web.envelopeSvg),
    })
    .children(
      h.rect.attrs({
        x: '22',
        y: '2',
        width: '52',
        height: '34',
        rx: '3',
        stroke: 'var(--warning-fill)',
      }),
      h.path.attrs({
        d: 'M30 12H66M30 19H58',
        stroke: 'var(--warning-fill)',
      }),
      h.path.attrs({
        d: 'M2 22H94V62a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z',
        fill: 'var(--surface)',
        stroke: 'var(--info-fg)',
      }),
      h.path.attrs({
        d: 'M2 22L48 46L94 22',
        stroke: 'var(--info-fg)',
      }),
    );
}

const Control = Html.component(BlockMagicLinkState.blockMagicLinkSpec).make({
  ...BlockMagicLinkState.blockMagicLinkState,
  view: (h, model) => {
    const { props } = h;
    const l = BlockMagicLinkState.magicLinkLabels(props);
    const titleId = h.id('magic-link-title');
    const title = (text: string, ...extra: ReadonlyArray<stylex.StyleXStyles | false>) =>
      h.h2
        .class(css(web.title, ...extra))
        .attr('id', titleId)
        .attr('data-step-title', '')
        .attr('tabindex', '-1')
        .children(text);

    const lede = (content: string, ...extra: ReadonlyArray<stylex.StyleXStyles | false>) =>
      h.p.class(css(web.lede, ...extra)).children(content);

    const method = (
      key: string,
      label: string,
      icon: IconNode,
      message: typeof BlockMagicLinkState.BlockMagicLinkMessage.Type,
      loading: boolean,
    ) =>
      button(h, {
        variant: 'outline',
        loading,
        onPress: message,
        className: css(web.fullBtn),
      })
        .key(key)
        .children(uiIcon(h, { icon, size: 14, className: css(web.btnIcon) }), label);

    const legal = (label: string, href: string) =>
      h.a.attr('href', href).class(css(web.legalLink, blockChromeWeb.hoverInk)).children(label);

    const { copyWord, error, serverError, step } = BlockMagicLinkState.magicLinkView(
      model,
      props,
      l,
    );
    const hasSuggestion = model.suggestion !== null;
    const hasError = error !== null;
    const inputId = h.id('magic-link-email');
    const messageId = h.id('magic-link-email-message');

    const detailNode =
      model.suggestion === null
        ? undefined
        : h.span.children(
            `${l.didYouMean} `,
            h.button
              .attr('type', 'button')
              .class(css(web.suggestBtn, blockChromeWeb.interactive))
              .on('click', BlockMagicLinkState.BlockMagicLinkMessage.AcceptedSuggestion())
              .children(model.suggestion),
            l.keepTyped,
          );

    let msgRole: 'alert' | 'status' | undefined;
    if (hasError) {
      msgRole = 'alert';
    } else if (hasSuggestion) {
      msgRole = 'status';
    }

    const askForm = h.form
      .key('ask')
      .class(css(web.col))
      .attr('novalidate', '')
      .on('submit', BlockMagicLinkState.BlockMagicLinkMessage.Submitted(), { preventDefault: true })
      .children(
        h.span
          .class(css(web.logoTile))
          .attr('aria-hidden', 'true')
          .children(uiIcon(h, { icon: Sprout, size: 18, className: css(web.logoIcon) })),
        title(l.title, web.titleMt3),
        lede(l.lede),
        h.div
          .class(css(web.methods))
          .children(
            method(
              'work',
              l.workAccount,
              Building2,
              BlockMagicLinkState.BlockMagicLinkMessage.UsedWorkAccount(),
              props.pending === 'workAccount',
            ),
            method(
              'sso',
              l.sso,
              ShieldCheck,
              BlockMagicLinkState.BlockMagicLinkMessage.UsedSso(),
              props.pending === 'sso',
            ),
          ),
        h.div
          .class(css(web.divider))
          .children(
            h.span.class(css(web.dividerLine)).attr('aria-hidden', 'true'),
            l.orEmail,
            h.span.class(css(web.dividerLine)).attr('aria-hidden', 'true'),
          ),
        h.div.class(css(web.field)).children(
          h.label.attr('for', inputId).class(css(web.fieldLabel)).children(l.workEmail),
          input(h, { className: css(web.emailInput) })
            .attrs({
              id: inputId,
              type: 'email',
              name: 'email',
              autocomplete: 'email',
              inputmode: 'email',
              placeholder: l.emailPlaceholder,
              'aria-invalid': hasError ? 'true' : undefined,
              'aria-describedby': hasError || hasSuggestion ? messageId : undefined,
            })
            .value(model.email)
            .on('input', ({ value }) =>
              BlockMagicLinkState.BlockMagicLinkMessage.Edited({ value }),
            ),
          h.p
            .class(css(web.fieldMsg, hasError && web.fieldError))
            .attr('id', messageId)
            .attr('role', msgRole)
            .children(hasError ? error : (detailNode ?? '')),
        ),
        serverError === ''
          ? ''
          : WebAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              description: serverError,
            }),
        button(h, {
          variant: 'primary',
          loading: props.pending === 'email',
          onPress: BlockMagicLinkState.BlockMagicLinkMessage.Submitted(),
          className: css(web.submitBtn),
        })
          .attr('type', 'submit')
          .children(uiIcon(h, { icon: Mail, size: 14, className: css(web.btnIcon) }), l.submit),
        props.termsHref === ''
          ? ''
          : h.p
              .class(css(web.legal))
              .children(
                `${l.legalLead} `,
                legal(l.terms, props.termsHref),
                ` ${l.and} `,
                legal(l.privacy, props.privacyHref),
                '.',
              ),
      );

    const resend =
      props.resendInSeconds > 0
        ? h.span
            .key('wait')
            .class(css(web.cooldownText, blockChromeWeb.tabular))
            .children(`${l.resendIn} ${props.resendInSeconds} ${l.seconds}`)
        : button(h, {
            variant: 'link',
            loading: props.pending === 'resend',
            onPress: BlockMagicLinkState.BlockMagicLinkMessage.ResentLink(),
            className: css(web.linkBtn),
          })
            .key('resend')
            .children(l.resend);
    const copyIcon = { idle: Copy, copied: CircleCheck, failed: CircleX }[model.copied];

    const sentView = h.div
      .key('sent')
      .class(css(web.col))
      .children(
        h.div.class(css(web.envelopeWrap)).children(envelope(h)),
        title(l.sentTitle, web.titleMt6, web.textCenter),
        h.p
          .class(css(web.lede, web.textCenter))
          .children(
            h.span.children(
              `${l.sentLede} `,
              h.strong.class(css(web.ledeStrong)).children(props.sentTo ?? ''),
              `. ${l.sentLedeEnd}`,
            ),
          ),
        h.div.class(css(web.methods)).children(
          button(h, {
            variant: 'outline',
            element: h.a.attr('href', 'mailto:'),
            className: css(web.fullBtn),
          }).children(
            uiIcon(h, { icon: MailOpen, size: 14, className: css(web.btnIcon) }),
            l.openMail,
          ),
          props.subject === ''
            ? ''
            : button(h, {
                variant: 'outline',
                onPress: BlockMagicLinkState.BlockMagicLinkMessage.CopyPressed(),
                className: css(web.fullBtn),
              }).children(
                uiIcon(h, { icon: copyIcon, size: 14, className: css(web.btnIcon) }),
                h.span.attr('aria-live', 'polite').children(copyWord),
              ),
        ),
        serverError === ''
          ? ''
          : WebAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              icon: CircleAlert,
              description: serverError,
              className: css(web.sentAlert),
            }).key('sent-error'),
        props.notice === ''
          ? ''
          : h.p.key('notice').class(css(web.notice)).attr('role', 'status').children(props.notice),
        h.div.class(css(web.sentFooter)).children(
          button(h, {
            variant: 'link',
            onPress: BlockMagicLinkState.BlockMagicLinkMessage.ChangedEmail(),
            className: css(web.linkBtn),
          }).children(l.changeEmail),
          resend,
        ),
      );

    const doneView = h.div
      .key('done')
      .class(css(web.doneWrap))
      .attr('role', 'status')
      .children(
        h.span
          .class(css(web.doneBadge))
          .attr('aria-hidden', 'true')
          .children(uiIcon(h, { icon: CircleCheck, size: 20, className: css(web.doneIcon) })),
        title(l.doneTitle, web.titleMt4),
        lede(l.doneLede, web.ledeMax),
      );

    const sentOrAsk = props.sentTo === undefined ? askForm : sentView;

    return h.section
      .class(css(web.card), props.className)
      .attr('aria-labelledby', titleId)
      .onMount(magicLinkFocusTitle({ step }))
      .children(props.done ? doneView : sentOrAsk);
  },
});

/**
 * Passwordless sign-in: the user asks for a link by email, then checks the
 * inbox. The block checks the address and offers a fix for a mistyped domain;
 * the caller sends the link and answers each intent.
 */
export function blockMagicLink<M>(h: Html.H<M>, options: BlockMagicLinkOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: BlockMagicLinkState.blockMagicLinkProps(options, { writeText: writeWebClipboard }),
    onEmit: BlockMagicLinkState.blockMagicLinkEmit(options),
  });
}
