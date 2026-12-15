import * as Native from '@effect/ui-native/Native';
import * as BlockDeliveryTrackerData from '@repo/design-system/ui/block-delivery-tracker-data';
import type { BlockDeliveryTrackerOptions } from '@repo/design-system/ui/block-delivery-tracker-options';
import * as BlockDeliveryTrackerState from '@repo/design-system/ui/block-delivery-tracker-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { supplyArtNative } from '@repo/design-system/ui/native/internal/block-delivery-tracker-art';
import { radioGroup } from '@repo/design-system/ui/native/radio-group';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, MapPin, MessageSquare, Phone, RefreshCw, Truck, X } from 'lucide';

const Control = Native.component({
  ...BlockDeliveryTrackerState.blockDeliveryTrackerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockDeliveryTrackerState.blockDeliveryTrackerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { stage, shown } = BlockDeliveryTrackerState.blockDeliveryTrackerView(model);

    const bodyText = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const header = h.view
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 16,
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        h.view.style({ minWidth: 0, flexShrink: 1 }).children(
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 20,
              lineHeight: 28,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(stage.title),
          h.text.style(mutedText).children(stage.detail),
        ),
        h.view.style({ alignItems: 'flex-start' }).children(
          h.text.style(mutedText).children(stage.label),
          rollingNumber(h, {
            key: 'delivery-tracker-eta',
            text: stage.eta,
          }),
          h.text.style(smallMuted).children(stage.window),
        ),
      );

    const track = h.view
      .style({
        paddingHorizontal: 16,
        paddingVertical: 20,
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        gap: 8,
      })
      .children(
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: 40,
            paddingHorizontal: 12,
          })
          .children(
            BlockDeliveryTrackerData.DELIVERY_STEPS.map((name, i) => {
              const done = i < model.stage;
              const current = i === model.stage;
              return h.view
                .key(`stop-${name}`)
                .style({
                  flex: i === 0 || i === BlockDeliveryTrackerData.DELIVERY_STEPS.length - 1 ? 0 : 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                })
                .children(
                  current
                    ? h.view
                        .style({
                          width: 36,
                          height: 36,
                          borderRadius: 999,
                          borderWidth: 2,
                          borderStyle: 'solid',
                          borderColor: BlockDeliveryTrackerData.DELIVERY_GREEN_BORDER,
                          backgroundColor: theme.surface,
                          alignItems: 'center',
                          justifyContent: 'center',
                        })
                        .children(
                          icon(h, {
                            icon: Truck,
                            size: 16,
                            color: BlockDeliveryTrackerData.DELIVERY_GREEN,
                          }),
                        )
                    : h.view
                        .style({
                          width: 16,
                          height: 16,
                          borderRadius: 999,
                          borderWidth: done ? 0 : 2,
                          borderStyle: 'solid',
                          borderColor: theme.line,
                          backgroundColor: done
                            ? BlockDeliveryTrackerData.DELIVERY_GREEN
                            : theme.surface,
                          alignItems: 'center',
                          justifyContent: 'center',
                        })
                        .children(done && icon(h, { icon: Check, size: 11, color: '#ffffff' })),
                );
            }),
          ),
        h.view.style({ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }).children(
          BlockDeliveryTrackerData.DELIVERY_STEPS.map((name, i) =>
            h.text
              .key(name)
              .style({
                flex: 1,
                textAlign: 'center',
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 11,
                lineHeight: 16,
                fontWeight: i === model.stage ? '500' : '400',
                color: i <= model.stage ? theme.fg : theme.fgMuted,
              })
              .children(name),
          ),
        ),
      );

    const updates = h.view.style({ padding: 20, gap: 12 }).children(
      h.view
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        })
        .children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Updates'),
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.PlayedNext(),
          })
            .prop(
              'accessibilityLabel',
              model.stage >= BlockDeliveryTrackerData.LAST_DELIVERY_STAGE
                ? 'Replay from the order'
                : 'Play the next update',
            )
            .children(
              icon(h, { icon: RefreshCw, size: 16, color: theme.fg }),
              model.stage >= BlockDeliveryTrackerData.LAST_DELIVERY_STAGE
                ? 'Replay from the order'
                : 'Play the next update',
            ),
        ),
      h.view.style({ gap: 12 }).children(
        shown.map((u, i) => {
          const latest = i === 0;
          return h.view
            .key(u.text)
            .style({ flexDirection: 'row', gap: 12 })
            .children(
              h.view.style({ width: 12, alignItems: 'center', paddingTop: 6 }).children(
                h.view.style({
                  width: latest ? 12 : 10,
                  height: latest ? 12 : 10,
                  borderRadius: 999,
                  backgroundColor: latest ? BlockDeliveryTrackerData.DELIVERY_GREEN : theme.line,
                }),
              ),
              h.view
                .style({ flex: 1, gap: 2 })
                .children(
                  h.text
                    .style({ ...bodyText, fontWeight: latest ? '500' : '400' })
                    .children(u.text),
                  h.text.style(smallMuted).children(u.when),
                ),
            );
        }),
      ),
      h.text.style(smallMuted).children(`Last checked ${stage.checked}`),
    );

    const contactPanel = h.view
      .key('contact-panel')
      .prop('role', 'region')
      .prop('accessibilityLabel', 'Contact the courier')
      .style({ padding: 16, gap: 12 })
      .children(
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
          })
          .children(
            h.view
              .style({ flex: 1 })
              .children(
                h.text
                  .style({ ...bodyText, fontWeight: '500' })
                  .children('Dani Hartwell, Swiftway Couriers'),
                h.text.style(smallMuted).children('Van 7, Whitby depot'),
              ),
            button(h, {
              variant: 'ghost',
              size: 'icon-sm',
              onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.ClosedContact(),
            })
              .prop('accessibilityLabel', 'Close contact options')
              .children(icon(h, { icon: X, size: 16, color: theme.fg })),
          ),
        h.view.style({ flexDirection: 'row', gap: 8 }).children(
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.Called(),
          })
            .key('call')
            .children(icon(h, { icon: Phone, size: 16, color: theme.fg }), 'Call'),
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.Messaged(),
          })
            .key('message')
            .children(icon(h, { icon: MessageSquare, size: 16, color: theme.fg }), 'Message'),
        ),
        h.view.style({ gap: 6 }).children(
          h.text.style(smallMuted).children('Note for the driver'),
          radioGroup(h, {
            key: 'delivery-tracker-note',
            value: model.note,
            onValueChange: (note) =>
              BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.PickedNote({ note }),
            view: (g) =>
              g
                .root({})
                .children(
                  BlockDeliveryTrackerData.DELIVERY_NOTES.map((n) =>
                    h.view
                      .key(n)
                      .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                      .children(g.item(n, {}), h.text.style(bodyText).children(n)),
                  ),
                ),
          }),
        ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          })
          .children(
            h.text.style({ ...smallMuted, flex: 1 }).children(model.status),
            button(h, {
              size: 'sm',
              disabled: model.sent,
              onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.SentNote(),
            })
              .prop('accessibilityLabel', model.sent ? 'Note sent' : 'Send note')
              .children(model.sent ? 'Note sent' : 'Send note'),
          ),
      );

    const aside = h.view
      .style({
        padding: 20,
        gap: 16,
        borderWidth: 0,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
      })
      .children(
        h.view.style({ gap: 12 }).children(
          h.text
            .style({ ...bodyText, fontWeight: '500' })
            .children('From Lindengrove Medical Supply'),
          h.view.style({ gap: 12 }).children(
            BlockDeliveryTrackerData.DELIVERY_ITEMS.map((item) =>
              h.view
                .key(item.name)
                .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
                .children(
                  h.view
                    .style({
                      width: 40,
                      height: 48,
                      overflow: 'hidden',
                      borderRadius: 6,
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: theme.line,
                    })
                    .children(supplyArtNative(h, item.kind)),
                  h.view
                    .style({ flex: 1, minWidth: 0 })
                    .children(
                      h.text.style(bodyText).children(item.name),
                      h.text.style(smallMuted).children(item.note),
                    ),
                ),
            ),
          ),
        ),
        h.view
          .style({ flexDirection: 'row', gap: 8 })
          .children(
            icon(h, { icon: MapPin, size: 16, color: theme.fgMuted }),
            h.view
              .style({ flex: 1 })
              .children(
                h.text
                  .style({ ...bodyText, fontWeight: '500' })
                  .children('Fernhill, Harbour Street clinic'),
                h.text.style(mutedText).children('4 Quayside, Whitby YO21 1DH'),
              ),
          ),
        h.view
          .style({
            overflow: 'hidden',
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            borderRadius: model.contact ? 14 : 8,
          })
          .children(
            model.contact
              ? contactPanel
              : button(h, {
                  variant: 'ghost',
                  onPress: BlockDeliveryTrackerState.BlockDeliveryTrackerMessage.OpenedContact(),
                })
                  .key('contact-open')
                  .prop('accessibilityLabel', 'Contact the courier')
                  .children(
                    icon(h, { icon: Phone, size: 16, color: theme.fg }),
                    'Contact the courier',
                  ),
          ),
      );

    return h.view
      .prop('accessibilityLabel', stage.title)
      .style(chrome.card.view)
      .children(header, track, updates, aside);
  },
});

export function blockDeliveryTracker<M>(h: ThemedH<M>, options: BlockDeliveryTrackerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
