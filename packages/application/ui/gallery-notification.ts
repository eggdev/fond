import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const notificationDemoMessage = UiSchema.TaggedEnum({ Dismiss: { id: Schema.String } });
export const notificationDemoSpec = {
  name: 'NotificationGallery',
  model: Schema.Struct({ dismissed: Schema.Array(Schema.String) }),
  message: notificationDemoMessage,
} as const;
