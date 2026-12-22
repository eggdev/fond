import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeDialog from '@repo/design-system/ui/native/dialog';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Schema } from 'effect';
import { UiSchema, View } from 'effect/ui';

const { nativeMetrics: m } = NativeTokens;
const Message = UiSchema.TaggedEnum({ RequestedClose: {}, KeptEditing: {}, Discarded: {} });
const Event = UiSchema.TaggedEnum({ Closed: {} });

function changed(draft: ReadonlyArray<string>, initial: ReadonlyArray<string>) {
  return draft.some((value, index) => value !== initial[index]);
}

// Only include edits that are lost on close. Rack and catalog choices save immediately.
const DraftSheet = Native.component({
  name: 'WorkoutDraftSheet',
  reads: Theme.nativeThemeReads,
  props: Schema.Struct({ title: Schema.String, draft: Schema.Array(Schema.String) }),
  model: Schema.Struct({ initial: Schema.Array(Schema.String), confirming: Schema.Boolean }),
  slots: ['body'],
  message: Message,
  events: Event,
}).make({
  init: ($) => ({ initial: $.props.draft, confirming: false }),
  update: {
    RequestedClose: ($) =>
      changed($.props.draft, $.model.initial)
        ? $.evolve({ confirming: true })
        : $.emit(Event.Closed()),
    KeptEditing: ($) => $.evolve({ confirming: false }),
    Discarded: ($) => $.emit(Event.Closed()),
  },
  view: (h, model) =>
    Workspace.detail(h, {
      title: h.props.title,
      dirty: changed(h.props.draft, model.initial),
      onClose: Message.RequestedClose(),
      children: h.view.children(
        h.slots.body,
        NativeDialog.dialog(h, {
          open: model.confirming,
          title: 'Discard unsaved edits?',
          onClose: Message.KeptEditing(),
          footer: h.view.style({ gap: m.spacing * 2 }).children(
            button(h, {
              label: 'Keep editing',
              variant: 'primary',
              onPress: Message.KeptEditing(),
            }),
            button(h, {
              label: 'Discard edits',
              variant: 'ghost',
              onPress: Message.Discarded(),
            }),
          ),
        }),
      ),
    }),
});

export function draftSheet<M, R>(
  h: Theme.ThemedH<M>,
  options: {
    readonly title: string;
    readonly draft: ReadonlyArray<string>;
    readonly onClose: M;
    readonly children: Native.ViewElement<M, R, Native.ViewEvents, 'view'>;
  },
) {
  return DraftSheet<M, never, { body: View.Element<M, R> }>(h, {
    key: options.title,
    props: { title: options.title, draft: options.draft },
    slots: { body: View.build(options.children, []) },
    onEmit: { Closed: () => options.onClose },
  });
}
