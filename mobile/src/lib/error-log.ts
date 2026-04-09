// Global in-memory error log — captured by intercepting console.error/warn.
// Install once at app startup, then read from any screen.

const MAX_ENTRIES = 100;

export type LogEntry = {
  level: 'error' | 'warn';
  message: string;
  timestamp: string; // ISO string
};

const entries: LogEntry[] = [];
const listeners: Set<() => void> = new Set();

function notify() {
  listeners.forEach(fn => fn());
}

export function installErrorLogger() {
  const origError = console.error.bind(console);
  const origWarn = console.warn.bind(console);

  console.error = (...args: unknown[]) => {
    origError(...args);
    push('error', args);
  };

  console.warn = (...args: unknown[]) => {
    origWarn(...args);
    push('warn', args);
  };
}

function push(level: 'error' | 'warn', args: unknown[]) {
  const message = args
    .map(a => {
      if (a instanceof Error) return `${a.message}${a.stack ? '\n' + a.stack : ''}`;
      if (typeof a === 'object') {
        try { return JSON.stringify(a); } catch { return String(a); }
      }
      return String(a);
    })
    .join(' ');

  entries.unshift({ level, message, timestamp: new Date().toISOString() });
  if (entries.length > MAX_ENTRIES) entries.length = MAX_ENTRIES;
  notify();
}

export function getEntries(): LogEntry[] {
  return [...entries];
}

export function clearEntries() {
  entries.length = 0;
  notify();
}

export function subscribeToLog(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
