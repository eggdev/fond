import * as Native from '@effect/ui-native/Native';
import * as BlockBillingOverviewData from '@repo/design-system/ui/block-billing-overview-data';
import type { BlockBillingOverviewOptions } from '@repo/design-system/ui/block-billing-overview-options';
import * as BlockBillingOverviewState from '@repo/design-system/ui/block-billing-overview-state';
import { input } from '@repo/design-system/ui/native/input';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockBillingOverviewParts from '@repo/design-system/ui/native/internal/block-billing-overview-parts';
import { radioGroup } from '@repo/design-system/ui/native/radio-group';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockBillingLists,
  blockBillingListsNative,
} from '@repo/design-system/ui/native/styles/block-billing-lists';
import {
  blockBillingOverview as blockBillingOverviewStyles,
  blockBillingOverviewNative,
} from '@repo/design-system/ui/native/styles/block-billing-overview';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...BlockBillingOverviewState.blockBillingOverviewSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockBillingOverviewState.blockBillingOverviewState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockBillingOverviewStyles(theme);
    const lists = blockBillingLists(theme);
    const listsOver = blockBillingListsNative(theme);
    const over = blockBillingOverviewNative(theme);
    const chrome = blockChrome(theme);
    const { plan, upgrade, atTop, meters, cardLabel } =
      BlockBillingOverviewState.blockBillingOverviewView(model);

    const field = (
      id: string,
      label: string,
      value: string,
      onInput: (value: string) => typeof BlockBillingOverviewState.BlockBillingOverviewMessage.Type,
      look: { readonly placeholder: string; readonly numeric: boolean; readonly max: number },
    ) =>
      h.view
        .key(id)
        .style(own.field.view)
        .children(
          h.text.style(own.fieldLabel.text).children(label),
          input(h, { size: 'sm' })
            .prop('accessibilityLabel', label)
            .prop('autoCorrect', false)
            .prop('autoCapitalize', 'none')
            .prop('placeholder', look.placeholder)
            .prop('keyboardType', look.numeric ? 'number-pad' : 'default')
            .prop('maxLength', look.max)
            .value(value)
            .on('input', ({ value: next }: { readonly value: string }) => onInput(next))
            .on('submit', () => BlockBillingOverviewState.BlockBillingOverviewMessage.SavedCard()),
        );

    const plansPanel = h.view.style(own.plans.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style(own.switchTitle.text)
        .children('Switch plan'),
      radioGroup(h, {
        key: 'billing-plan',
        value: model.pick,
        variant: 'card',
        attrs: { 'aria-label': 'Switch plan' },
        onValueChange: (next) =>
          BlockBillingOverviewState.BlockBillingOverviewMessage.PickedPlan({ plan: next }),
        view: (g) =>
          g.root().children(
            BlockBillingOverviewData.PLANS.map((p) =>
              g.item(p.id, {
                label: `${p.name}${p.id === model.plan ? ' (current)' : ''}`,
                description: `${p.practitioners} practitioners, ${BlockBillingOverviewData.int(p.texts)} texts, ${p.gb} GB, ${BlockBillingOverviewData.usd0(p.price)} a month`,
              }),
            ),
          ),
      }),
      h.view.style(own.buttonRow.view).children(
        AgentKit.textButton(h, {
          label: 'Confirm plan',
          variant: 'primary',
          disabled: model.pick === model.plan,
          onPress: BlockBillingOverviewState.BlockBillingOverviewMessage.ConfirmedPlan(),
        }),
        AgentKit.textButton(h, {
          label: 'Cancel plan change',
          text: 'Cancel',
          variant: 'ghost',
          onPress: BlockBillingOverviewState.BlockBillingOverviewMessage.ClosedPlans(),
        }),
      ),
    );

    const planActions = h.view.style(own.actions.view).children(
      AgentKit.textButton(h, {
        label: 'Upgrade',
        variant: 'primary',
        disabled: atTop,
        onPress: BlockBillingOverviewState.BlockBillingOverviewMessage.OpenedPlans({
          plan: upgrade.id,
        }),
      }),
      AgentKit.textButton(h, {
        label: 'See all plans',
        variant: 'ghost',
        onPress: BlockBillingOverviewState.BlockBillingOverviewMessage.OpenedPlans({
          plan: plan.id,
        }),
      }),
    );

    const practitioners = `${plan.practitioners} ${plan.practitioners === 1 ? 'practitioner' : 'practitioners'}`;
    const planCell = h.view.style(own.planCell.view).children(
      h.view.style({ ...own.planTop.view, ...over.planTop.view }).children(
        h.view.children(
          h.text.style(own.kicker.text).children('Current plan'),
          h.text
            .prop('accessibilityRole', 'header')
            .style({ ...own.planName.view, ...own.planName.text })
            .children(plan.name),
        ),
        h.text.style(own.price.text).children(
          h.text.style({ ...own.priceFigure.text, fontVariant: ['tabular-nums'] }).children(
            rollingNumber(h, {
              key: 'plan-price',
              text: BlockBillingOverviewData.usd0(plan.price),
            }),
          ),
          ' a month',
        ),
      ),
      h.text.style(own.renews.text).children('Billed monthly, renews Dec 1, 2026'),
      h.view
        .style(own.chips.view)
        .children(
          [
            practitioners,
            `${BlockBillingOverviewData.int(plan.texts)} texts a month`,
            `${plan.gb} GB of files`,
          ].map((t) =>
            h.view.key(t).style(own.chip.view).children(h.text.style(own.chip.text).children(t)),
          ),
        ),
      model.panel === 'plans' ? plansPanel : planActions,
      model.notice !== null &&
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style(own.notice.text)
          .children(model.notice),
    );

    const cardForm = h.view
      .prop('accessibilityLabel', 'Update card')
      .style(own.form.view)
      .children(
        field(
          'billing-number',
          'Card number',
          model.draftNumber,
          (value) => BlockBillingOverviewState.BlockBillingOverviewMessage.EditedNumber({ value }),
          { placeholder: '•••• •••• •••• ••••', numeric: true, max: 23 },
        ),
        h.view.style(own.formPair.view).children(
          field(
            'billing-expiry',
            'Expiry',
            model.draftExpiry,
            (value) =>
              BlockBillingOverviewState.BlockBillingOverviewMessage.EditedExpiry({ value }),
            { placeholder: 'MM/YY', numeric: false, max: 5 },
          ),
          field(
            'billing-holder',
            'Name on card',
            model.draftHolder,
            (value) =>
              BlockBillingOverviewState.BlockBillingOverviewMessage.EditedHolder({ value }),
            { placeholder: '', numeric: false, max: 80 },
          ),
        ),
        model.cardError !== null &&
          h.text
            .prop('accessibilityLiveRegion', 'assertive')
            .style(own.errorText.text)
            .children(model.cardError),
        h.view.style(own.buttonRow.view).children(
          AgentKit.textButton(h, {
            label: 'Save card',
            variant: 'primary',
            onPress: BlockBillingOverviewState.BlockBillingOverviewMessage.SavedCard(),
          }),
          AgentKit.textButton(h, {
            label: 'Cancel card update',
            text: 'Cancel',
            variant: 'ghost',
            onPress: BlockBillingOverviewState.BlockBillingOverviewMessage.ClosedCard(),
          }),
        ),
      );

    const cardCell = h.view.style(own.cardCell.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style(own.cardTitle.text)
        .children('Payment method'),
      model.panel === 'card'
        ? cardForm
        : h.view.style({ ...own.cardRow.view, ...over.cardRow.view }).children(
            BlockBillingOverviewParts.cardArt(h, {
              label: cardLabel,
              last4: model.last4,
              holder: model.holder,
              expiry: model.expiry,
            }),
            AgentKit.textButton(h, {
              label: 'Update card',
              variant: 'outline',
              onPress: BlockBillingOverviewState.BlockBillingOverviewMessage.OpenedCard(),
            }),
          ),
    );

    const usageCell = h.view
      .style({ ...lists.usageCell.view, ...listsOver.usageCell.view })
      .children(
        h.view
          .style(lists.usageHead.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(lists.usageTitle.text)
              .children('Usage this period'),
            h.text.style(lists.usageRange.text).children('Nov 1 to Nov 30'),
          ),
        meters.map((meter) => BlockBillingOverviewParts.meterRow(h, meter)),
      );

    const invoiceCell = h.view.style(lists.invoiceCell.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style(lists.invoiceTitle.text)
        .children('Invoices'),
      h.view
        .prop('accessibilityLabel', 'Invoices')
        .style(lists.invoices.view)
        .children(
          BlockBillingOverviewData.INVOICES.map((inv) =>
            BlockBillingOverviewParts.invoiceRow(h, inv),
          ),
        ),
    );

    return h.view
      .key('billing-overview')
      .prop('accessibilityLabel', 'Billing')
      .style({ ...chrome.card.view, ...own.card.view })
      .children(
        h.view
          .style(own.head.view)
          .children(
            h.text.prop('accessibilityRole', 'header').style(own.title.text).children('Billing'),
            h.text.style(own.subtitle.text).children('Harbour Street Physio'),
          ),
        planCell,
        cardCell,
        usageCell,
        invoiceCell,
      );
  },
});

/**
 * Billing overview: the plan, the card on file, usage against the plan's
 * limits and past invoices, with plan switching and a card update in place.
 */
export function blockBillingOverview<M>(h: ThemedH<M>, options: BlockBillingOverviewOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
