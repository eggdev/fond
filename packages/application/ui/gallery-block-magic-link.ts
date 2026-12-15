import { simulator } from '@repo/application/ui/gallery-simulator';
import * as MagicLink from '@repo/design-system/fixtures/magic-link';
import type { MagicLinkPending } from '@repo/design-system/ui/block-magic-link-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the magic-link sample asks its stand-in server. */
export const MagicLinkIntent = UiSchema.TaggedEnum({
  Submit: { email: Schema.String },
  Resend: { email: Schema.String },
  ChangeEmail: {},
  SignIn: { via: Schema.Literals(['workAccount', 'sso']) },
  /** One second of the resend wait: the server's clock, not the block's. */
  Tick: { clock: Schema.Number },
});
type Intent = typeof MagicLinkIntent.Type;

const MagicLinkData = Schema.Struct({
  sentTo: Schema.NullOr(Schema.String),
  resendIn: Schema.Number,
  /** Which wait the ticks belong to: a new wait or a new address starts another. */
  clock: Schema.Number,
  error: Schema.String,
  notice: Schema.String,
  done: Schema.Boolean,
});
type Data = typeof MagicLinkData.Type;

const tick = (data: Data) =>
  data.resendIn > 0 ? MagicLinkIntent.Tick({ clock: data.clock }) : undefined;
const sent = (data: Data, email: string, notice: string): Data => ({
  ...data,
  sentTo: email,
  resendIn: MagicLink.MAGIC_LINK_RESEND_SECONDS,
  clock: data.clock + 1,
  error: '',
  notice,
});

/** The server sends a link in 600 ms, refuses `example.com` and `limit@` resends, and counts the resend wait down. */
export const magicLinkSample = simulator({
  name: 'GalleryBlockMagicLink',
  data: MagicLinkData,
  intent: MagicLinkIntent,
  delayMs: (intent) => (intent._tag === 'Tick' ? 1000 : 600),
  asked: (data, intent): Data => {
    if (intent._tag === 'ChangeEmail') {
      return { ...data, sentTo: null, error: '', notice: '', resendIn: 0, clock: data.clock + 1 };
    }
    return intent._tag === 'Tick' ? data : { ...data, error: '', notice: '' };
  },
  answer: (data, intent): { data: Data; next?: Intent | undefined } =>
    MagicLinkIntent.match(intent, {
      Submit: ({ email }) => {
        if (email.toLowerCase().endsWith('@example.com')) {
          return {
            data: {
              ...data,
              error:
                'We have no account for that address. Check it, or continue with your work account.',
            },
          };
        }
        const next = sent(data, email, '');
        return { data: next, next: tick(next) };
      },
      Resend: ({ email }) => {
        if (email.toLowerCase().startsWith('limit@')) {
          return {
            data: {
              ...data,
              error:
                'Too many links sent to that address. Wait a few minutes, or use a different email.',
              notice: '',
            },
          };
        }
        const next = sent(data, email, `We sent the link to ${email} again.`);
        return { data: next, next: tick(next) };
      },
      ChangeEmail: () => ({ data }),
      SignIn: () => ({ data: { ...data, error: '', notice: '', done: true } }),
      Tick: ({ clock }) => {
        if (clock !== data.clock) {
          return { data };
        }
        const next = { ...data, resendIn: Math.max(0, data.resendIn - 1) };
        return { data: next, next: tick(next) };
      },
    }),
});

/** The intent the block shows pending, skipping the clock. */
export const magicLinkPendingOf = (
  model: Parameters<typeof magicLinkSample.pending>[0],
): MagicLinkPending | undefined => {
  let pending: MagicLinkPending | undefined;
  magicLinkSample.pending(model, (intent) => {
    if (intent._tag === 'Submit') {
      pending ??= 'email';
    } else if (intent._tag === 'Resend') {
      pending ??= 'resend';
    } else if (intent._tag === 'SignIn') {
      pending ??= intent.via;
    }
    return false;
  });
  return pending;
};

export const magicLinkInitial: typeof magicLinkSample.spec.props.Type = {
  initial: { sentTo: null, resendIn: 0, clock: 0, error: '', notice: '', done: false },
};
