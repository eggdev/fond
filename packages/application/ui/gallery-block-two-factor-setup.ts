import { simulator } from '@repo/application/ui/gallery-simulator';
import * as TwoFactorSetup from '@repo/design-system/fixtures/two-factor-setup';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the two-factor sample asks its stand-in server. */
export const TwoFactorIntent = UiSchema.TaggedEnum({
  Verify: { code: Schema.String },
  Enable: {},
});

const TwoFactorData = Schema.Struct({
  codeStatus: Schema.Literals(['idle', 'error', 'success']),
  codeError: Schema.String,
  enabled: Schema.Boolean,
  enableError: Schema.String,
});
type Data = typeof TwoFactorData.Type;

const checked = (data: Data, code: string): Data =>
  code === TwoFactorSetup.SAMPLE_CODE
    ? { ...data, codeStatus: 'success', codeError: '' }
    : {
        ...data,
        codeStatus: 'error',
        codeError: `That code did not match. Codes change every 30 seconds, so use the newest one. Try ${TwoFactorSetup.SAMPLE_CODE}.`,
      };

/** The server checks a code in 700 ms (only `SAMPLE_CODE` passes) and turns two-factor on. */
export const twoFactorSample = simulator({
  name: 'GalleryBlockTwoFactorSetup',
  data: TwoFactorData,
  intent: TwoFactorIntent,
  delayMs: 700,
  asked: (data, intent): Data =>
    intent._tag === 'Enable' ? data : { ...data, codeStatus: 'idle', codeError: '' },
  answer: (data, intent) =>
    TwoFactorIntent.match(intent, {
      Verify: ({ code }) => ({ data: checked(data, code) }),
      Enable: () => ({
        data:
          data.enableError === ''
            ? { ...data, enableError: 'We could not turn on two-factor. Try again.' }
            : { ...data, enabled: true, enableError: '' },
      }),
    }),
});

export const twoFactorInitial: typeof twoFactorSample.spec.props.Type = {
  initial: { codeStatus: 'idle', codeError: '', enabled: false, enableError: '' },
};

export const twoFactorData = {
  secret: TwoFactorSetup.SECRET,
  qr: TwoFactorSetup.TWO_FACTOR_QR,
  backupCodes: TwoFactorSetup.BACKUP_CODES,
  codesHeading: TwoFactorSetup.CODES_HEADING,
  codesFileName: TwoFactorSetup.CODES_FILE_NAME,
};
