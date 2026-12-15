export type ScreenOptions = {
  /**
   * Whether native `screen` applies the bottom safe-area inset itself.
   * Defaults to `true`. Set to `false` when a surrounding shell (such as
   * `tabBar`) already owns the bottom inset so it is not applied twice.
   */
  readonly insetBottom?: boolean | undefined;
};
