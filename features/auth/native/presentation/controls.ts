import * as Native from '@effect/ui-native/Native';
import * as Auth from '@features/auth/model/auth';
import * as NativeApp from '@repo/application/ui/native';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const { nativeMetrics: m } = NativeTokens;
const FieldName = Schema.Literals(['name', 'email', 'password']);
const AdvanceMessage = UiSchema.TaggedEnum({
  AdvancedField: { next: FieldName },
  FocusedField: { field: Schema.NullOr(FieldName) },
});

export const FieldOrder = Native.component({
  name: 'AuthFieldOrder',
  model: Schema.NullOr(FieldName),
  message: AdvanceMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {
    AdvancedField: ($, { next }) => $.run(NativeApp.focusInput.make({ id: next })),
    FocusedField: ($, { field }) => $.set(field),
  },
  parts: (p, focused) => ({
    input: p.part('input', (input, name: typeof FieldName.Type, next?: typeof FieldName.Type) => {
      const target = input
        .ref(Native.ref(name))
        .on('focus', AdvanceMessage.FocusedField({ field: name }))
        .on('blur', AdvanceMessage.FocusedField({ field: null }))
        .style({
          minHeight: m.controlHeight,
          ...(focused === name && { borderColor: p.reads.theme.focus }),
        });
      return next === undefined
        ? target
        : target
            .prop('returnKeyType', 'next')
            .prop('submitBehavior', 'submit')
            .on('submit', AdvanceMessage.AdvancedField({ next }));
    }),
  }),
});

const LinkMessage = UiSchema.TaggedEnum({ ClickedLink: {} });
export const AuthLink = Native.component({
  name: 'AuthLink',
  props: Schema.Struct({
    target: Schema.Literals(['sign-in', 'sign-up', 'today', 'back']),
    disabled: Schema.Boolean,
  }),
  model: Schema.Null,
  message: LinkMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {
    ClickedLink: ($) => {
      const { target } = $.props;
      if (target === 'back') {
        return $.run(NativeApp.back());
      }
      const routes = {
        'sign-in': AppRoute.SignIn(),
        'sign-up': AppRoute.SignUp(),
        today: AppRoute.Workout(),
      };
      return $.run(NativeApp.replace(routes[target]));
    },
  },
  view: (h) => {
    const { target, disabled } = h.props;
    const labels = {
      'sign-in': 'Sign in',
      'sign-up': 'Sign up',
      today: 'Go to Today',
      back: 'Back to workout',
    };
    return button(h, {
      element: h.view.forward((control) =>
        control.prop('accessibilityRole', 'link').style({ minHeight: m.controlHeight }),
      ),
      label: labels[target],
      variant: target === 'today' || target === 'back' ? 'primary' : 'link',
      disabled,
      onPress: LinkMessage.ClickedLink(),
    });
  },
});

export const AuthDef = Native.component({
  ...Auth.authScreenDefinition,
  props: Schema.Struct({
    ...Auth.authScreenDefinition.props.fields,
    returnToWorkout: Schema.optional(Schema.Boolean),
  }),
  reads: Theme.nativeThemeReads,
});
