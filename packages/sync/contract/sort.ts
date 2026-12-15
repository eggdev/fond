import * as EffectArray from 'effect/Array';
import * as Order from 'effect/Order';

/** Preserve comparator semantics while returning a new collection through Effect's ordering API. */
export function sorted<A>(
  values: Iterable<A>,
  compare: (left: NoInfer<A>, right: NoInfer<A>) => number,
): A[];
export function sorted(values: Iterable<string>): string[];
export function sorted<A>(values: Iterable<A>, compare?: (left: A, right: A) => number): A[] {
  const order = Order.make<A>((left, right) => {
    if (!compare) {
      if (left < right) {
        return -1;
      }
      if (left > right) {
        return 1;
      }
      return 0;
    }
    const result = compare(left, right);
    if (result < 0) {
      return -1;
    }
    if (result > 0) {
      return 1;
    }
    return 0;
  });
  return EffectArray.sort(values, order);
}
