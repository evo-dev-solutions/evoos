// Runs user JavaScript and captures console output. Used inside the sandbox worker (and unit-tested in Node).
export interface RunResult {
  out: string;
  error: string | null;
}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...args: string[]
) => (...a: unknown[]) => Promise<unknown>;

// Capabilities shadowed for the user's code. The real barrier is the worker's CSP (connect-src 'none'); this is defence in depth.
const SHADOWED = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'indexedDB',
  'caches',
  'localStorage',
  'sessionStorage',
  'postMessage',
];

const show = (v: unknown): string => {
  if (typeof v === 'string') return v;
  try {
    return typeof v === 'object' && v !== null ? JSON.stringify(v, null, 2) : String(v);
  } catch {
    return String(v);
  }
};

export async function execute(code: string, maxOut = 20_000): Promise<RunResult> {
  const lines: string[] = [];
  let size = 0;
  const push = (...a: unknown[]) => {
    const line = a.map(show).join(' ');
    size += line.length + 1;
    if (size <= maxOut) lines.push(line);
    else if (size - line.length - 1 <= maxOut) lines.push('… output truncated');
  };
  const con = { log: push, info: push, warn: push, error: push, debug: push };
  try {
    const fn = new AsyncFunction('console', ...SHADOWED, code);
    const res = await fn(con, ...SHADOWED.map(() => undefined));
    if (res !== undefined) push('=>', res);
    return { out: lines.join('\n'), error: null };
  } catch (e) {
    return { out: lines.join('\n'), error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) };
  }
}
