# EvoOS

[![CI](https://github.com/evo-dev-solutions/evoos/actions/workflows/ci.yml/badge.svg)](https://github.com/evo-dev-solutions/evoos/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)
[![Zero runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen.svg)](package.json)

**EvoOS is a complete desktop environment that runs in one browser tab**: draggable windows, a virtual file system that survives reloads, a POSIX-style shell, a text editor that runs JavaScript in an isolated worker, a calculator, notes, an image viewer and settings. Nothing leaves your browser.

> EvoOS is a simulation for learning and for fun. It is not a real operating system.

Live demo: <https://evo-dev-solutions.github.io/evoos/> (English by default, French via the **FR** button or `?lang=fr`).

![EvoOS desktop with a terminal and the editor running JavaScript](docs/screenshots/desktop.png)

![EvoOS in French](docs/screenshots/desktop-fr.png)

## Features

- **Windows**: drag, resize, minimise, maximise, keyboard cycling (Alt + ← / →), close with unsaved-change protection.
- **Virtual disk**: files and folders persist in IndexedDB; export and import the whole disk as JSON.
- **Shell**: pipes, redirects, `&&`, `;`, globs, variables, history, tab completion, `grep`, `find`, `tree`, `calc`, and more. Type `help`.
- **Editor**: save, save as, and run `.js` files. Output is captured and the script is stopped after 3 seconds.
- **Sandbox**: JavaScript runs in a Web Worker served with a Content-Security-Policy that blocks all network access.
- **Calculator**: a parser that never calls `eval`, with functions, constants and history.
- **Themes**: light, dark or system, six accent colours and six wallpapers.
- **Bilingual**: English first, French on demand. Every label is translated, and a test checks that both dictionaries have the same keys.
- **Accessible**: keyboard operation, ARIA roles, visible focus, reduced-motion and forced-colours support.

## Quick start

```bash
npm ci
npm run dev          # watch build into dist/
npm run build        # production build (app + sandbox worker)
npm test             # unit tests (node:test)
npm run test:e2e     # browser tests (Playwright; set CHROME_PATH to use a local Chrome)
npm run check        # typecheck, lint, unit tests, build, e2e
```

Serve `dist/` with any static server. The `_headers` file is kept for hosts that read it (GitHub Pages ignores it) and is used by the e2e harness, so the sandbox CSP is tested for real.

## Architecture

```
src/
  fs.ts         virtual file system (POSIX-like errors, quota, JSON round trip)
  shell.ts      tokenizer, parser, pipeline executor, commands
  calc.ts       recursive-descent calculator (no eval)
  store.ts      IndexedDB persistence with in-memory fallback
  sandbox/      worker entry and the captured-console executor
  sandbox.ts    host side: one worker per run, killed after 3 s
  wm.ts         window manager (stacking, drag, resize, maximise)
  os.ts         boot, settings, disk lifecycle, app registry
  apps/         the eight applications
  i18n.ts       EN/FR dictionaries and helpers
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the data flow and the security model.

## Security

The sandbox is defence in depth: the worker's CSP is the real barrier (`connect-src 'none'`), and common network and storage APIs are also shadowed in user code. See [SECURITY.md](SECURITY.md) for the threat model and how to report a problem.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first, and run `npm run check` before you open a pull request.

## Licence

MIT. See [LICENSE](LICENSE).

---

Open source by **Evo Dev Solutions**: _Engineering the extraordinary._
