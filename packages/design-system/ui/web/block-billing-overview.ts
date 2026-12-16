import * as BlockBillingOverviewData from '@repo/design-system/ui/block-billing-overview-data';
import type { BlockBillingOverviewOptions } from '@repo/design-system/ui/block-billing-overview-options';
import * as BlockBillingOverviewState from '@repo/design-system/ui/block-billing-overview-state';
import { blockBillingLists as l } from '@repo/design-system/ui/styles/block-billing-lists';
import { blockBillingOverview as s } from '@repo/design-system/ui/styles/block-billing-overview';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockBillingOverviewParts from '@repo/design-system/ui/web/internal/block-billing-overview-parts';
import { blockBillingOverviewWeb as web } from '@repo/design-system/ui/web/internal/block-billing-overview.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Html } from 'effect/ui/html';

const Control = Html.component(BlockBillingOverviewState.blockBillingOverviewSpec).make({
  ...BlockBillingOverviewState.blockBillingOverviewState,
  view: (h, model) => {
    const { plan, upgrade, atTop, meters, cardLabel } =
      BlockBillingOverviewState.blockBillingOverviewView(model);

    const chips = h.div
      .class(AgentKit.css(s.chips))
      .children(
        [
          `${plan.practitioners} ${plan.practitioners === 1 ? 'practitioner' : 'practitioners'}`,
          `${BlockBillingOverviewData.int(plan.texts)} texts a month`,
          `${plan.gb} GB of files`,
        ].map((t) => h.span.key(t).class(AgentKit.css(s.chip)).children(t)),
      );

    const plansPanel = h.div.class(AgentKit.css(s.plans)).children(
      h.p.attr('id', 'billing-switch').class(AgentKit.css(s.switchTitle)).children('Switch plan'),
      radioGroup(h, {
        key: 'billing-plan',
        value: model.pick,
        onValueChange: (next) =>
          BlockBillingOverviewState.BlockBillingOverviewMessage.PickedPlan({ plan: next }),
        attrs: { 'aria-labelledby': 'billing-switch' },
        view: (g) =>
          g.root().children(
            BlockBillingOverviewData.PLANS.map((p) => {
              const id = `billing-plan-${p.id}`;
              const on = model.pick === p.id;
              const current = p.id === model.plan ? ' (current)' : '';
              return h.label
                .key(p.id)
                .attr('for', id)
                .class(
                  AgentKit.css(
                    s.planOption,
                    on && s.planOptionOn,
                    on && web.planOptionOn,
                    web.cursor,
                    web.planOptionHover,
                  ),
                )
                .children(
                  g.item(p.id, { id, label: `${p.name}${current}` }),
                  h.span
                    .class(AgentKit.css(s.planCopy))
                    .children(
                      h.span.class(AgentKit.css(s.planOptionName)).children(p.name, current),
                      h.span
                        .class(AgentKit.css(s.planOptionDetail))
                        .children(
                          `${p.practitioners} practitioners, ${BlockBillingOverviewData.int(p.texts)} texts, ${p.gb} GB`,
                        ),
                    ),
                  h.span
                    .class(AgentKit.css(s.planOptionPrice, web.tabular))
                    .children(`${BlockBillingOverviewData.usd0(p.price)} a month`),
                );
            }),
          ),
      }),
      h.div.class(AgentKit.css(s.buttonRow)).children(
        h.button
          .attr('type', 'button')
          .disabled(model.pick === model.plan)
          .class(
            BlockBillingOverviewParts.button(
              blockChrome.primary,
              s.h9,
              ...BlockBillingOverviewParts.dimmed(model.pick === model.plan),
            ),
          )
          .on('click', BlockBillingOverviewState.BlockBillingOverviewMessage.ConfirmedPlan())
          .children('Confirm plan'),
        h.button
          .attr('type', 'button')
          .class(
            BlockBillingOverviewParts.button(
              blockChrome.ghost,
              s.h9,
              blockChromeWeb.hoverFill,
              blockChromeWeb.hoverInk,
            ),
          )
          .on('click', BlockBillingOverviewState.BlockBillingOverviewMessage.ClosedPlans())
          .children('Cancel'),
      ),
    );

    const planActions = h.div.class(AgentKit.css(s.actions)).children(
      h.button
        .attr('type', 'button')
        .disabled(atTop)
        .class(
          BlockBillingOverviewParts.button(
            blockChrome.primary,
            s.h9,
            ...BlockBillingOverviewParts.dimmed(atTop),
          ),
        )
        .on(
          'click',
          BlockBillingOverviewState.BlockBillingOverviewMessage.OpenedPlans({ plan: upgrade.id }),
        )
        .children('Upgrade'),
      h.button
        .attr('type', 'button')
        .class(
          BlockBillingOverviewParts.button(blockChrome.ghostOnFg, s.h9, blockChromeWeb.hoverFill),
        )
        .on(
          'click',
          BlockBillingOverviewState.BlockBillingOverviewMessage.OpenedPlans({ plan: plan.id }),
        )
        .children('See all plans'),
    );

    const planCell = h.div.class(AgentKit.css(s.planCell, web.ruleBeside)).children(
      h.div.class(AgentKit.css(s.planTop)).children(
        h.div.children(
          h.p.class(AgentKit.css(s.kicker)).children('Current plan'),
          h.h3.class(AgentKit.css(s.planName, web.tight)).children(plan.name),
        ),
        h.p.class(AgentKit.css(s.price)).children(
          h.span.class(AgentKit.css(s.priceFigure, web.tabular)).children(
            rollingNumber(h, {
              key: 'plan-price',
              text: BlockBillingOverviewData.usd0(plan.price),
            }),
          ),
          ' a month',
        ),
      ),
      h.p.class(AgentKit.css(s.renews)).children('Billed monthly, renews Dec 1, 2026'),
      chips,
      model.panel === 'plans' ? plansPanel : planActions,
      model.notice === null
        ? ''
        : h.p.attr('role', 'status').class(AgentKit.css(s.notice)).children(model.notice),
    );

    const cardForm = h.form
      .class(AgentKit.css(s.form))
      .attr('aria-label', 'Update card')
      .on('submit', BlockBillingOverviewState.BlockBillingOverviewMessage.SavedCard(), {
        preventDefault: true,
      })
      .children(
        BlockBillingOverviewParts.field(h, {
          id: 'billing-number',
          label: 'Card number',
          value: model.draftNumber,
          invalid: model.cardError !== null,
          onInput: (value) =>
            BlockBillingOverviewState.BlockBillingOverviewMessage.EditedNumber({ value }),
          extra: { inputmode: 'numeric', placeholder: '•••• •••• •••• ••••', maxlength: '23' },
        }),
        h.div.class(AgentKit.css(s.formPair, web.formPair)).children(
          BlockBillingOverviewParts.field(h, {
            id: 'billing-expiry',
            label: 'Expiry',
            value: model.draftExpiry,
            invalid: model.cardError !== null,
            onInput: (value) =>
              BlockBillingOverviewState.BlockBillingOverviewMessage.EditedExpiry({ value }),
            extra: { placeholder: 'MM/YY', maxlength: '5' },
          }),
          BlockBillingOverviewParts.field(h, {
            id: 'billing-holder',
            label: 'Name on card',
            value: model.draftHolder,
            invalid: model.cardError !== null,
            onInput: (value) =>
              BlockBillingOverviewState.BlockBillingOverviewMessage.EditedHolder({ value }),
          }),
        ),
        model.cardError === null
          ? ''
          : h.p.attr('role', 'alert').class(AgentKit.css(s.errorText)).children(model.cardError),
        h.div.class(AgentKit.css(s.buttonRow)).children(
          h.button
            .attr('type', 'submit')
            .class(BlockBillingOverviewParts.button(blockChrome.primary, s.h8))
            .children('Save card'),
          h.button
            .attr('type', 'button')
            .class(
              BlockBillingOverviewParts.button(
                blockChrome.ghost,
                s.h8,
                blockChromeWeb.hoverFill,
                blockChromeWeb.hoverInk,
              ),
            )
            .on('click', BlockBillingOverviewState.BlockBillingOverviewMessage.ClosedCard())
            .children('Cancel'),
        ),
      );

    const cardCell = h.div.class(AgentKit.css(s.cardCell)).children(
      h.h3.class(AgentKit.css(s.cardTitle)).children('Payment method'),
      model.panel === 'card'
        ? cardForm
        : h.div.class(AgentKit.css(s.cardRow)).children(
            BlockBillingOverviewParts.cardArt(h, {
              label: cardLabel,
              last4: model.last4,
              holder: model.holder,
              expiry: model.expiry,
            }),
            h.button
              .attr('type', 'button')
              .class(
                BlockBillingOverviewParts.button(
                  blockChrome.outline,
                  s.h9,
                  s.updateCard,
                  blockChromeWeb.hoverFill,
                ),
              )
              .on('click', BlockBillingOverviewState.BlockBillingOverviewMessage.OpenedCard())
              .children('Update card'),
          ),
    );

    const usageCell = h.div.class(AgentKit.css(l.usageCell, web.ruleBeside)).children(
      h.div
        .class(AgentKit.css(l.usageHead))
        .children(
          h.h3.class(AgentKit.css(l.usageTitle)).children('Usage this period'),
          h.p.class(AgentKit.css(l.usageRange)).children('Nov 1 to Nov 30'),
        ),
      meters.map((meter) => BlockBillingOverviewParts.meterRow(h, meter)),
    );

    const invoiceCell = h.div.class(AgentKit.css(l.invoiceCell)).children(
      h.h3.class(AgentKit.css(l.invoiceTitle)).children('Invoices'),
      h.ul
        .attr('aria-label', 'Invoices')
        .class(AgentKit.css(l.invoices, web.listReset))
        .children(
          BlockBillingOverviewData.INVOICES.map((inv) =>
            BlockBillingOverviewParts.invoiceRow(h, inv),
          ),
        ),
    );

    return h.section
      .attr('aria-labelledby', 'billing-title')
      .class(AgentKit.css(blockChrome.card, s.card))
      .children(
        h.header
          .class(AgentKit.css(s.head))
          .children(
            h.h2
              .attr('id', 'billing-title')
              .class(AgentKit.css(s.title, web.tight))
              .children('Billing'),
            h.p.class(AgentKit.css(s.subtitle)).children('Harbour Street Physio'),
          ),
        h.div.class(AgentKit.css(web.grid)).children(planCell, cardCell, usageCell, invoiceCell),
      );
  },
});

/**
 * Billing overview: the plan, the card on file, usage against the plan's
 * limits and past invoices, with plan switching and a card update in place.
 */
export function blockBillingOverview<M>(h: Html.H<M>, options: BlockBillingOverviewOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
