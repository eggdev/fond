import * as BlockDeliveryTrackerData from '@repo/design-system/ui/block-delivery-tracker-data';
import type { BlockDeliveryTrackerOptions } from '@repo/design-system/ui/block-delivery-tracker-options';
import * as BlockDeliveryTrackerState from '@repo/design-system/ui/block-delivery-tracker-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockDeliveryTrackerArt from '@repo/design-system/ui/web/internal/block-delivery-tracker-art';
import { blockDeliveryTrackerWeb as web } from '@repo/design-system/ui/web/internal/block-delivery-tracker.stylex';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, MapPin, MessageSquare, Phone, RefreshCw, Truck, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const stop = (i: number) => `${i * 25}%`;

function stepSrText(i: number, current: number): string {
  if (i < current) {
    return ', done';
  }
  if (i === current) {
    return ', latest';
  }
  return ', to come';
}

const Control = Html.component(BlockDeliveryTrackerState.blockDeliveryTrackerSpec).make({
  ...BlockDeliveryTrackerState.blockDeliveryTrackerState,
  view: (h, model) => {
    const { stage, shown } = BlockDeliveryTrackerState.blockDeliveryTrackerView(model);

    const header = h.header.class(css(web.header)).children(
      h.div
        .attrs({ 'aria-live': 'polite', 'aria-atomic': 'true' })
        .class(css(web.headerTitleWrap))
        .children(
          h.h2.attr('id', 'delivery-tracker-title').class(css(web.title)).children(stage.title),
          h.p.class(css(web.subtitle)).children(stage.detail),
        ),
      h.div.class(css(web.etaWrap)).children(
        h.p.class(css(web.subtitle)).children(stage.label),
        rollingNumber(h, {
          key: 'delivery-tracker-eta',
          text: stage.eta,
          className: css(web.etaNum),
        }),
        h.p.class(css(web.etaWindow)).children(stage.window),
      ),
    );

    const track = h.div.class(css(web.trackWrap)).children(
      h.div.class(css(web.trackInner)).children(
        h.div
          .attr('aria-hidden', 'true')
          .class(css(web.railBox))
          .children(
            h.span.key('rail').class(css(web.rail)),
            h.span
              .key('fill')
              .class(css(web.fill))
              .style({
                width: stop(model.stage),
                backgroundColor: BlockDeliveryTrackerData.DELIVERY_GREEN,
              }),
            BlockDeliveryTrackerData.DELIVERY_STEPS.map((_, i) =>
              i === model.stage
                ? ''
                : h.span
                    .key(`stop-${i}`)
                    .class(css(web.stop, i >= model.stage && web.stopPending))
                    .style({
                      left: stop(i),
                      ...(i < model.stage
                        ? {
                            backgroundColor: BlockDeliveryTrackerData.DELIVERY_GREEN,
                            color: '#ffffff',
                          }
                        : {}),
                    })
                    .children(i < model.stage ? icon(h, { icon: Check, size: 12 }) : ''),
            ),
            h.span
              .key('marker')
              .class(css(web.marker))
              .style({
                left: stop(model.stage),
                borderColor: BlockDeliveryTrackerData.DELIVERY_GREEN_BORDER,
                color: BlockDeliveryTrackerData.DELIVERY_GREEN,
              })
              .children(icon(h, { icon: Truck, size: 16 })),
          ),
        h.ol.class(css(web.stepsList)).children(
          BlockDeliveryTrackerData.DELIVERY_STEPS.map((name, i) =>
            h.li
              .key(name)
              .attr('aria-current', i === model.stage ? 'step' : undefined)
              .class(css(web.stepItem, i <= model.stage && web.stepItemReached))
              .children(
                h.span.class(css(i === model.stage && web.stepCurrentText)).children(name),
                h.span.class(css(blockChromeWeb.srOnly)).children(stepSrText(i, model.stage)),
              ),
          ),
        ),
      ),
    );

    const updates = h.section
      .attr('aria-labelledby', 'delivery-tracker-updates')
      .class(css(web.updatesSection))
      .children(
        h.div.class(css(web.updatesHeader)).children(
          h.h3
            .attr('id', 'delivery-tracker-updates')
            .class(css(web.sectionTitle))
            .children('Updates'),
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.PlayedNext(),
          }).children(
            icon(h, { icon: RefreshCw, size: 16 }),
            model.stage >= BlockDeliveryTrackerData.LAST_DELIVERY_STAGE
              ? 'Replay from the order'
              : 'Play the next update',
          ),
        ),
        h.ol.class(css(web.updatesList)).children(
          shown.map((u, i) => {
            const latest = i === 0;
            return h.li.key(u.text).children(
              h.div.class(css(web.updateRow)).children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.updateRail))
                  .children(
                    h.span
                      .class(css(latest ? web.updateDotLatest : web.updateDotOld))
                      .style(
                        latest ? { backgroundColor: BlockDeliveryTrackerData.DELIVERY_GREEN } : {},
                      ),
                    i < shown.length - 1 ? h.span.class(css(web.updateLine)) : '',
                  ),
                h.span
                  .class(css(web.updateCopy))
                  .children(
                    h.span
                      .class(css(web.updateText, latest && web.updateTextLatest))
                      .children(u.text),
                    h.span.class(css(web.etaWindow)).children(u.when),
                  ),
              ),
            );
          }),
        ),
        h.p.class(css(web.etaWindow)).children(`Last checked ${stage.checked}`),
      );

    const contactPanel = h.div
      .key('contact-panel')
      .attrs({ role: 'region', 'aria-label': 'Contact the courier' })
      .class(css(web.contactPanel))
      .on('keydown', ({ key }: { readonly key: string }) => {
        let msg: typeof BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.Type | undefined;
        if (key === 'Escape') {
          msg = BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.ClosedContact();
        }
        return msg;
      })
      .children(
        h.div.class(css(web.contactHeader)).children(
          h.div.children(
            h.p.class(css(web.sectionTitle)).children('Dani Hartwell, Swiftway Couriers'),
            h.p.class(css(web.etaWindow)).children('Van 7, Whitby depot'),
          ),
          button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.ClosedContact(),
          })
            .attr('aria-label', 'Close contact options')
            .children(icon(h, { icon: X, size: 16 })),
        ),
        h.div.class(css(web.contactActions)).children(
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.Called(),
          })
            .key('call')
            .attr('data-first', '')
            .children(icon(h, { icon: Phone, size: 16 }), 'Call'),
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.Messaged(),
          })
            .key('message')
            .children(icon(h, { icon: MessageSquare, size: 16 }), 'Message'),
        ),
        h.div.class(css(web.notesGroup)).children(
          h.p
            .attr('id', 'delivery-tracker-note')
            .class(css(web.etaWindow))
            .children('Note for the driver'),
          radioGroup(h, {
            key: 'delivery-tracker-note',
            value: model.note,
            attrs: { 'aria-labelledby': 'delivery-tracker-note' },
            onValueChange: (note) =>
              BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.PickedNote({ note }),
            view: (g) =>
              g
                .root({})
                .children(
                  BlockDeliveryTrackerData.DELIVERY_NOTES.map((n) =>
                    h.label.key(n).class(css(web.noteLabel)).children(g.item(n, {}), n),
                  ),
                ),
          }),
        ),
        h.div.class(css(web.contactFooter)).children(
          h.p.attr('role', 'status').class(css(web.etaWindow)).children(model.status),
          button(h, {
            size: 'sm',
            disabled: model.sent,
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.SentNote(),
          }).children(model.sent ? 'Note sent' : 'Send note'),
        ),
      );

    const aside = h.aside
      .attr('aria-label', 'Order details')
      .class(css(web.aside))
      .children(
        h.div.class(css(web.itemsGroup)).children(
          h.h3.class(css(web.sectionTitle)).children('From Lindengrove Medical Supply'),
          h.ul.class(css(web.itemsList)).children(
            BlockDeliveryTrackerData.DELIVERY_ITEMS.map((item) =>
              h.li
                .key(item.name)
                .class(css(web.itemRow))
                .children(
                  h.span
                    .class(css(web.itemThumb))
                    .children(BlockDeliveryTrackerArt.supplyArt(h, item.kind)),
                  h.span
                    .class(css(web.itemText))
                    .children(
                      h.span
                        .class(css(web.updateText, blockChromeWeb.truncate))
                        .children(item.name),
                      h.span.class(css(web.etaWindow)).children(item.note),
                    ),
                ),
            ),
          ),
        ),
        h.div
          .class(css(web.addressRow))
          .children(
            icon(h, { icon: MapPin, size: 16 }),
            h.address
              .class(css(web.address))
              .children(
                h.span
                  .class(css(web.updateText, web.updateTextLatest))
                  .children('Fernhill, Harbour Street clinic'),
                h.span.class(css(web.subtitle)).children('4 Quayside, Whitby YO21 1DH'),
              ),
          ),
        h.div
          .class(css(web.contactBox, model.contact && web.contactBoxOpen))
          .onMount(
            BlockDeliveryTrackerArt.ContactFocus({ open: model.contact, token: model.toggled }),
          )
          .children(
            model.contact
              ? contactPanel
              : button(h, {
                  variant: 'ghost',
                  className: css(web.fullBtn),
                  onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.OpenedContact(),
                })
                  .key('contact-open')
                  .attrs({ 'data-open-contact': '', 'aria-expanded': 'false' })
                  .children(icon(h, { icon: Phone, size: 16 }), 'Contact the courier'),
          ),
      );

    return h.section
      .attr('aria-labelledby', 'delivery-tracker-title')
      .class(css(web.root))
      .children(header, track, h.div.class(css(web.bodyGrid)).children(updates, aside));
  },
});

export function blockDeliveryTracker<M>(h: Html.H<M>, options: BlockDeliveryTrackerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
