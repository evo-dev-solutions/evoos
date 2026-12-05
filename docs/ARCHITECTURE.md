# Architecture

## Layers

1. **Core (no DOM)**: `fs.ts`, `shell.ts`, `calc.ts`, `sandbox/exec.ts`, `settings.ts`. These are pure modules and are unit-tested in Node.
2. **Services**: `store.ts` (persistence), `sandbox.ts` (worker host), `i18n.ts` (dictionaries).
3. **Desktop**: `wm.ts` (windows), `os.ts` (boot and app registry), `dialog.ts` (in-page dialogs), `dom.ts` (small helpers).
4. **Applications**: `apps/*.ts`. Each one registers itself and receives the `Sys` object, which exposes the disk, settings, shell context and window manager.

## Data flow

- Every mutation of the virtual disk notifies listeners. The OS debounces the notification and writes the JSON snapshot to IndexedDB after 400 ms, and again on page hide.
- The shell and the file manager share one `VFS` instance, so a file created in the terminal appears in Files without a reload.
- Language changes call `onLang` listeners, and `data-i18n` attributes are re-applied.

## Sandbox

```
main thread ── postMessage({id, code}) ──▶ worker (/sandbox/runner.js, CSP: connect-src 'none')
             ◀── {out, error} ───────────  execute(code) with console capture
```

- A new worker is created per run and terminated after 3 seconds.
- The worker is built as an IIFE so it can be loaded as a classic worker under the strict CSP.

## Build

esbuild bundles two entries: `src/main.ts` (ESM, `assets/app.js`) and `src/sandbox/runner.ts` (IIFE, `sandbox/runner.js`). Static files are copied to `dist/`, and `public/_headers` carries the security headers.
