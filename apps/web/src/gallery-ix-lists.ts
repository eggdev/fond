import * as IxLoadMoreState from '@repo/design-system/ui/ix-load-more-state';
import {
  color,
  font,
  radius,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import { ixLoadMore as uiIxLoadMore } from '@repo/design-system/ui/web/ix-load-more';
import { ixReorderList } from '@repo/design-system/ui/web/ix-reorder-list';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  taskRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[2],
    width: '100%',
  },
  taskTitle: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  taskTag: {
    flexShrink: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[4],
  },
  reorderWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    width: 'calc(var(--spacing) * 105)',
  },
  reorderRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    width: '100%',
  },
  meta: {
    margin: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[4],
  },
  loadMoreGrid: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: space[6],
  },
  loadMoreSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    width: 'calc(var(--spacing) * 90)',
  },
  sectionHeading: {
    margin: 0,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  feedBox: {
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  feedScroll: {
    maxHeight: 'calc(var(--spacing) * 44)',
    overflowY: 'auto',
  },
  feedList: {
    margin: 0,
    padding: 0,
    listStyleType: 'none',
  },
  feedRow: {
    display: 'flex',
    alignItems: 'center',
    height: space[9],
    paddingInline: space[3],
    borderBottomWidth: size.hairline,
    borderBottomStyle: 'solid',
    borderBottomColor: color.line,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
  },
});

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

const ReorderDemo = Html.component({
  name: 'GalleryIxReorderListDemo',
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
    return h.div.class(stylex.props(layout.reorderWrap).className).children(
      ixReorderList(h, {
        key: 'schedule',
        label: 'Move-in schedule',
        items,
        getId: (item) => item.id,
        getLabel: (item) => item.title,
        onReorder: (next) => ReorderDemoMessage.Reordered({ ids: next.map((item) => item.id) }),
        onCommit: (next) => ReorderDemoMessage.Committed({ ids: next.map((item) => item.id) }),
        children: (item) =>
          h.div
            .class(stylex.props(layout.reorderRow).className)
            .children(
              h.span.class(stylex.props(layout.taskTitle).className).children(item.title),
              h.span.class(stylex.props(layout.taskTag).className).children(item.meta),
            ),
      }),
      h.p.class(stylex.props(layout.meta).className).children(`Committed: ${model.committed}`),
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
  'GalleryIxLoadMoreWait',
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

const LoadMoreDemo = Html.component({
  name: 'GalleryIxLoadMoreDemo',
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
      h.ul.class(stylex.props(layout.feedList).className).children(
        globalThis.Array.from({ length: count }, (_, index) =>
          h.li
            .key(String(index))
            .class(stylex.props(layout.feedRow).className)
            .children(`Item ${index + 1}`),
        ),
      );
    return h.div.class(stylex.props(layout.loadMoreGrid).className).children(
      h.section.class(stylex.props(layout.loadMoreSection).className).children(
        h.h2.class(stylex.props(layout.sectionHeading).className).children('Manual'),
        h.div.class(stylex.props(layout.feedBox).className).children(rows(model.manual)),
        uiIxLoadMore(h, {
          key: 'manual',
          status: IxLoadMoreState.ixLoadMore.status(model.manualHook),
          auto: false,
          onLoad: (manual) => LoadMoreDemoMessage.RequestedManual({ manual }),
          onSentinelLeave: () => LoadMoreDemoMessage.LeftManual(),
        }),
      ),
      h.section.class(stylex.props(layout.loadMoreSection).className).children(
        h.h2.class(stylex.props(layout.sectionHeading).className).children('Auto'),
        h.div
          .id('ix-load-more-feed')
          .attr('tabindex', '0')
          .class(stylex.props(layout.feedBox, layout.feedScroll).className)
          .children(
            rows(model.feed),
            uiIxLoadMore(h, {
              key: 'feed',
              status: IxLoadMoreState.ixLoadMore.status(model.feedHook),
              rootId: 'ix-load-more-feed',
              rootMargin: '0px',
              onLoad: (manual) => LoadMoreDemoMessage.RequestedFeed({ manual }),
              onSentinelLeave: () => LoadMoreDemoMessage.LeftFeed(),
            }),
          ),
      ),
    );
  },
});

export function galleryIxLists<M>(h: Html.H<M>) {
  return {
    'ix-reorder-list': () => ReorderDemo(h, { key: 'gallery-ix-reorder-list' }),
    'ix-load-more': () => LoadMoreDemo(h, { key: 'gallery-ix-load-more' }),
  };
}
