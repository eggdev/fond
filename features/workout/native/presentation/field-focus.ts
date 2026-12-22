import * as Native from '@effect/ui-native/Native';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({ FocusChanged: { focused: Schema.Boolean } });
export const FieldFocus = Native.component({
  name: 'WorkoutFieldFocus',
  model: Schema.Struct({ focused: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ focused: false }),
  update: { FocusChanged: ($, { focused }) => $.evolve({ focused }) },
  parts: (p, model) => ({
    focused: model.focused,
    input: p.part('input', (node) =>
      node
        .on('focus', Message.FocusChanged({ focused: true }))
        .on('blur', Message.FocusChanged({ focused: false })),
    ),
  }),
});
