import * as BlockCartDrawerData from '@repo/design-system/ui/block-cart-drawer-data';
import type { CartLine, KitKind } from '@repo/design-system/ui/block-cart-drawer-data';
import type { BlockCartDrawerModel } from '@repo/design-system/ui/block-cart-drawer-state';
import * as BlockCartDrawerState from '@repo/design-system/ui/block-cart-drawer-state';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockCartDrawer,
  blockCartDrawerNative,
} from '@repo/design-system/ui/native/styles/block-cart-drawer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { formatHex8, parse } from 'culori';
import { CircleCheck, Minus, Plus, Tag, Trash2, Truck, X } from 'lucide';

type H = ThemedH<typeof BlockCartDrawerState.BlockCartDrawerMessage.Type>;

const ROUND_CAP = 1;
const tabular = { fontVariant: ['tabular-nums'] } as const;

/** The block's styles with the phone's overrides laid over them. */
export const cartStyles = (theme: NativePalette) => {
  const own = blockCartDrawer(theme);
  const over = blockCartDrawerNative(theme);
  return {
    ...own,
    productCard: {
      ...own.productCard,
      view: { ...own.productCard.view, ...over.productCard.view },
    },
    cartScroll: { ...own.cartScroll, view: { ...own.cartScroll.view, ...over.cartScroll.view } },
    cartFoot: { ...own.cartFoot, view: { ...own.cartFoot.view, ...over.cartFoot.view } },
    trigger: over.trigger,
  };
};

/** A fill with a share of full strength over what is behind it. */
const fillOf = (css: string, opacity = 1): string => {
  const parsed = parse(css);
  return parsed === undefined
    ? css
    : formatHex8({ ...parsed, alpha: (parsed.alpha ?? 1) * opacity });
};

export function kitArtNative<M>(h: ThemedH<M>, kind: KitKind, width: number, height: number) {
  const { theme } = h.reads;
  const shapes = BlockCartDrawerData.kitShapes(kind, theme.surface, theme.line);
  return ChartSvg.chartSurface
    .prop('vbWidth', 120)
    .prop('vbHeight', 90)
    .prop('bbWidth', width)
    .prop('bbHeight', height)
    .style({ width, height })
    .children(
      shapes.map((shape, i) => {
        let node = ChartSvg.chartPath
          .key(`${kind}-${i}`)
          .prop('d', shape.d)
          .prop('fill', shape.fill === undefined ? 'none' : fillOf(shape.fill, shape.fillOpacity));
        if (shape.stroke !== undefined) {
          node = node.prop('stroke', nativeColor(shape.stroke));
        }
        if (shape.round === true) {
          node = node.prop('strokeLinecap', ROUND_CAP);
        }
        if (shape.strokeWidth !== undefined) {
          node = node.prop('strokeWidth', shape.strokeWidth);
        }
        return node;
      }),
    );
}

const receipt = (h: H) => {
  const st = cartStyles(h.reads.theme);
  return h.view
    .prop('role', 'status')
    .style(st.receipt.view)
    .children(
      icon(h, { icon: CircleCheck, size: 40, color: nativeColor(BlockCartDrawerData.GREEN_COLOR) }),
      h.text.style(st.receiptTitle.text).children(`Order ${BlockCartDrawerData.ORDER_ID} placed`),
      h.text
        .style(st.receiptSub.text)
        .children('It ships tomorrow to Harbour Street Clinic. A receipt is on its way.'),
      button(h, {
        variant: 'outline',
        label: 'Keep shopping',
        onPress: BlockCartDrawerState.BlockCartDrawerMessage.KeptShopping(),
      }),
    );
};

const lineItem = (h: H, line: CartLine, index: number) => {
  const { theme } = h.reads;
  const st = cartStyles(theme);
  const s = BlockCartDrawerData.supplyOf(line.id);
  if (s === undefined) {
    return null;
  }
  const less = s.name.toLowerCase();
  return h.view
    .key(line.id)
    .style({ ...st.lineRow.view, ...(index === 0 && st.lineRowFirst.view) })
    .children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style(st.lineThumb.view)
        .children(kitArtNative(h, s.kind, 48, 40)),
      h.view.style({ ...st.lineBody.view, flexShrink: 1 }).children(
        h.view.style(st.lineHead.view).children(
          h.text.style({ ...st.lineName.view, ...st.lineName.text }).children(s.name),
          h.text.style({ ...st.linePrice.text, ...tabular }).children(
            rollingNumber(h, {
              key: `line-${s.id}-price`,
              text: BlockCartDrawerData.usd(s.price * line.qty),
            }),
          ),
        ),
        h.view.style({ ...st.lineControls.view, flexWrap: 'wrap' }).children(
          h.view.style(st.qtyGroup.view).children(
            AgentKit.iconButton(h, {
              label: `Remove one from quantity of ${less}`,
              variant: 'ghost',
              px: 8,
              disabled: line.qty <= 1,
              onPress: BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                id: s.id,
                qty: line.qty - 1,
              }),
            })
              .key('less')
              .children(icon(h, { icon: Minus, size: 16, color: theme.fg })),
            h.text
              .prop('accessibilityLabel', `Quantity of ${s.name}, ${line.qty}`)
              .style({ ...st.qtyVal.text, ...st.qtyVal.view, ...tabular })
              .children(rollingNumber(h, { key: `line-${s.id}-qty`, text: String(line.qty) })),
            AgentKit.iconButton(h, {
              label: `Add one to quantity of ${less}`,
              variant: 'ghost',
              px: 8,
              disabled: line.qty >= BlockCartDrawerData.MAX_QTY,
              onPress: BlockCartDrawerState.BlockCartDrawerMessage.ChangedQuantity({
                id: s.id,
                qty: line.qty + 1,
              }),
            })
              .key('more')
              .children(icon(h, { icon: Plus, size: 16, color: theme.fg })),
          ),
          AgentKit.textButton(h, {
            label: `Remove ${s.name}`,
            text: 'Remove',
            variant: 'ghost',
            icon: Trash2,
            onPress: BlockCartDrawerState.BlockCartDrawerMessage.RemovedItem({ id: s.id }),
          }),
        ),
      ),
    );
};

const promo = (h: H, model: BlockCartDrawerModel) => {
  const { theme } = h.reads;
  const st = cartStyles(theme);
  const green = nativeColor(BlockCartDrawerData.GREEN_COLOR);
  if (model.code !== '') {
    return h.view.style(st.promoChipWrap.view).children(
      h.view
        .style({
          ...st.promoChip.view,
          backgroundColor: nativeColor(BlockCartDrawerData.GREEN_SOFT),
        })
        .children(
          icon(h, { icon: Tag, size: 14, color: green }),
          h.text.style({ ...st.promoChip.text, color: green }).children(model.code),
          AgentKit.iconButton(h, {
            label: `Remove code ${model.code}`,
            variant: 'ghost',
            px: 6,
            onPress: BlockCartDrawerState.BlockCartDrawerMessage.RemovedCode(),
          }).children(icon(h, { icon: X, size: 12, color: green })),
        ),
    );
  }
  return h.view.style(st.promoForm.view).children(
    h.view.style(st.promoRow.view).children(
      h.view.style({ flexGrow: 1, flexShrink: 1, minWidth: 0 }).children(
        input(h, {})
          .prop('value', model.draft)
          .prop('placeholder', 'Promo code')
          .prop('accessibilityLabel', 'Promo code')
          .on('input', ({ value }) =>
            BlockCartDrawerState.BlockCartDrawerMessage.EditedCode({ value }),
          ),
      ),
      button(h, {
        variant: 'outline',
        label: 'Apply',
        onPress: BlockCartDrawerState.BlockCartDrawerMessage.AppliedCode(),
      }),
    ),
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style(model.error === '' ? st.promoNote.text : st.promoError.text)
      .children(model.error === '' ? 'Try FERN10.' : model.error),
  );
};

const totals = (h: H, model: BlockCartDrawerModel) => {
  const st = cartStyles(h.reads.theme);
  const view = BlockCartDrawerState.blockCartDrawerView(model);
  const green = nativeColor(BlockCartDrawerData.GREEN_COLOR);
  const row = (label: string, value: string, key: string, tint?: string) =>
    h.view
      .key(key)
      .style(st.totalLine.view)
      .children(
        h.text.style(st.totalTerm.text).children(label),
        h.text
          .style({
            ...st.totalDesc.text,
            ...tabular,
            ...(tint === undefined ? {} : { color: tint }),
          })
          .children(rollingNumber(h, { key: `row-${key}`, text: value })),
      );
  return h.view.style(st.totalsList.view).children(
    row('Subtotal', BlockCartDrawerData.usd(view.totals.subtotal), 'subtotal'),
    view.totals.discount > 0 &&
      row(
        BlockCartDrawerData.PROMOS[model.code]?.label ?? 'Discount',
        `-${BlockCartDrawerData.usd(view.totals.discount)}`,
        'discount',
        green,
      ),
    row(
      'Delivery',
      view.totals.delivery === 0 ? 'Free' : BlockCartDrawerData.usd(view.totals.delivery),
      'delivery',
    ),
    h.view
      .key('total')
      .style(st.totalLineFinal.view)
      .children(
        h.text.style(st.totalTermBold.text).children('Total'),
        h.text.style({ ...st.totalAmount.text, ...tabular }).children(
          rollingNumber(h, {
            key: 'row-total',
            text: BlockCartDrawerData.usd(view.totals.total),
          }),
        ),
      ),
  );
};

const delivery = (h: H, model: BlockCartDrawerModel) => {
  const st = cartStyles(h.reads.theme);
  const { totals: sums, toFree, free } = BlockCartDrawerState.blockCartDrawerView(model);
  const green = nativeColor(BlockCartDrawerData.GREEN_COLOR);
  const progress = Math.min(1, sums.subtotal / BlockCartDrawerData.FREE_DELIVERY_FROM);
  return h.view.style(st.deliveryBox.view).children(
    h.view.style(st.deliveryText.view).children(
      icon(h, { icon: Truck, size: 16, color: green }),
      h.text
        .prop('accessibilityLiveRegion', 'polite')
        .style(st.deliveryText.text)
        .children(
          free
            ? 'Delivery is free on this order.'
            : `Add ${BlockCartDrawerData.usd(toFree)} more for free delivery.`,
        ),
    ),
    h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', 'Progress toward free delivery')
      .prop('accessibilityValue', {
        min: 0,
        max: BlockCartDrawerData.FREE_DELIVERY_FROM,
        now: Math.min(sums.subtotal, BlockCartDrawerData.FREE_DELIVERY_FROM),
      })
      .style(st.progressTrack.view)
      .children(
        h.view.style({
          ...st.progressFill.view,
          width: `${Math.round(progress * 100)}%`,
          backgroundColor: green,
        }),
      ),
  );
};

export function cartDrawerBody(h: H, model: BlockCartDrawerModel) {
  if (model.placed) {
    return receipt(h);
  }
  const st = cartStyles(h.reads.theme);
  return h.view.style(st.cartWrap.view).children(
    h.view
      .style(st.cartScroll.view)
      .children(
        delivery(h, model),
        model.lines.length === 0
          ? h.text.style(st.emptyText.text).children('The cart is empty.')
          : h.view.style(st.linesList.view).children(model.lines.map((l, i) => lineItem(h, l, i))),
      ),
    h.view.style(st.cartFoot.view).children(
      promo(h, model),
      totals(h, model),
      button(h, {
        label: 'Check out',
        disabled: model.lines.length === 0,
        onPress: BlockCartDrawerState.BlockCartDrawerMessage.CheckedOut(),
      }),
      h.text.style(st.cardNote.text).children('Pays with Visa ending 4242 on file.'),
    ),
  );
}
