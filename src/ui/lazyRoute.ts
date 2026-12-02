import { lazy, type ComponentType } from 'react';

const FLAG = 'careeros:chunk-reload';

/**
 * React.lazy that survives a redeploy: if a tab opened before the deploy asks
 * for a chunk that no longer exists, reload once to pick up the new build.
 */
export function lazyRoute<T extends ComponentType<object>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await load();
      sessionStorage.removeItem(FLAG);
      return mod;
    } catch (err) {
      let reloaded = false;
      try {
        reloaded = sessionStorage.getItem(FLAG) === '1';
        sessionStorage.setItem(FLAG, '1');
      } catch {
        reloaded = true; // no storage: don't risk a reload loop
      }
      if (!reloaded) {
        window.location.reload();
        return new Promise<never>(() => {});
      }
      throw err;
    }
  });
}
