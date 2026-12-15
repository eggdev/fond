import * as Native from '@effect/ui-native/Native';
import * as Auth from '@features/auth/model/auth';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import * as NativeList from '@repo/design-system/ui/native/list';
import { screen } from '@repo/design-system/ui/native/screen';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Option } from 'effect';
import { Component } from 'effect/ui';

export const AuthScreen = Native.component({
  ...Auth.authScreenDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...Auth.authScreenLogic,
    view: (h, model) => {
      const isSignUp = h.props.mode === 'sign-up';
      const title = isSignUp ? 'Create account' : 'Sign in';

      if (Option.isSome(model.maybeSignedInEmail)) {
        const signedInEmail = model.maybeSignedInEmail.value;

        return screen(h).children(
          h.view
            .style({
              gap: NativeTokens.nativeMetrics.spacing * 4,
              padding: NativeTokens.nativeMetrics.spacing * 4,
            })
            .children(
              heading(h, 1).children('Signed in'),
              NativeList.list(h).children(
                NativeList.listItem(h).children(text(h).children(signedInEmail)),
                NativeList.listItem(h).children(
                  button(h, {
                    label: 'Sign out',
                    variant: 'secondary',
                    disabled: model.busy,
                    onPress: Auth.AuthMessage.ClickedSignOut(),
                  }),
                ),
              ),
            ),
        );
      }

      const busyLabel = isSignUp ? 'Creating account…' : 'Signing in…';

      return screen(h).children(
        h.view
          .style({
            gap: NativeTokens.nativeMetrics.spacing * 4,
            padding: NativeTokens.nativeMetrics.spacing * 4,
          })
          .children(
            heading(h, 1).children(title),
            Option.isSome(model.maybeError) &&
              text(h).prop('role', 'alert').children(model.maybeError.value),
            NativeList.list(h).children(
              isSignUp &&
                NativeList.listItem(h).children(
                  textField(h, {
                    label: 'Name',
                    value: model.name,
                    onUpdate: (value) => Auth.AuthMessage.TypedName({ value }),
                  }),
                ),
              NativeList.listItem(h).children(
                textField(h, {
                  label: 'Email',
                  kind: 'email',
                  value: model.email,
                  onUpdate: (value) => Auth.AuthMessage.TypedEmail({ value }),
                }),
              ),
              NativeList.listItem(h).children(
                textField(h, {
                  label: 'Password',
                  kind: 'password',
                  value: model.password,
                  onUpdate: (value) => Auth.AuthMessage.TypedPassword({ value }),
                }),
              ),
              NativeList.listItem(h).children(
                button(h, {
                  label: model.busy ? busyLabel : title,
                  variant: 'primary',
                  disabled: model.busy,
                  onPress: Auth.AuthMessage.Submitted(),
                }),
              ),
            ),
          ),
      );
    },
  })
  .pipe(Component.provide(Auth.AuthCommandsLayer));
