import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execute } from '../../src/sandbox/exec';
import { DEFAULTS, sanitize } from '../../src/settings';

test('captures console output and reports the result', async () => {
  const r = await execute('console.log("a", 1, {x: 2}); return 40 + 2;');
  assert.equal(r.error, null);
  assert.match(r.out, /^a 1 \{\n {2}"x": 2\n\}\n=> 42$/);
});

test('supports await and reports thrown errors', async () => {
  assert.equal((await execute('await null; console.log("ok")')).out, 'ok');
  const r = await execute('console.log("before"); throw new RangeError("bad")');
  assert.equal(r.out, 'before');
  assert.equal(r.error, 'RangeError: bad');
  assert.match((await execute('nope(')).error ?? '', /SyntaxError/);
});

test('network and storage APIs are shadowed', async () => {
  const r = await execute(
    'return [typeof fetch, typeof XMLHttpRequest, typeof WebSocket, typeof indexedDB, typeof localStorage].join(",")',
  );
  assert.equal(r.out, '=> undefined,undefined,undefined,undefined,undefined');
});

test('output is truncated, not unbounded', async () => {
  const r = await execute('for (let i=0;i<5000;i++) console.log("line "+i)', 500);
  assert.ok(r.out.length < 700);
  assert.match(r.out, /output truncated$/);
});

test('settings are sanitised', () => {
  assert.deepEqual(sanitize(null), DEFAULTS);
  assert.deepEqual(sanitize({ theme: 'dark', wallpaper: 4, accent: 'pink', clock24: false }), {
    theme: 'dark',
    wallpaper: 4,
    accent: 'pink',
    clock24: false,
  });
  assert.deepEqual(sanitize({ theme: 'neon', wallpaper: 99, accent: '<script>' }), DEFAULTS);
});

test('the sandbox worker is served with a no-network CSP while the page keeps a strict one', () => {
  const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');
  const sandbox = /\/sandbox\/\*\n((?:\s+.+\n?)+)/.exec(headers)?.[1] ?? '';
  assert.match(sandbox, /connect-src 'none'/);
  assert.match(sandbox, /default-src 'none'/);
  const page = /\/index\.html\n((?:\s+.+\n?)+)/.exec(headers)?.[1] ?? '';
  assert.match(page, /worker-src 'self'/);
  assert.ok(!/unsafe-eval/.test(page), 'the page itself must not allow eval');
  assert.ok(!/^\/\*$/m.test(headers.replace(/^\/\*\n(?:\s+.+\n)+/m, '')), 'no second catch-all rule');
});
