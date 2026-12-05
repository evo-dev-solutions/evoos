// Web Worker entry. Served from /sandbox/runner.js with its own strict CSP (no network).
import { execute } from './exec';

self.onmessage = async (ev: MessageEvent<{ id: number; code: string }>) => {
  const { id, code } = ev.data;
  const result = await execute(code);
  (self as unknown as Worker).postMessage({ id, ...result });
};
