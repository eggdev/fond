import * as IxLiveActivityState from '@repo/design-system/ui/ix-live-activity-state';
import { color, radius, shadow, space, text } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { ixLiveActivity } from '@repo/design-system/ui/web/ix-live-activity';
import { ixNewItemsPill } from '@repo/design-system/ui/web/ix-new-items-pill';
import { ixPresenceAvatars } from '@repo/design-system/ui/web/ix-presence-avatars';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    width: 'calc(var(--spacing) * 105)',
  },
  controls: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[2],
  },
  activityStage: {
    minHeight: space[16],
  },
  feedFrame: {
    position: 'relative',
  },
  feedScroll: {
    height: 'calc(var(--spacing) * 56)',
    overflowY: 'auto',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ring,
    },
  },
  feedList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  feedItem: {
    display: 'flex',
    alignItems: 'center',
    height: space[10],
    paddingLeft: space[3],
    paddingRight: space[3],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: color.line,
    color: color.fg,
    fontSize: text.caption,
  },
  metaText: {
    margin: 0,
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: space[5],
  },
});

const LiveActivityMessage = UiSchema.TaggedEnum({
  ClickedStart: {},
  ClickedProgress: {},
  ClickedSucceed: {},
  ClickedFail: {},
  Dismissed: {},
  Lingered: { timer: Schema.Number },
});

const LINGER_MS = 6000;
const LingerCommand = IxLiveActivityState.makeIxActivityLingerCommand(
  'GalleryIxLiveActivityLinger',
  (timer) => LiveActivityMessage.Lingered({ timer }),
);

const LiveActivityDemo = Html.component({
  name: 'GalleryIxLiveActivityDemo',
  model: Schema.Struct({ hook: IxLiveActivityState.ixActivityHookSchema }),
  message: LiveActivityMessage,
}).make({
  init: () => ({ hook: IxLiveActivityState.activityHookInit() }),
  update: {
    ClickedStart: ($) => {
      const [hook] = IxLiveActivityState.ixLiveActivityActions.start($.model.hook, {
        title: 'Uploading report',
        detail: 'quarterly-report.pdf · 4.2 MB',
        progress: 0.35,
      });
      return $.evolve({ hook });
    },
    ClickedProgress: ($) =>
      $.evolve({
        hook: (hook) =>
          IxLiveActivityState.ixLiveActivityActions.update(hook, {
            progress: Math.min(1, (hook.activity?.progress ?? 0) + 0.3),
          }),
      }),
    ClickedSucceed: ($) => {
      const [hook, linger] = IxLiveActivityState.ixLiveActivityActions.succeed(
        $.model.hook,
        undefined,
        LINGER_MS,
      );
      return $.evolve({ hook }).run(LingerCommand.make(linger));
    },
    ClickedFail: ($) =>
      $.evolve({
        hook: (hook) =>
          IxLiveActivityState.ixLiveActivityActions.fail(
            hook,
            { title: 'Upload failed', detail: 'The connection dropped' },
            { label: 'Retry' },
          ),
      }),
    Dismissed: ($) =>
      $.evolve({ hook: (hook) => IxLiveActivityState.ixLiveActivityActions.dismiss(hook) }),
    Lingered: ($, { timer }) =>
      $.evolve({ hook: (hook) => IxLiveActivityState.ixLiveActivityActions.lingered(hook, timer) }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.column).className).children(
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          size: 'sm',
          label: 'Start',
          onPress: LiveActivityMessage.ClickedStart(),
        }),
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Progress',
          onPress: LiveActivityMessage.ClickedProgress(),
        }),
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Succeed',
          onPress: LiveActivityMessage.ClickedSucceed(),
        }),
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Fail',
          onPress: LiveActivityMessage.ClickedFail(),
        }),
      ),
      ixLiveActivity(h, {
        key: 'activity',
        activity: model.hook.activity,
        onDismiss: () => LiveActivityMessage.Dismissed(),
        onAction: () => LiveActivityMessage.ClickedStart(),
        className: stylex.props(layout.activityStage).className,
      }),
    ),
});

const NewItemsMessage = UiSchema.TaggedEnum({
  ClickedAddItem: {},
  Flushed: { caught: Schema.Number },
});

const NewItemsPillDemo = Html.component({
  name: 'GalleryIxNewItemsPillDemo',
  model: Schema.Struct({
    visibleCount: Schema.Number,
    pending: Schema.Number,
    lastFlushed: Schema.Number,
  }),
  message: NewItemsMessage,
}).make({
  init: () => ({ visibleCount: 12, pending: 0, lastFlushed: 0 }),
  update: {
    ClickedAddItem: ($) => $.evolve({ pending: (n) => n + 1 }),
    Flushed: ($, { caught }) =>
      $.evolve({
        visibleCount: (n) => n + caught,
        pending: 0,
        lastFlushed: caught,
      }),
  },
  view: (h, model) => {
    const ids = globalThis.Array.from(
      { length: model.visibleCount },
      (_, i) => model.visibleCount - i,
    );
    return h.div.class(stylex.props(layout.column).className).children(
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          size: 'sm',
          label: 'Add item',
          onPress: NewItemsMessage.ClickedAddItem(),
        }),
        button(h, {
          size: 'sm',
          variant: 'secondary',
          label: 'Flush',
          onPress: NewItemsMessage.Flushed({ caught: model.pending }),
        }),
      ),
      h.div.class(stylex.props(layout.feedFrame).className).children(
        h.div
          .attrs({ role: 'region', 'aria-label': 'Activity feed', tabindex: '0' })
          .class(stylex.props(layout.feedScroll).className)
          .children(
            h.ul
              .class(stylex.props(layout.feedList).className)
              .children(
                ids.map((id) =>
                  h.li
                    .key(String(id))
                    .class(stylex.props(layout.feedItem).className)
                    .children(`Message ${id}`),
                ),
              ),
          ),
        ixNewItemsPill(h, {
          key: 'feed-pill',
          count: model.pending,
          onFlush: (caught) => NewItemsMessage.Flushed({ caught }),
        }),
      ),
      h.p
        .class(stylex.props(layout.metaText).className)
        .children(
          model.pending > 0
            ? `${model.pending} queued · ${model.visibleCount} shown`
            : `Caught up · ${model.visibleCount} shown (last flushed ${model.lastFlushed})`,
        ),
    );
  },
});

const everyone = [
  { id: 'ada', name: 'Ada Lovelace' },
  { id: 'grace', name: 'Grace Hopper' },
  { id: 'alan', name: 'Alan Turing' },
  { id: 'katherine', name: 'Katherine Johnson' },
  { id: 'margaret', name: 'Margaret Hamilton' },
  { id: 'linus', name: 'Linus Torvalds' },
  { id: 'barbara', name: 'Barbara Liskov' },
] as const;

const PresenceMessage = UiSchema.TaggedEnum({
  Joined: {},
  Left: {},
  Picked: { names: Schema.String },
});

const PresenceAvatarsDemo = Html.component({
  name: 'GalleryIxPresenceAvatarsDemo',
  model: Schema.Struct({
    ids: Schema.Array(Schema.String),
    picked: Schema.String,
  }),
  message: PresenceMessage,
}).make({
  init: () => ({ ids: everyone.slice(0, 3).map((person) => person.id), picked: 'none' }),
  update: {
    Joined: ($) => {
      const next = everyone.find((person) => !$.model.ids.includes(person.id));
      return next === undefined ? $ : $.evolve({ ids: [...$.model.ids, next.id] });
    },
    Left: ($) => $.evolve({ ids: $.model.ids.slice(1) }),
    Picked: ($, { names }) => $.evolve({ picked: names }),
  },
  view: (h, model) => {
    const people = model.ids
      .map((id) => everyone.find((person) => person.id === id))
      .filter((person): person is (typeof everyone)[number] => person !== undefined);
    return h.div.class(stylex.props(layout.column).className).children(
      ixPresenceAvatars(h, {
        key: 'here',
        people,
        max: 4,
        label: 'Viewing this page',
        onOverflowSelect: (hidden) =>
          PresenceMessage.Picked({ names: hidden.map((person) => person.name).join(', ') }),
      }),
      h.div.class(stylex.props(layout.controls).className).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: 'Join',
          onPress: PresenceMessage.Joined(),
        }),
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: 'Leave',
          onPress: PresenceMessage.Left(),
        }),
      ),
      h.p.class(stylex.props(layout.metaText).className).children(`Hidden: ${model.picked}`),
    );
  },
});

export function galleryIxLive<M>(h: Html.H<M>) {
  return {
    'ix-live-activity': () => LiveActivityDemo(h, { key: 'gallery-ix-live-activity' }),
    'ix-new-items-pill': () => NewItemsPillDemo(h, { key: 'gallery-ix-new-items-pill' }),
    'ix-presence-avatars': () => PresenceAvatarsDemo(h, { key: 'gallery-ix-presence-avatars' }),
  };
}
