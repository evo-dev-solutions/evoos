// Host side of the sandbox: one disposable worker per run, killed on timeout.
import type { RunResult } from './sandbox/exec';

export const RUN_TIMEOUT_MS = 3000;

export function runInSandbox(code: string, timeoutMs = RUN_TIMEOUT_MS): Promise<RunResult & { timedOut: boolean }> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker('sandbox/runner.js');
    } catch {
      resolve({ out: '', error: 'Sandboxed execution is not available in this browser.', timedOut: false });
      return;
    }
    const done = (r: RunResult & { timedOut: boolean }) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(r);
    };
    const timer = setTimeout(() => done({ out: '', error: null, timedOut: true }), timeoutMs);
    worker.onmessage = (ev: MessageEvent<RunResult>) => done({ ...ev.data, timedOut: false });
    worker.onerror = (ev) => done({ out: '', error: ev.message || 'Worker error', timedOut: false });
    worker.postMessage({ id: 1, code });
  });
}
