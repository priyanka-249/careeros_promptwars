/** Severity levels, lowest first. */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 } as const;
export type LogLevel = keyof typeof LEVELS;

/** A tiny levelled logger. Callers pass safe, pre-redacted messages only: never keys or request bodies. */
export interface Logger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

function parseLevel(raw: string | undefined): LogLevel {
  const value = raw?.trim().toLowerCase();
  return value && value in LEVELS ? (value as LogLevel) : 'info';
}

/**
 * Creates a logger that prefixes every line with `scope` and drops anything below `level`
 * (default: the LOG_LEVEL environment variable, else "info").
 */
export function createLogger(scope: string, level: LogLevel = parseLevel(process.env.LOG_LEVEL)): Logger {
  const min = LEVELS[level];
  const prefix = `[${scope}]`;
  // console is looked up on each call, so tests can spy on it after the logger is created.
  return {
    info: (message) => {
      if (LEVELS.info >= min) console.info(`${prefix} ${message}`);
    },
    warn: (message) => {
      if (LEVELS.warn >= min) console.warn(`${prefix} ${message}`);
    },
    error: (message) => {
      if (LEVELS.error >= min) console.error(`${prefix} ${message}`);
    },
  };
}
