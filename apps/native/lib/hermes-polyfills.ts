/**
 * ES2023 Array methods used across shared design-system code that Hermes omits.
 * Imported first in `src/main.ts` before any module-level evaluation runs.
 */

(() => {
  const arrayPrototype = Reflect.getPrototypeOf([]);
  const defineMissing = (name: string, fn: (...args: ReadonlyArray<never>) => unknown): void => {
    if (arrayPrototype !== null && !(name in arrayPrototype)) {
      Reflect.defineProperty(arrayPrototype, name, {
        configurable: true,
        writable: true,
        value: fn,
      });
    }
  };

  defineMissing('toSorted', function toSorted<
    T,
  >(this: ReadonlyArray<T>, compareFn?: (a: T, b: T) => number): T[] {
    const copy = [...this];
    Array.prototype.sort.call(copy, compareFn);
    return copy;
  });

  defineMissing('toReversed', function toReversed<T>(this: ReadonlyArray<T>): T[] {
    const copy = [...this];
    Array.prototype.reverse.call(copy);
    return copy;
  });

  defineMissing('findLast', function findLast<
    T,
  >(this: ReadonlyArray<T>, predicate: (value: T, index: number, array: ReadonlyArray<T>) => unknown, thisArg?: unknown):
    | T
    | undefined {
    const entries = [...this.entries()];
    Array.prototype.reverse.call(entries);
    for (const [index, value] of entries) {
      if (predicate.call(thisArg, value, index, this)) {
        return value;
      }
    }
    return undefined;
  });

  defineMissing('findLastIndex', function findLastIndex<
    T,
  >(this: ReadonlyArray<T>, predicate: (value: T, index: number, array: ReadonlyArray<T>) => unknown, thisArg?: unknown): number {
    const entries = [...this.entries()];
    Array.prototype.reverse.call(entries);
    for (const [index, value] of entries) {
      if (predicate.call(thisArg, value, index, this)) {
        return index;
      }
    }
    return -1;
  });
})();
