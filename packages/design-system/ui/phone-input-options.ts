/** The options of `PhoneInput`. Web and native take the same shape. */
export type PhoneInputOptions<M> = {
  /** Tells two inputs in one view apart. */
  readonly key?: string | undefined;
  /** The number. The component only reports `onChange`; the country and the open list are its own state. */
  readonly value?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  /** A country code from the list. Default `"US"`. */
  readonly defaultCountry?: string | undefined;
  /** Default `"Phone number"`. */
  readonly placeholder?: string | undefined;
  /** Accessible name of the number field. Defaults to the placeholder. */
  readonly label?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
