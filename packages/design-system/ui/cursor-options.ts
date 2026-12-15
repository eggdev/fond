export type CursorVariant = 'default' | 'block' | 'underline';

export type CursorOptions = {
  readonly key?: string | undefined;
  readonly text: string;
  readonly label?: string | undefined;
  readonly color?: string | undefined;
  readonly variant?: CursorVariant | undefined;
  readonly speed?: number | undefined;
  readonly delay?: number | undefined;
  readonly loop?: boolean | undefined;
  readonly reducedMotion?: boolean | undefined;
  readonly className?: string | undefined;
};
