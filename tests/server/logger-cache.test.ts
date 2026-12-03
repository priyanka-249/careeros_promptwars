import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from '../../server/lib/logger';
import { hashKey, LRU } from '../../server/lib/cache';

afterEach(() => vi.restoreAllMocks());

describe('createLogger', () => {
  it('prefixes messages with the scope', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const log = createLogger('ai', 'debug');
    log.info('a');
    log.warn('b');
    log.error('c');
    expect(info).toHaveBeenCalledWith('[ai] a');
    expect(warn).toHaveBeenCalledWith('[ai] b');
    expect(error).toHaveBeenCalledWith('[ai] c');
  });

  it('drops messages below the configured level', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    createLogger('x', 'error').info('hidden');
    createLogger('x', 'error').warn('hidden');
    createLogger('x', 'silent').error('hidden');
    expect(info).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('reads LOG_LEVEL and ignores unknown values', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.stubEnv('LOG_LEVEL', 'WARN');
    createLogger('x').info('hidden');
    expect(info).not.toHaveBeenCalled();
    vi.stubEnv('LOG_LEVEL', 'shouty');
    createLogger('x').info('shown');
    expect(info).toHaveBeenCalledWith('[x] shown');
    vi.unstubAllEnvs();
  });
});

describe('LRU and hashKey', () => {
  it('evicts the least recently used entry', () => {
    const lru = new LRU<number>(2);
    lru.set('a', 1);
    lru.set('b', 2);
    expect(lru.get('a')).toBe(1); // a is now the newest
    lru.set('c', 3);
    expect(lru.get('b')).toBeUndefined();
    expect(lru.get('a')).toBe(1);
    expect(lru.size).toBe(2);
  });

  it('hashes equal values to the same 64-char key', () => {
    expect(hashKey({ a: 1 })).toBe(hashKey({ a: 1 }));
    expect(hashKey({ a: 1 })).not.toBe(hashKey({ a: 2 }));
    expect(hashKey('x')).toMatch(/^[0-9a-f]{64}$/);
  });
});
