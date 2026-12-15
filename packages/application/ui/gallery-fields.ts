import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const exampleFields = [
  {
    label: 'Email',
    htmlFor: 'f-email',
    description: 'We will never share it.',
    placeholder: 'you@example.com',
  },
  { label: 'Name', htmlFor: 'f-name', required: true, placeholder: 'Ada Lovelace' },
  { label: 'Nickname', htmlFor: 'f-nick', optional: true, placeholder: 'Optional' },
  {
    label: 'Username',
    htmlFor: 'f-user',
    error: 'That username is taken',
    description: 'Hidden by the error',
    value: 'ada',
  },
] as const;
export const profileFields = [
  {
    name: 'username',
    label: 'Username',
    placeholder: 'shadcn',
    description: 'This is your public display name.',
  },
  {
    name: 'email',
    label: 'Email',
    placeholder: 'you@example.com',
    description: 'We only use it for receipts.',
  },
  {
    name: 'bio',
    label: 'Bio',
    placeholder: 'Tell us a little about yourself',
    description: 'Up to 40 characters.',
  },
] as const;
export const profileDefaults = { username: '', email: '', bio: '' };
export function profileErrors(values: typeof profileDefaults) {
  return {
    username: values.username.length < 2 ? 'Username must be at least 2 characters.' : undefined,
    email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/u.test(values.email)
      ? undefined
      : 'Enter a valid email address.',
    bio: values.bio.length > 40 ? 'Bio must be 40 characters or fewer.' : undefined,
  };
}
export const profileMessage = UiSchema.TaggedEnum({
  Saved: { summary: Schema.String },
  Failed: {},
});
export const profileSpec = {
  name: 'ProfileFormDemo',
  model: Schema.Struct({ status: Schema.String }),
  message: profileMessage,
} as const;
export const profileState = {
  init: () => ({ status: 'Not submitted' }),
  update: {
    Saved: (_: unknown, { summary }: { summary: string }) => ({ status: `Saved ${summary}` }),
    Failed: () => ({ status: 'Fix the errors' }),
  },
};
export const profileSubmit = (values: typeof profileDefaults) =>
  profileMessage.Saved({ summary: `${values.username} <${values.email}>` });
