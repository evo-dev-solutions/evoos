import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FsError, HOME, MAX_TOTAL, VFS, basename, dirname, extname, formatSize, normalize } from '../../src/fs';
import { seedFs } from '../../src/seed';

test('normalize resolves relative paths, dots, home and trailing slashes', () => {
  assert.equal(normalize('a/b/../c', '/x'), '/x/a/c');
  assert.equal(normalize('/a//b/./c/'), '/a/b/c');
  assert.equal(normalize('~'), HOME);
  assert.equal(normalize('~/Docs'), `${HOME}/Docs`);
  assert.equal(normalize('../../..', '/a'), '/');
  assert.equal(dirname('/a/b/c.txt'), '/a/b');
  assert.equal(dirname('/a'), '/');
  assert.equal(basename('/a/b/c.txt'), 'c.txt');
  assert.equal(extname('/a/Photo.JPG'), 'jpg');
  assert.equal(extname('/a/.hidden'), '');
});

test('write, read, append, overwrite and mtime', () => {
  const fs = new VFS();
  fs.mkdir('/d');
  fs.writeFile('/d/a.txt', 'hello');
  fs.writeFile('/d/a.txt', ' world', { append: true });
  assert.equal(fs.readFile('/d/a.txt'), 'hello world');
  fs.writeFile('/d/a.txt', 'x');
  assert.equal(fs.readFile('/d/a.txt'), 'x');
  assert.equal(fs.size('/d'), 1);
});

test('errors carry POSIX-like codes', () => {
  const fs = new VFS();
  fs.mkdir('/d');
  fs.writeFile('/d/f', '1');
  const code = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      return (e as FsError).code;
    }
    return 'none';
  };
  assert.equal(
    code(() => fs.readFile('/nope')),
    'ENOENT',
  );
  assert.equal(
    code(() => fs.readFile('/d')),
    'EISDIR',
  );
  assert.equal(
    code(() => fs.readdir('/d/f')),
    'ENOTDIR',
  );
  assert.equal(
    code(() => fs.mkdir('/d')),
    'EEXIST',
  );
  assert.equal(
    code(() => fs.mkdir('/a/b')),
    'ENOENT',
  );
  assert.equal(
    code(() => fs.rm('/d')),
    'ENOTEMPTY',
  );
  assert.equal(
    code(() => fs.rm('/')),
    'EBUSY',
  );
  assert.equal(
    code(() => fs.writeFile('/d/bad/name', 'x')),
    'ENOENT',
  );
  assert.equal(
    code(() => fs.writeFile('/', 'x')),
    'EISDIR',
  );
});

test('mkdir -p, rm -r, mv into directory, rename, cp -r', () => {
  const fs = new VFS();
  fs.mkdir('/a/b/c', true);
  fs.writeFile('/a/b/c/f.txt', 'data');
  fs.cp('/a', '/copy', true);
  assert.equal(fs.readFile('/copy/b/c/f.txt'), 'data');
  fs.mkdir('/dest');
  fs.mv('/a/b', '/dest');
  assert.ok(fs.exists('/dest/b/c/f.txt'));
  assert.ok(!fs.exists('/a/b'));
  fs.mv('/dest/b', '/dest/renamed');
  assert.ok(fs.exists('/dest/renamed'));
  fs.rm('/dest', true);
  assert.ok(!fs.exists('/dest'));
  assert.throws(() => fs.mv('/copy', '/copy/b/inside'), FsError);
  assert.throws(() => fs.cp('/copy', '/copy2'), FsError); // directory without recursive
});

test('readdir lists directories first, then names', () => {
  const fs = new VFS();
  fs.writeFile('/b.txt', '');
  fs.mkdir('/z');
  fs.writeFile('/a.txt', '');
  assert.deepEqual(
    fs.readdir('/').map((e) => e.name),
    ['z', 'a.txt', 'b.txt'],
  );
});

test('quota stops runaway writes', () => {
  const fs = new VFS();
  fs.writeFile('/big', 'x'.repeat(MAX_TOTAL - 10));
  assert.throws(
    () => fs.writeFile('/more', 'y'.repeat(100)),
    (e) => e instanceof FsError && e.code === 'EQUOTA',
  );
  fs.writeFile('/small', 'ok');
});

test('JSON round trip and validation', () => {
  const fs = seedFs();
  const copy = VFS.fromJSON(JSON.parse(JSON.stringify(fs.toJSON())));
  assert.equal(copy.readFile(`${HOME}/README.txt`), fs.readFile(`${HOME}/README.txt`));
  assert.throws(() => VFS.fromJSON({ root: { type: 'file', content: 'x' } }));
  assert.throws(() => VFS.fromJSON({ root: { type: 'dir', children: { 'a/b': { type: 'file', content: '' } } } }));
  assert.throws(() => VFS.fromJSON(null));
  const sparse = VFS.fromJSON({ root: { type: 'dir', children: {} } });
  assert.ok(sparse.isDir(`${HOME}/Documents`)); // home layout is repaired
});

test('seed contains the documented sample files', () => {
  const fs = seedFs();
  for (const p of ['Documents/welcome.md', 'Projects/hello.js', 'Pictures/sunset.svg', 'Notes/ideas.md', 'README.txt'])
    assert.ok(fs.exists(`${HOME}/${p}`), p);
});

test('formatSize', () => {
  assert.equal(formatSize(12), '12 B');
  assert.equal(formatSize(2048), '2.0 KB');
  assert.equal(formatSize(5 * 1024 * 1024), '5.0 MB');
});
