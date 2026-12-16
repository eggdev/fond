import * as Native from '@effect/ui-native/Native';
import * as IxLoadMoreState from '@repo/design-system/ui/ix-load-more-state';
import { ixLoadMore as uiIxLoadMore } from '@repo/design-system/ui/native/ix-load-more';
import { ixReorderList } from '@repo/design-system/ui/native/ix-reorder-list';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';

const scheduleItems = [
  { id: 'walk', title: 'Unit walkthrough', meta: '9:00' },
  { id: 'keys', title: 'Key handoff', meta: '9:30' },
  { id: 'photos', title: 'Move-in photos', meta: '10:15' },
  { id: 'meter', title: 'Meter readings', meta: '11:00' },
  { id: 'lease', title: 'Lease signing', meta: '13:30' },
] as const;

type ScheduleItem = (typeof scheduleItems)[number];

const ReorderDemoMessage = UiSchema.TaggedEnum({
  Reordered: { ids: Schema.Array(Schema.String) },
  Committed: { ids: Schema.Array(Schema.String) },
});

const NativeReorderDemo = Native.component({
  name: 'NativeGalleryIxReorderListDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    order: Schema.Array(Schema.String),
    committed: Schema.String,
  }),
  message: ReorderDemoMessage,
}).make({
  init: () => ({
    order: scheduleItems.map((item) => item.id),
    committed: 'none',
  }),
  update: {
    Reordered: ($, { ids }) => $.evolve({ order: ids }),
    Committed: ($, { ids }) => $.evolve({ committed: ids.join(', ') }),
  },
  view: (h, model) => {
    const items: ScheduleItem[] = [];
    for (const id of model.order) {
      const found = scheduleItems.find((entry) => entry.id === id);
      if (found) {
        items.push(found);
      }
    }
    return h.view.style({ gap: 12, width: '100%' }).children(
      ixReorderList(h, {
        key: 'schedule',
        label: 'Move-in schedule',
        items,
        getId: (item) => item.id,
        getLabel: (item) => item.title,
        onReorder: (next) => ReorderDemoMessage.Reordered({ ids: next.map((item) => item.id) }),
        onCommit: (next) => ReorderDemoMessage.Committed({ ids: next.map((item) => item.id) }),
        children: (item) =>
          h.view
            .style({ flexDirection: 'row', justifyContent: 'space-between', gap: 8 })
            .children(
              h.text
                .style({ color: h.reads.theme.fg, fontSize: 14, fontWeight: '500' })
                .children(item.title),
              h.text.style({ color: h.reads.theme.fgMuted, fontSize: 12 }).children(item.meta),
            ),
      }),
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 12 })
        .children(`Committed: ${model.committed}`),
    );
  },
});

const LoadMoreDemoMessage = UiSchema.TaggedEnum({
  RequestedManual: { manual: Schema.Boolean },
  FinishedManual: { id: Schema.Number },
  LeftManual: {},
  RequestedFeed: { manual: Schema.Boolean },
  FinishedFeed: { id: Schema.Number },
  LeftFeed: {},
});

const waitBatch = Command.make(
  'NativeGalleryIxLoadMoreWait',
  {
    args: {
      ms: Schema.Number,
      kind: Schema.Literals(['manual', 'feed']),
      id: Schema.Number,
    },
  },
  ({ ms, kind, id }) =>
    Effect.sleep(ms).pipe(
      Effect.as(
        kind === 'manual'
          ? LoadMoreDemoMessage.FinishedManual({ id })
          : LoadMoreDemoMessage.FinishedFeed({ id }),
      ),
    ),
);

const NativeLoadMoreDemo = Native.component({
  name: 'NativeGalleryIxLoadMoreDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    manual: Schema.Number,
    manualHook: IxLoadMoreState.ixLoadMoreHookSchema,
    feed: Schema.Number,
    feedHook: IxLoadMoreState.ixLoadMoreHookSchema,
  }),
  message: LoadMoreDemoMessage,
}).make({
  init: () => ({
    manual: 6,
    manualHook: IxLoadMoreState.ixLoadMoreHookInit(),
    feed: 10,
    feedHook: IxLoadMoreState.ixLoadMoreHookInit(),
  }),
  update: {
    RequestedManual: ($, { manual }) => {
      const [hook, id] = IxLoadMoreState.ixLoadMore.request($.model.manualHook, { manual });
      const next = $.evolve({ manualHook: () => hook });
      return id === null ? next : next.run(waitBatch.make({ ms: 50, kind: 'manual', id }));
    },
    FinishedManual: ($, { id }) =>
      id === 1
        ? $.evolve({ manualHook: (hook) => IxLoadMoreState.ixLoadMore.failed(hook, id) })
        : $.evolve({
            manual: (n) => n + 3,
            manualHook: (hook) => IxLoadMoreState.ixLoadMore.loaded(hook, id, id < 3),
          }),
    LeftManual: ($) =>
      $.evolve({ manualHook: (hook) => IxLoadMoreState.ixLoadMore.sentinelLeft(hook) }),
    RequestedFeed: ($, { manual }) => {
      const [hook, id] = IxLoadMoreState.ixLoadMore.request($.model.feedHook, { manual });
      const next = $.evolve({ feedHook: () => hook });
      return id === null ? next : next.run(waitBatch.make({ ms: 50, kind: 'feed', id }));
    },
    FinishedFeed: ($, { id }) =>
      $.evolve({
        feed: (n) => n + 4,
        feedHook: (hook) => IxLoadMoreState.ixLoadMore.loaded(hook, id, id < 3),
      }),
    LeftFeed: ($) =>
      $.evolve({ feedHook: (hook) => IxLoadMoreState.ixLoadMore.sentinelLeft(hook) }),
  },
  view: (h, model) => {
    const rows = (count: number) =>
      h.view
        .style({
          borderRadius: 8,
          borderWidth: 1,
          borderColor: h.reads.theme.line,
          backgroundColor: h.reads.theme.surface,
        })
        .children(
          globalThis.Array.from({ length: count }, (_, index) =>
            h.view
              .key(String(index))
              .style({
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderBottomWidth: index === count - 1 ? 0 : 1,
                borderBottomColor: h.reads.theme.line,
              })
              .children(h.text.style({ color: h.reads.theme.fg }).children(`Item ${index + 1}`)),
          ),
        );
    return h.view.style({ gap: 20, width: '100%' }).children(
      h.view.style({ gap: 8 }).children(
        h.text.style({ color: h.reads.theme.fg, fontWeight: '500' }).children('Manual'),
        rows(model.manual),
        uiIxLoadMore(h, {
          key: 'manual',
          status: IxLoadMoreState.ixLoadMore.status(model.manualHook),
          auto: false,
          onLoad: (manual) => LoadMoreDemoMessage.RequestedManual({ manual }),
          onSentinelLeave: () => LoadMoreDemoMessage.LeftManual(),
        }),
      ),
      h.view.style({ gap: 8 }).children(
        h.text.style({ color: h.reads.theme.fg, fontWeight: '500' }).children('Auto'),
        rows(model.feed),
        uiIxLoadMore(h, {
          key: 'feed',
          status: IxLoadMoreState.ixLoadMore.status(model.feedHook),
          onLoad: (manual) => LoadMoreDemoMessage.RequestedFeed({ manual }),
          onSentinelLeave: () => LoadMoreDemoMessage.LeftFeed(),
        }),
      ),
    );
  },
});

export function galleryIxLists<M>(h: ThemedH<M>) {
  return {
    'ix-reorder-list': () => NativeReorderDemo(h, { key: 'gallery-ix-reorder-list' }),
    'ix-load-more': () => NativeLoadMoreDemo(h, { key: 'gallery-ix-load-more' }),
  };
}
