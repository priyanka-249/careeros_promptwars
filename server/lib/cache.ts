import { createHash } from 'node:crypto';

/** A small LRU cache: Map keeps insertion order, so the first key is the oldest. */
export class LRU<V> {
  private readonly map = new Map<string, V>();
  constructor(private readonly max: number) {}

  /** Returns the value for `key` and marks it as most recently used. */
  get(key: string): V | undefined {
    const v = this.map.get(key);
    if (v !== undefined) {
      this.map.delete(key);
      this.map.set(key, v);
    }
    return v;
  }

  /** Stores `value`, evicting the least recently used entry when the cache is full. */
  set(key: string, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }

  /** Number of entries currently held. */
  get size(): number {
    return this.map.size;
  }
}

/** A stable SHA-256 cache key for any JSON-serialisable value. */
export function hashKey(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
