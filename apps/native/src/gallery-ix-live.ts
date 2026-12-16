import * as Native from '@effect/ui-native/Native';
import * as IxLiveActivityState from '@repo/design-system/ui/ix-live-activity-state';
import { button } from '@repo/design-system/ui/native/button';
import { ixLiveActivity } from '@repo/design-system/ui/native/ix-live-activity';
import { ixNewItemsPill } from '@repo/design-system/ui/native/ix-new-items-pill';
import { ixPresenceAvatars } from '@repo/design-system/ui/native/ix-presence-avatars';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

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
  'NativeGalleryIxLiveActivityLinger',
  (timer) => LiveActivityMessage.Lingered({ timer }),
);

const NativeLiveActivityDemo = Native.component({
  name: 'NativeGalleryIxLiveActivityDemo',
  reads: Theme.nativeThemeReads,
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
    h.view.style({ gap: 16 }).children(
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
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
      }),
    ),
});

const NewItemsMessage = UiSchema.TaggedEnum({
  ClickedAddItem: {},
  Flushed: { caught: Schema.Number },
});

const NativeNewItemsPillDemo = Native.component({
  name: 'NativeGalleryIxNewItemsPillDemo',
  reads: Theme.nativeThemeReads,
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
    const { theme } = h.reads;
    return h.view.style({ gap: 12 }).children(
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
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
      h.view.style({ position: 'relative' }).children(
        h.scroll
          .style({
            height: 224,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.surface,
          })
          .children(
            ids.map((id) =>
              h.view
                .key(String(id))
                .style({
                  height: 40,
                  justifyContent: 'center',
                  paddingHorizontal: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.line,
                })
                .children(
                  h.text.style({ color: theme.fg, fontSize: 13 }).children(`Message ${id}`),
                ),
            ),
          ),
        ixNewItemsPill(h, {
          key: 'feed-pill',
          count: model.pending,
          onFlush: (caught) => NewItemsMessage.Flushed({ caught }),
        }),
      ),
      h.text
        .style({ color: theme.fgMuted, fontSize: 13 })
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

const NativePresenceAvatarsDemo = Native.component({
  name: 'NativeGalleryIxPresenceAvatarsDemo',
  reads: Theme.nativeThemeReads,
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
    return h.view.style({ gap: 16 }).children(
      ixPresenceAvatars(h, {
        key: 'here',
        people,
        max: 4,
        label: 'Viewing this page',
        onOverflowSelect: (hidden) =>
          PresenceMessage.Picked({ names: hidden.map((person) => person.name).join(', ') }),
      }),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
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
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 13 })
        .children(`Hidden: ${model.picked}`),
    );
  },
});

export function galleryIxLive<M>(h: ThemedH<M>) {
  return {
    'ix-live-activity': () => NativeLiveActivityDemo(h, { key: 'native-gallery-ix-live-activity' }),
    'ix-new-items-pill': () =>
      NativeNewItemsPillDemo(h, { key: 'native-gallery-ix-new-items-pill' }),
    'ix-presence-avatars': () =>
      NativePresenceAvatarsDemo(h, { key: 'native-gallery-ix-presence-avatars' }),
  };
}
