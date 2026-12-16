/** A fixture value that the behavior under test requires to exist. */
export function defined<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('The expected fixture value was absent.');
  }
  return value;
}
