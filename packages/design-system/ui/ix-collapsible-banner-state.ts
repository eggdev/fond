import type { IxBannerState } from '@repo/design-system/ui/ix-collapsible-banner-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixBannerStateSchema = Schema.Literals(['open', 'folded', 'dismissed']);

export const ixCollapsibleBannerMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Folded: {},
  Dismissed: {},
});

export const ixCollapsibleBannerEvents = UiSchema.TaggedEnum({
  StateChanged: { state: ixBannerStateSchema },
  Dismissed: {},
});

export const ixCollapsibleBannerSpec = {
  name: 'IxCollapsibleBanner',
  props: Schema.Struct({
    state: Schema.optional(ixBannerStateSchema),
    defaultState: ixBannerStateSchema,
  }),
  model: Schema.Struct({
    internal: ixBannerStateSchema,
  }),
  message: ixCollapsibleBannerMessage,
  events: ixCollapsibleBannerEvents,
} as const;

export type IxCollapsibleBannerProps = typeof ixCollapsibleBannerSpec.props.Type;
export type IxCollapsibleBannerModel = typeof ixCollapsibleBannerSpec.model.Type;

export function currentIxBannerState(
  props: IxCollapsibleBannerProps,
  model: IxCollapsibleBannerModel,
): IxBannerState {
  return props.state ?? model.internal;
}

export function nextIxBannerToggleState(current: IxBannerState): IxBannerState {
  return current === 'open' ? 'folded' : 'open';
}

export const ixBannerNoticeIcon = [
  ['circle', { cx: '12', cy: '12', r: '10' }],
  ['path', { d: 'M12 16v-4' }],
  ['path', { d: 'M12 8h.01' }],
] as const;

export const ixBannerCloseIcon = [
  ['path', { d: 'M18 6 6 18' }],
  ['path', { d: 'm6 6 12 12' }],
] as const;
