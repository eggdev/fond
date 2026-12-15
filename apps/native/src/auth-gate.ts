import * as Native from '@effect/ui-native/Native';
import { AuthScreen } from '@features/auth/native/pages';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';

/**
 * Standalone native root shown while unauthenticated. Owns the device theme
 * and renders Clutch's Sign in / Create account screen without opening a `/sync` socket.
 */
export const AuthGate = Native.component({
  name: 'AuthGate',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, {
      view: () => AuthScreen(h, { key: 'auth-gate', props: { mode: 'sign-in' } }),
    }),
});
