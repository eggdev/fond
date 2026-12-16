import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const snap = Schema.NullOr(
  Schema.Union([Schema.Number, Schema.TemplateLiteral([Schema.Number, 'px'])]),
);
export const galleryDrawerMessage = UiSchema.TaggedEnum({ Snapped: { snap } });
export const galleryDrawerSpec = {
  name: 'DrawerGallery',
  model: Schema.Struct({ snap }),
  message: galleryDrawerMessage,
} as const;
