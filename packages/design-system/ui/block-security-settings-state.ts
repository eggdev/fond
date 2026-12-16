import { qrEncode } from '@repo/design-system/ui/block-security-settings-qr';
import type { QrGrid } from '@repo/design-system/ui/block-security-settings-qr';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const qrPath = (grid: QrGrid) => {
  const parts: string[] = [];
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y] ?? [];
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end]) {
        end++;
      }
      parts.push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  }
  return parts.join('');
};

export type SecurityDevice = {
  readonly id: string;
  readonly name: string;
  readonly app: string;
  readonly place: string;
  readonly seen: string;
  readonly kind: 'laptop' | 'phone' | 'tablet';
  readonly flag?: 'this' | 'new';
};

export const SECURITY_DEVICES: ReadonlyArray<SecurityDevice> = [
  {
    id: 'mac',
    name: 'MacBook Air',
    app: 'Chrome on macOS',
    place: 'Bristol, UK',
    seen: 'Active now',
    kind: 'laptop',
    flag: 'this',
  },
  {
    id: 'win',
    name: 'Windows desktop',
    app: 'Edge on Windows',
    place: 'Porto, Portugal',
    seen: 'Today at 6:12 am',
    kind: 'laptop',
    flag: 'new',
  },
  {
    id: 'pixel',
    name: 'Pixel 8',
    app: 'Fernhill for Android',
    place: 'Bristol, UK',
    seen: '2 hours ago',
    kind: 'phone',
  },
  {
    id: 'tablet',
    name: 'Front desk tablet',
    app: 'Safari on iPadOS',
    place: 'Harbour Street clinic',
    seen: 'Yesterday at 5:40 pm',
    kind: 'tablet',
  },
];

const DeviceSchema = Schema.Struct({ id: Schema.String });

export const BACKUP_CODES = [
  '7Q4M-2KXD',
  'H8ZP-6NRT',
  '3WCF-9LBA',
  'KD2V-5YEG',
  'P6TJ-8QMU',
  'R9XA-4HNS',
  'M2LE-7CWK',
  'Y5BG-3TFP',
] as const;

export const SETUP_KEY = 'FERN 4K2Q 5XHT 7MPL';
export const SETUP_STEPS = ['Choose a method', 'Confirm a code', 'Keep backup codes'] as const;

const SETUP_URI = `otpauth://totp/Fernhill:you@example.com?secret=${SETUP_KEY.replaceAll(' ', '')}&issuer=Fernhill`;
const QR_GRID = qrEncode(SETUP_URI);
export const QR_SIZE = QR_GRID.length;
export const QR_PATH = qrPath(QR_GRID);

export const strengthOf = (value: string): number => {
  if (value.length < 10) {
    return 0;
  }
  let score = 1;
  if (/[a-z]/iu.test(value) && /\d/u.test(value)) {
    score++;
  }
  if (
    /[^a-z0-9]/iu.test(value) ||
    (/[a-z]/u.test(value) && /[A-Z]/u.test(value) && value.length >= 14)
  ) {
    score++;
  }
  return score;
};

export const STRENGTH_LABELS = ['Too short', 'Weak', 'Fair', 'Good'] as const;

export const BlockSecuritySettingsMessage = UiSchema.TaggedEnum({
  OpenedSetup: {},
  ClosedSetup: {},
  PickedMethod: { method: Schema.String },
  Continued: {},
  WentBack: {},
  TypedCode: { value: Schema.String },
  ConfirmedCode: {},
  TurnedOn: {},
  TurnedOff: {},
  CopiedCodes: {},
  TogglePassword: {},
  TypedCurrent: { value: Schema.String },
  TypedNext: { value: Schema.String },
  SavedPassword: {},
  Revoked: { id: Schema.String },
  Undone: {},
  SignedOutOthers: {},
});

export const blockSecuritySettingsSpec = {
  name: 'DesignSystemBlockSecuritySettings',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    twoFactor: Schema.Boolean,
    method: Schema.String,
    step: Schema.Number,
    code: Schema.String,
    codeError: Schema.NullOr(Schema.String),
    copied: Schema.Boolean,
    passwordOpen: Schema.Boolean,
    current: Schema.String,
    next: Schema.String,
    passwordError: Schema.NullOr(Schema.String),
    changedToday: Schema.Boolean,
    devices: Schema.Array(DeviceSchema),
    undo: Schema.Array(DeviceSchema),
    notice: Schema.NullOr(Schema.String),
  }),
  message: BlockSecuritySettingsMessage,
} as const;

const definition = Component.define(blockSecuritySettingsSpec);
const Message = BlockSecuritySettingsMessage;

const state = {
  init: definition.init(() => ({
    twoFactor: false,
    method: 'app',
    step: 0,
    code: '',
    codeError: null,
    copied: false,
    passwordOpen: false,
    current: '',
    next: '',
    passwordError: null,
    changedToday: false,
    devices: SECURITY_DEVICES.map((d) => ({ id: d.id })),
    undo: [],
    notice: null,
  })),
  update: definition.update({
    OpenedSetup: ($) =>
      $.evolve({
        step: 1,
        passwordOpen: false,
        code: '',
        codeError: null,
        copied: false,
        notice: null,
      }),
    ClosedSetup: ($) => $.evolve({ step: 0, code: '', codeError: null }),
    PickedMethod: ($, { method }) => $.evolve({ method }),
    Continued: ($) => $.evolve({ step: 2, code: '', codeError: null }),
    WentBack: ($) => $.evolve({ step: Math.max(1, $.model.step - 1), codeError: null }),
    TypedCode: ($, { value }) =>
      $.evolve({ code: value.replaceAll(/\D/gu, '').slice(0, 6), codeError: null }),
    ConfirmedCode: ($) =>
      $.model.code.length === 6
        ? $.evolve({ step: 3, codeError: null })
        : $.evolve({ codeError: 'Enter the 6 digits the code shows.' }),
    TurnedOn: ($) =>
      $.evolve({
        twoFactor: true,
        step: 0,
        code: '',
        notice: 'Two-factor sign-in is on.',
        undo: [],
      }),
    TurnedOff: ($) =>
      $.evolve({ twoFactor: false, notice: 'Two-factor sign-in is off.', undo: [] }),
    CopiedCodes: ($) => $.evolve({ copied: true }),
    TogglePassword: ($) =>
      $.evolve({
        passwordOpen: !$.model.passwordOpen,
        step: 0,
        current: '',
        next: '',
        passwordError: null,
      }),
    TypedCurrent: ($, { value }) => $.evolve({ current: value, passwordError: null }),
    TypedNext: ($, { value }) => $.evolve({ next: value, passwordError: null }),
    SavedPassword: ($) => {
      if ($.model.current === '') {
        return $.evolve({ passwordError: 'Enter your current password.' });
      }
      if ($.model.next.length < 10) {
        return $.evolve({ passwordError: 'Use at least 10 characters for the new password.' });
      }
      return $.evolve({
        passwordOpen: false,
        current: '',
        next: '',
        passwordError: null,
        changedToday: true,
        notice: 'Password changed.',
        undo: [],
      });
    },
    Revoked: ($, { id }) => {
      const name = SECURITY_DEVICES.find((d) => d.id === id)?.name ?? 'device';
      return $.evolve({
        devices: $.model.devices.filter((d) => d.id !== id),
        undo: [{ id }],
        notice: `Signed out ${name}.`,
      });
    },
    Undone: ($) =>
      $.evolve({
        devices: SECURITY_DEVICES.filter(
          (d) =>
            $.model.devices.some((x) => x.id === d.id) || $.model.undo.some((x) => x.id === d.id),
        ).map((d) => ({ id: d.id })),
        undo: [],
        notice: null,
      }),
    SignedOutOthers: ($) => {
      const others = $.model.devices.filter((d) => d.id !== 'mac');
      if (others.length === 0) {
        return $.model;
      }
      return $.evolve({
        devices: $.model.devices.filter((d) => d.id === 'mac'),
        undo: [],
        notice: `Signed out ${others.length} other ${others.length === 1 ? 'device' : 'devices'}.`,
      });
    },
  }),
};

type Model = typeof blockSecuritySettingsSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSecuritySettingsSpec.props.Type
>;

const blockSecuritySettingsStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockSecuritySettingsStateUpdate = Component.Update<
  typeof blockSecuritySettingsSpec.model.Type,
  typeof blockSecuritySettingsSpec.message.Type,
  never,
  typeof blockSecuritySettingsSpec.props.Type
>;

export const blockSecuritySettingsState = {
  ...blockSecuritySettingsStateRaw,
  update: (
    $: BlockSecuritySettingsStateUpdate,
    message: typeof blockSecuritySettingsSpec.message.Type,
  ) => blockSecuritySettingsStateRaw.update($, message),
};
