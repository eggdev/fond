import * as BlockPricingCalculatorData from '@repo/design-system/ui/block-pricing-calculator-data';
import type { BlockPricingCalculatorOptions } from '@repo/design-system/ui/block-pricing-calculator-options';
import * as BlockPricingCalculatorState from '@repo/design-system/ui/block-pricing-calculator-state';
import * as BlockUsagePricingData from '@repo/design-system/ui/block-usage-pricing-data';
import * as ChoiceState from '@repo/design-system/ui/choice-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockPricingCalculatorWeb as web } from '@repo/design-system/ui/web/internal/block-pricing-calculator.stylex';
import * as InternalChoiceControl from '@repo/design-system/ui/web/internal/choice-control';
import { slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, Minus, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const pos = (i: number) => (i / (BlockPricingCalculatorData.SEAT_STOPS.length - 1)) * 100;

const Control = Html.component(BlockPricingCalculatorState.blockPricingCalculatorSpec).make({
  ...BlockPricingCalculatorState.blockPricingCalculatorState,
  view: (h, model) => {
    const { seats, chosen, chosenCents, cards } =
      BlockPricingCalculatorState.blockPricingCalculatorView(model);

    const billingToggle = InternalChoiceControl.ChoiceControl(h, {
      key: 'pricing-calculator-period',
      props: ChoiceState.toggleProps({
        type: 'single',
        value: model.yearly ? 'yearly' : 'monthly',
      }),
      onEmit: {
        Changed: ({ values }) => {
          const [value = ''] = values;
          return value === ''
            ? undefined
            : BlockPricingCalculatorState.BlockPricingCalculatorMessage.ChangedPeriod({
                yearly: value === 'yearly',
              });
        },
      },
      view: (p) =>
        h.div
          .class(css(web.toggleGroup, web.toggleWrap))
          .attrs({
            role: 'radiogroup',
            'aria-label': 'Billing period',
            'data-choice-group': '',
            tabindex: '0',
          })
          .onMount(InternalChoiceControl.choiceNavigation({ mode: 'single' }))
          .children(
            (['monthly', 'yearly'] as const).map((period) => {
              const checked = p.values.includes(period);
              return p
                .button(h.button, period, false)
                .key(period)
                .class(
                  css(
                    web.toggleItem,
                    checked && web.toggleItemOn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                  ),
                )
                .attrs({
                  type: 'button',
                  role: 'radio',
                  'aria-checked': checked ? 'true' : 'false',
                  'data-choice-item': '',
                  'data-state': checked ? 'on' : 'off',
                  tabindex: '-1',
                })
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(css(web.toggleIndicator, checked && web.toggleIndicatorOn)),
                  h.span
                    .class(css(web.toggleLabel))
                    .children(
                      period === 'monthly' ? 'Monthly' : 'Yearly',
                      period === 'yearly' && h.span.class(css(web.saveNote)).children('Save 20%'),
                    ),
                );
            }),
          ),
    });

    return h.section
      .attr('aria-labelledby', 'pricing-calculator-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.div.class(css(web.inner)).children(
          h.header
            .class(css(web.header))
            .children(
              h.h2
                .attr('id', 'pricing-calculator-title')
                .class(css(web.title))
                .children('Pay for the practitioners you have'),
              h.p
                .class(css(web.subtitle))
                .children(
                  'Every plan includes the booking page, reminders and patient records. Front desk staff are free.',
                ),
            ),
          h.div.class(css(web.controlsGrid)).children(
            h.div.class(css(web.sliderGroup)).children(
              button(h, {
                variant: 'outline',
                size: 'icon',
                disabled: model.index === 0,
                className: css(web.stepButton),
                onPress: BlockPricingCalculatorState.BlockPricingCalculatorMessage.ChangedSeats({
                  index: model.index - 1,
                }),
              })
                .attr('aria-label', 'Fewer practitioners')
                .children(icon(h, { icon: Minus, size: 16 })),
              h.div.class(css(web.sliderWrap)).children(
                h.div.class(css(web.control)).children(
                  h.div
                    .class(css(web.controlHead))
                    .children(
                      h.span.class(css(web.controlLabel)).children('Practitioners on your team'),
                      h.span
                        .class(css(web.controlValue))
                        .children(
                          BlockUsagePricingData.plural(seats, 'practitioner', 'practitioners'),
                        ),
                    ),
                  slider(h, {
                    key: 'pricing-calculator-seats',
                    value: [model.index],
                    min: 0,
                    max: BlockPricingCalculatorData.SEAT_STOPS.length - 1,
                    step: 1,
                    onValueChange: (values) => {
                      const first = values[0];
                      return first === undefined
                        ? undefined
                        : BlockPricingCalculatorState.BlockPricingCalculatorMessage.ChangedSeats({
                            index: first,
                          });
                    },
                    attrs: { 'aria-label': 'Practitioners on your team' },
                  }),
                ),
                h.div
                  .attr('aria-hidden', 'true')
                  .class(css(web.scale))
                  .children(
                    BlockPricingCalculatorData.SEAT_TICKS.map((i) =>
                      h.span
                        .key(`tick-${i}`)
                        .class(
                          css(
                            web.tick,
                            i === BlockPricingCalculatorData.SEAT_STOPS.length - 1
                              ? web.tickEnd
                              : i > 0 && web.tickCenter,
                          ),
                        )
                        .attr('style', `left:${pos(i)}%`)
                        .children(String(BlockPricingCalculatorData.SEAT_STOPS[i])),
                    ),
                  ),
              ),
              button(h, {
                variant: 'outline',
                size: 'icon',
                disabled: model.index === BlockPricingCalculatorData.SEAT_STOPS.length - 1,
                className: css(web.stepButton),
                onPress: BlockPricingCalculatorState.BlockPricingCalculatorMessage.ChangedSeats({
                  index: model.index + 1,
                }),
              })
                .attr('aria-label', 'More practitioners')
                .children(icon(h, { icon: Plus, size: 16 })),
            ),
            billingToggle,
          ),
          h.p
            .attr('aria-live', 'polite')
            .class(css(blockChromeWeb.srOnly))
            .children(
              `${chosen.name} for ${BlockUsagePricingData.plural(seats, 'practitioner', 'practitioners')}: ${BlockUsagePricingData.money(chosenCents)} a month.`,
            ),
          h.div.class(css(web.plansGrid)).children(
            cards.map((card) => {
              let actionBtn;
              if (!card.fit) {
                actionBtn = button(h, {
                  variant: 'secondary',
                  className: css(web.mutedBtn),
                  onPress: BlockPricingCalculatorState.BlockPricingCalculatorMessage.UsedSeats({
                    seats: card.plan.cap,
                  }),
                }).children(`Use ${BlockUsagePricingData.count(card.plan.cap)} seats`);
              } else if (card.isChosen) {
                actionBtn = button(h, {
                  variant: 'primary',
                  className: css(web.fullWidthBtn),
                })
                  .attr('aria-pressed', 'true')
                  .children(icon(h, { icon: Check, size: 16 }), `${card.plan.name} chosen`);
              } else {
                actionBtn = button(h, {
                  variant: 'outline',
                  className: css(web.fullWidthBtn),
                  onPress: BlockPricingCalculatorState.BlockPricingCalculatorMessage.ChosePlan({
                    plan: card.plan.id,
                  }),
                })
                  .attr('aria-pressed', 'false')
                  .children(`Choose ${card.plan.name}`);
              }
              return h.article
                .key(card.plan.id)
                .class(
                  css(
                    web.planCard,
                    card.isChosen ? web.planCardChosen : !card.fit && web.planCardMuted,
                  ),
                )
                .children(
                  h.div.class(css(web.planHead)).children(
                    h.div
                      .class(css(web.planTitleWrap))
                      .children(
                        h.h3.class(css(web.planTitle)).children(card.plan.name),
                        h.p.class(css(web.planTagline)).children(card.copy.tagline),
                      ),
                    card.isRecommended &&
                      badge(h, {
                        label: 'Recommended',
                        className: css(web.recommendedBadge),
                      }),
                  ),
                  h.div.children(
                    h.p
                      .class(css(web.priceRow))
                      .children(
                        h.span
                          .class(css(web.priceValue))
                          .children(BlockUsagePricingData.money(card.perSeat, true)),
                        h.span.class(css(web.priceUnit)).children('per seat a month'),
                      ),
                    h.div
                      .class(css(web.billingBlock))
                      .children(
                        card.fit
                          ? h.div.children(
                              h.p
                                .class(css(web.billingPrimary))
                                .children(
                                  `${BlockUsagePricingData.money(card.total)} a month for ${BlockUsagePricingData.plural(seats, 'seat', 'seats')}`,
                                ),
                              h.p
                                .class(css(web.billingSecondary))
                                .children(
                                  model.yearly
                                    ? `Billed ${BlockUsagePricingData.money(card.total * 12)} a year`
                                    : 'Billed every month',
                                ),
                            )
                          : h.p
                              .class(css(web.billingSecondary))
                              .children(
                                `Holds up to ${BlockUsagePricingData.count(card.plan.cap)} practitioners.`,
                              ),
                      ),
                  ),
                  actionBtn,
                  h.ul
                    .attr('aria-label', `${card.plan.name} includes`)
                    .class(css(web.featureList))
                    .children(
                      card.features.map((f) =>
                        h.li.key(f).children(
                          h.span.class(css(web.featureRow)).children(
                            icon(h, {
                              icon: Check,
                              size: 16,
                              className: css(web.featureIcon),
                            }),
                            f,
                          ),
                        ),
                      ),
                    ),
                );
            }),
          ),
        ),
      );
  },
});

/**
 * Team-size pricing calculator: step or slide through practitioner counts, switch
 * monthly/yearly billing, and compare or pick the plan that fits.
 */
export function blockPricingCalculator<M>(
  h: Html.H<M>,
  options: BlockPricingCalculatorOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
