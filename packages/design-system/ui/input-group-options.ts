export type InputGroupOptions<Content, Control = Content> = {
  readonly prefix?: Content;
  readonly suffix?: Content;
  readonly size?: 'default' | 'sm';
  readonly disabled?: boolean;
  readonly error?: boolean;
  readonly className?: string;
  readonly attrs?: Readonly<globalThis.Record<string, string | undefined>>;
  readonly children: Control;
  readonly key?: string;
};
