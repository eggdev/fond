import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { galaxyLayoutOf } from '@repo/design-system/ui/block-customer-galaxy-layout';
import { customerGalaxyLabels } from '@repo/design-system/ui/block-customer-galaxy-options';
import type {
  AccountStatus,
  BlockCustomerGalaxyOptions,
} from '@repo/design-system/ui/block-customer-galaxy-options';
import * as BlockCustomerGalaxyWorld from '@repo/design-system/ui/block-customer-galaxy-world';
import type { GalaxyWorld } from '@repo/design-system/ui/block-customer-galaxy-world';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCustomerGalaxyModel = Schema.Struct({
  group: Schema.String,
  rank: Schema.String,
  cluster: Schema.String,
  account: Schema.Number,
  yaw: Schema.Number,
  pitch: Schema.Number,
  zoom: Schema.Number,
});

export type BlockCustomerGalaxyModelType = typeof BlockCustomerGalaxyModel.Type;

export const BlockCustomerGalaxyMessage = UiSchema.TaggedEnum({
  SetGroup: { group: Schema.String },
  SetRank: { rank: Schema.String },
  Fly: { cluster: Schema.String },
  Pick: { account: Schema.Number },
  Back: {},
  Zoom: { dir: Schema.String },
  Turned: { dyaw: Schema.Number, dpitch: Schema.Number },
  Retried: {},
});

export type BlockCustomerGalaxyMessageType = typeof BlockCustomerGalaxyMessage.Type;

const BlockCustomerGalaxyEvents = UiSchema.TaggedEnum({
  GroupChanged: { group: Schema.String },
  AccountOpened: { account: Schema.String },
  RetryAsked: {},
});

const Status = Schema.Literals(['healthy', 'steady', 'risk', 'leaving']);

export const blockCustomerGalaxySpec = {
  name: 'BlockCustomerGalaxy',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    accounts: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        revenue: Schema.Number,
        status: Status,
        groups: Schema.Record(Schema.String, Schema.String),
      }),
    ),
    groupings: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        values: Schema.Array(
          Schema.Struct({
            id: Schema.String,
            label: Schema.String,
            status: Schema.optional(Status),
          }),
        ),
      }),
    ),
    currency: Schema.String,
    defaultGroup: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: BlockCustomerGalaxyModel,
  message: BlockCustomerGalaxyMessage,
  events: BlockCustomerGalaxyEvents,
} as const;

type Props = typeof blockCustomerGalaxySpec.props.Type;
type Update = Component.Update<
  BlockCustomerGalaxyModelType,
  BlockCustomerGalaxyMessageType,
  typeof BlockCustomerGalaxyEvents.Type,
  Props
>;

const definition = Component.define(blockCustomerGalaxySpec);

/** The accounts and groupings as the layout and scene read them. */
export const galaxyWorldOf = (props: Props): GalaxyWorld => ({
  accounts: props.accounts,
  groupings: props.groupings,
  all: BlockAnalytics.withLabels(customerGalaxyLabels, props.labels).all,
});

export const blockCustomerGalaxyState = {
  init: definition.init(($) => ({
    group: $.props.defaultGroup,
    rank: 'revenue',
    cluster: '',
    account: -1,
    yaw: 0,
    pitch: 0,
    zoom: 1,
  })),
  update: ($: Update, message: BlockCustomerGalaxyMessageType) =>
    BlockCustomerGalaxyMessage.match(message, {
      SetGroup: ({ group }) =>
        $.evolve({ group, cluster: '', account: -1, zoom: 1 }).emit(
          BlockCustomerGalaxyEvents.GroupChanged({ group }),
        ),
      SetRank: ({ rank }) => $.evolve({ rank }),
      Fly: ({ cluster }) => $.evolve({ cluster, account: -1 }),
      Pick: ({ account }) => {
        if (account < 0) {
          return $.evolve({ account: -1 });
        }
        const layout = galaxyLayoutOf(galaxyWorldOf($.props), $.model.group);
        const cluster = layout.clusters[layout.of[account] ?? 0]?.key ?? '';
        return $.evolve({ account, cluster }).emit(
          BlockCustomerGalaxyEvents.AccountOpened({ account: $.props.accounts[account]?.id ?? '' }),
        );
      },
      Back: () =>
        $.model.account >= 0
          ? $.evolve({ account: -1 })
          : $.evolve({ cluster: '', account: -1, yaw: 0, pitch: 0, zoom: 1 }),
      Zoom: ({ dir }) =>
        $.evolve({
          zoom: BlockCustomerGalaxyWorld.clamp(
            dir === 'in' ? $.model.zoom * 1.35 : $.model.zoom / 1.35,
            0.6,
            12,
          ),
        }),
      Turned: ({ dyaw, dpitch }) =>
        $.evolve({
          yaw: $.model.yaw + dyaw,
          pitch: BlockCustomerGalaxyWorld.clamp($.model.pitch + dpitch, -1.2, 1.2),
        }),
      Retried: () => $.emit(BlockCustomerGalaxyEvents.RetryAsked()),
    }),
};

/** What `BlockCustomerGalaxy(h, options)` hands the component as props. */
export const blockCustomerGalaxyProps = <M>(options: BlockCustomerGalaxyOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  accounts: options.accounts,
  groupings: options.groupings,
  currency: options.currency,
  defaultGroup: options.defaultGroup ?? options.groupings[0]?.id ?? 'all',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockCustomerGalaxyEmit = <M>(options: BlockCustomerGalaxyOptions<M>) => ({
  GroupChanged: ({ group }: { readonly group: string }) => options.onGroupChange?.(group),
  AccountOpened: ({ account }: { readonly account: string }) => options.onAccountOpen?.(account),
  RetryAsked: () => options.onRetry?.(),
});

export function blockCustomerGalaxyView(props: Props, model: BlockCustomerGalaxyModelType) {
  const labels = BlockAnalytics.withLabels(customerGalaxyLabels, props.labels);
  const world = galaxyWorldOf(props);
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
  });
  const int = new Intl.NumberFormat(props.locale);
  const fmtMoney = (n: number) => money.format(n);
  const grouping = props.groupings.find((g) => g.id === model.group);
  const group = grouping?.id ?? 'all';
  const layout = galaxyLayoutOf(world, group);
  const { clusters } = layout;
  const flown = clusters.find((c) => c.key === model.cluster);
  const picked = model.account >= 0 ? (props.accounts[model.account] ?? null) : null;
  const many = clusters.length > 1;
  const statusWord: Readonly<globalThis.Record<AccountStatus, string>> = {
    healthy: labels.healthy,
    steady: labels.steady,
    risk: labels.risk,
    leaving: labels.leaving,
  };
  /** A cluster's color: its value's status role, or its categorical slot in order. */
  const toneOf = (key: string, i: number) => {
    const status = grouping?.values.find((v) => v.id === key)?.status;
    return status === undefined ? { slot: BlockAnalytics.slotAt(i) } : { status };
  };
  const ranked = clusters
    .map((c, i) => ({ c, tone: toneOf(c.key, i) }))
    .toSorted((a, b) =>
      model.rank === 'revenue' ? b.c.revenue - a.c.revenue : b.c.count - a.c.count,
    );
  const top = Math.max(
    1,
    ...ranked.map((r) => (model.rank === 'revenue' ? r.c.revenue : r.c.count)),
  );
  const total = int.format(props.accounts.length);
  let status = BlockAnalytics.fill(labels.oneCloud, { count: total });
  if (picked !== null) {
    status = BlockAnalytics.fill(labels.account, {
      name: picked.name,
      revenue: fmtMoney(picked.revenue),
      status: statusWord[picked.status].toLowerCase(),
    });
  } else if (flown !== undefined) {
    status = BlockAnalytics.fill(labels.cluster, {
      name: flown.label,
      count: int.format(flown.count),
      revenue: fmtMoney(flown.revenue),
    });
  } else if (many) {
    status = BlockAnalytics.fill(labels.clusters, {
      count: total,
      clusters: String(clusters.length),
      group: (grouping?.label ?? '').toLowerCase(),
    });
  }
  return {
    labels,
    world,
    group,
    layout,
    clusters,
    flown,
    picked,
    many,
    ranked,
    top,
    status,
    statusWord,
    fmtMoney,
    fmtCount: (n: number) => int.format(n),
    groupOptions: [
      { value: 'all', label: labels.all },
      ...props.groupings.map((g) => ({ value: g.id, label: g.label })),
    ],
    isEmpty: props.accounts.length === 0,
    totalRevenue: props.accounts.reduce((sum, a) => sum + a.revenue, 0),
  };
}
