import * as BlockWebhookTesterData from '@repo/design-system/ui/block-webhook-tester-data';
import type { BlockWebhookTesterOptions } from '@repo/design-system/ui/block-webhook-tester-options';
import * as BlockWebhookTesterState from '@repo/design-system/ui/block-webhook-tester-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockWebhookTester as s } from '@repo/design-system/ui/styles/block-webhook-tester';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockWebhookTesterSections from '@repo/design-system/ui/web/internal/block-webhook-tester-sections';
import { blockWebhookTesterWeb as web } from '@repo/design-system/ui/web/internal/block-webhook-tester.stylex';
import { kbd } from '@repo/design-system/ui/web/kbd';
import { select } from '@repo/design-system/ui/web/select';
import * as stylex from '@stylexjs/stylex';
import { Html, HtmlKeyboard } from 'effect/ui/html';
import { CircleCheck, Eye, EyeOff, LoaderCircle, PenLine, Send, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockWebhookTesterState.blockWebhookTesterSpec).make({
  ...BlockWebhookTesterState.blockWebhookTesterState,
  view: (h, model) => {
    const {
      checked,
      endpointValid,
      busy,
      canSend,
      statusMessage,
      sendLabel,
      done1,
      done2,
      activeStep,
      responseSub,
    } = BlockWebhookTesterState.blockWebhookTesterView(model);
    const lines = model.text.split('\n');
    const widest = Math.max(0, ...lines.map((l) => l.length));

    const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChromeWeb.buttonReset,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const steps = [
      {
        label: 'Signed',
        sub: 'HMAC SHA-256',
        icon: PenLine,
        done: done1 || model.phase === 'sending',
      },
      { label: 'Sent', sub: 'POST', icon: Send, done: done2 },
      { label: 'Response', sub: responseSub, icon: CircleCheck, done: done2 },
    ] as const;

    const stepper = h.ol
      .attr('aria-label', 'Progress of the test')
      .class(css(s.stepper, web.listReset))
      .children(
        steps.map((step, i) => {
          const isActive = activeStep === i;
          const nextStep = steps[i + 1];
          const lineDone = nextStep !== undefined && nextStep.done;
          return h.li
            .key(step.label)
            .attr('aria-current', isActive ? 'step' : undefined)
            .class(css(s.step, i === steps.length - 1 && s.stepLast))
            .children(
              h.div.class(css(s.stepTop)).children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    css(
                      s.stepBadge,
                      step.done && s.stepBadgeDone,
                      !step.done && isActive && s.stepBadgeActive,
                    ),
                  )
                  .children(
                    icon(h, {
                      icon: isActive ? LoaderCircle : step.icon,
                      size: 12,
                      className: css(isActive && web.spin),
                    }),
                  ),
                i < steps.length - 1
                  ? h.span
                      .attr('aria-hidden', 'true')
                      .class(css(s.stepLine, lineDone && s.stepLineDone))
                  : '',
              ),
              h.span.class(css(s.stepLabel)).children(step.label),
              h.span.class(css(s.stepSub)).children(step.sub),
            );
        }),
      );

    return h.section
      .attr('aria-label', 'Webhook tester')
      .class(css(blockChrome.card), h.props.className)
      .on(
        'keydown',
        HtmlKeyboard.shortcuts([
          {
            key: 'Enter',
            mod: true,
            whileTyping: true,
            message: BlockWebhookTesterState.BlockWebhookTesterMessage.SendPressed(),
          },
        ]),
      )
      .children(
        h.div
          .class(css(s.header))
          .children(
            h.div
              .class(css(s.headerText))
              .children(
                h.h2.class(css(blockChrome.title)).children('Test a webhook'),
                h.p
                  .class(css(s.subtitle))
                  .children(
                    'Send a signed sample event to your endpoint and check that it answers 2xx.',
                  ),
              ),
            stepper,
          ),
        h.div.class(css(s.controls, web.controlsGrid)).children(
          h.div.class(css(s.field, s.endpointField)).children(
            h.label
              .attr('for', 'webhook-tester-endpoint')
              .class(css(s.fieldLabel))
              .children('Endpoint'),
            h.div.class(css(s.endpointRow)).children(
              h.span.class(css(s.methodPill)).children('POST'),
              input(h, { className: css(s.endpointInput) })
                .attr('id', 'webhook-tester-endpoint')
                .attr('autocomplete', 'off')
                .attr('spellcheck', 'false')
                .attr('aria-invalid', endpointValid ? undefined : 'true')
                .attr('aria-describedby', 'webhook-tester-status')
                .value(model.endpoint)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockWebhookTesterState.BlockWebhookTesterMessage.TypedEndpoint({ value }),
                ),
            ),
          ),
          h.div.class(css(s.field, s.eventField)).children(
            h.label.attr('for', 'webhook-tester-event').class(css(s.fieldLabel)).children('Event'),
            select(h, {
              key: 'webhook-tester-event',
              id: 'webhook-tester-event',
              value: model.event,
              onValueChange: (value) =>
                BlockWebhookTesterState.BlockWebhookTesterMessage.PickedEvent({ value }),
              items: BlockWebhookTesterData.EVENTS,
              view: (sel) => [
                sel.trigger(
                  {
                    className: css(web.selectTrigger),
                    attrs: { id: 'webhook-tester-event', 'aria-label': 'Event' },
                  },
                  sel.value(),
                ),
                sel.content(
                  {},
                  ...BlockWebhookTesterData.EVENTS.map((e) => sel.item({ value: e.value })),
                ),
              ],
            }),
          ),
          h.div.class(css(s.field, s.secretField)).children(
            h.span
              .attr('id', 'webhook-tester-secret-label')
              .class(css(s.fieldLabel))
              .children('Signing secret'),
            h.div.class(css(s.secretBox)).children(
              h.span
                .attr('aria-labelledby', 'webhook-tester-secret-label')
                .class(css(s.secretText, blockChromeWeb.truncate))
                .children(
                  model.secretShown
                    ? BlockWebhookTesterData.TESTER_SECRET
                    : BlockWebhookTesterData.TESTER_MASKED,
                ),
              h.button
                .attr('type', 'button')
                .attr(
                  'aria-label',
                  model.secretShown ? 'Hide signing secret' : 'Show signing secret',
                )
                .attr('aria-pressed', model.secretShown ? 'true' : 'false')
                .class(button(s.iconBtn, blockChromeWeb.hoverFill))
                .on('click', BlockWebhookTesterState.BlockWebhookTesterMessage.ToggledSecret())
                .children(icon(h, { icon: model.secretShown ? EyeOff : Eye, size: 14 })),
              copyButton(h, {
                key: 'webhook-tester-copy-secret',
                value: BlockWebhookTesterData.TESTER_SECRET,
                label: 'Copy signing secret',
              }),
            ),
          ),
        ),
        h.div.class(css(s.editorSection)).children(
          h.div.class(css(s.editorBox, web.editorScroll, !checked.ok && s.editorBoxError)).children(
            h.div.class(css(web.editorInner)).children(
              h.div
                .attr('aria-hidden', 'true')
                .class(css(s.gutter, web.gutterSticky))
                .children(lines.map((_, i) => h.div.key(String(i)).children(String(i + 1)))),
              h.textarea
                .attr('aria-label', 'Test payload, JSON')
                .attr('aria-invalid', checked.ok ? undefined : 'true')
                .attr('aria-describedby', 'webhook-tester-status')
                .attr('spellcheck', 'false')
                .attr('autocomplete', 'off')
                .attr('autocapitalize', 'off')
                .attr('wrap', 'off')
                .class(css(s.textarea, web.textareaWeb))
                .style({ height: `${lines.length * 20 + 16}px`, minWidth: `${widest + 4}ch` })
                .value(model.text)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockWebhookTesterState.BlockWebhookTesterMessage.TypedPayload({ value }),
                ),
            ),
          ),
          h.div.class(css(s.statusBar)).children(
            h.p
              .attr('id', 'webhook-tester-status')
              .attr('role', 'status')
              .class(css(s.statusRow, checked.ok && endpointValid ? s.statusOk : s.statusErr))
              .children(
                icon(h, {
                  icon: checked.ok && endpointValid ? CircleCheck : TriangleAlert,
                  size: 14,
                }),
                h.span.class(css(blockChromeWeb.truncate)).children(statusMessage),
              ),
            h.button
              .attr('type', 'button')
              .disabled(!checked.ok)
              .class(
                button(
                  blockChrome.h8,
                  blockChrome.semibold,
                  blockChrome.ghostOnFg,
                  blockChromeWeb.hoverFill,
                  !checked.ok && blockChrome.disabled,
                  !checked.ok && blockChromeWeb.disabled,
                ),
              )
              .on('click', BlockWebhookTesterState.BlockWebhookTesterMessage.Formatted())
              .children('Format'),
          ),
        ),
        h.div.class(css(s.sendRow)).children(
          h.p
            .class(css(s.shortcutHint))
            .children(
              kbd(h).children('Ctrl'),
              kbd(h).children('Enter'),
              'to send, or Cmd on a Mac',
            ),
          h.button
            .attr('type', 'button')
            .disabled(!canSend)
            .attr('aria-keyshortcuts', 'Control+Enter Meta+Enter')
            .class(
              button(
                blockChrome.h9,
                blockChrome.semibold,
                blockChrome.primary,
                !canSend && blockChrome.disabled,
                !canSend && blockChromeWeb.disabled,
              ),
            )
            .on('click', BlockWebhookTesterState.BlockWebhookTesterMessage.SendPressed())
            .children(
              icon(h, {
                icon: busy ? LoaderCircle : Send,
                size: 14,
                className: css(busy && web.spin),
              }),
              sendLabel,
            ),
        ),
        BlockWebhookTesterSections.renderTesterResult(h, model),
        BlockWebhookTesterSections.renderTesterDeliveries(h, model),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.notice),
      );
  },
});

/**
 * Webhook tester: edit a JSON test payload, sign it with HMAC-SHA-256, send it
 * to a simulated endpoint, inspect response body/headers/request and retry failures.
 */
export function blockWebhookTester<M>(h: Html.H<M>, options: BlockWebhookTesterOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
