/**
 * Returns `value`, or throws with `message` when it is null or undefined. Used where data
 * guarantees a value (a route guard, the bundled catalog) so a broken guarantee fails loudly
 * with a clear message instead of a vague "cannot read properties of undefined".
 */
export function must<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) throw new Error(message);
  return value;
}
