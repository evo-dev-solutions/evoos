// Virtual filesystem: a tree of directories and files kept in memory and persisted as JSON.
export type Dir = { type: 'dir'; children: Record<string, VNode>; mtime: number };
export type File = { type: 'file'; content: string; binary: boolean; mime: string; mtime: number };
export type VNode = Dir | File;

export type FsCode = 'ENOENT' | 'EEXIST' | 'ENOTDIR' | 'EISDIR' | 'EINVAL' | 'ENOTEMPTY' | 'EQUOTA' | 'EBUSY';

export class FsError extends Error {
  constructor(
    public readonly code: FsCode,
    public readonly path: string,
  ) {
    super(`${code}: ${path}`);
    this.name = 'FsError';
  }
}

export const HOME = '/home/user';
export const MAX_TOTAL = 8_000_000; // characters across all files (data URLs count too)

/** Resolves ., .., ~ and relative paths against cwd. Always returns an absolute path without trailing slash. */
export function normalize(path: string, cwd = '/'): string {
  let p = path.trim();
  if (p === '~' || p.startsWith('~/')) p = HOME + p.slice(1);
  if (!p.startsWith('/')) p = `${cwd}/${p}`;
  const out: string[] = [];
  for (const part of p.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return '/' + out.join('/');
}

export function dirname(path: string): string {
  const i = path.lastIndexOf('/');
  return i <= 0 ? '/' : path.slice(0, i);
}

export function basename(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

export function join(...parts: string[]): string {
  return normalize(parts.join('/'));
}

export function extname(name: string): string {
  const b = basename(name);
  const i = b.lastIndexOf('.');
  return i <= 0 ? '' : b.slice(i + 1).toLowerCase();
}

const MIME: Record<string, string> = {
  txt: 'text/plain',
  md: 'text/markdown',
  js: 'text/javascript',
  ts: 'text/typescript',
  json: 'application/json',
  css: 'text/css',
  html: 'text/html',
  csv: 'text/csv',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};

export function mimeFor(name: string): string {
  return MIME[extname(name)] ?? 'application/octet-stream';
}

export const IMAGE_EXT = ['svg', 'png', 'jpg', 'jpeg', 'gif', 'webp'];
export const TEXT_EXT = ['txt', 'md', 'js', 'ts', 'json', 'css', 'html', 'csv', 'note', 'log', 'xml', 'yml', 'yaml'];

export function isImage(name: string): boolean {
  return IMAGE_EXT.includes(extname(name));
}

const now = () => Date.now();
const newDir = (): Dir => ({ type: 'dir', children: {}, mtime: now() });

function validName(name: string): boolean {
  return name.length > 0 && name.length <= 120 && !name.includes('/') && name !== '.' && name !== '..';
}

export class VFS {
  root: Dir;
  private listeners = new Set<() => void>();

  constructor(root: Dir = newDir()) {
    this.root = root;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private changed(): void {
    for (const fn of this.listeners) fn();
  }

  get(path: string): VNode | null {
    let node: VNode = this.root;
    for (const part of normalize(path).split('/').filter(Boolean)) {
      if (node.type !== 'dir') return null;
      const next: VNode | undefined = node.children[part];
      if (!next) return null;
      node = next;
    }
    return node;
  }

  exists(path: string): boolean {
    return this.get(path) !== null;
  }

  stat(path: string): VNode {
    const n = this.get(path);
    if (!n) throw new FsError('ENOENT', path);
    return n;
  }

  isDir(path: string): boolean {
    return this.get(path)?.type === 'dir';
  }

  private dirOf(path: string): Dir {
    const parent = this.get(dirname(normalize(path)));
    if (!parent) throw new FsError('ENOENT', dirname(path));
    if (parent.type !== 'dir') throw new FsError('ENOTDIR', dirname(path));
    return parent;
  }

  readdir(path: string): { name: string; node: VNode }[] {
    const n = this.stat(path);
    if (n.type !== 'dir') throw new FsError('ENOTDIR', path);
    return Object.entries(n.children)
      .map(([name, node]) => ({ name, node }))
      .sort((a, b) => (a.node.type === b.node.type ? a.name.localeCompare(b.name) : a.node.type === 'dir' ? -1 : 1));
  }

  readFile(path: string): string {
    const n = this.stat(path);
    if (n.type !== 'file') throw new FsError('EISDIR', path);
    return n.content;
  }

  writeFile(path: string, content: string, opts: { binary?: boolean; mime?: string; append?: boolean } = {}): void {
    const p = normalize(path);
    if (p === '/') throw new FsError('EISDIR', p);
    const name = basename(p);
    if (!validName(name)) throw new FsError('EINVAL', p);
    const parent = this.dirOf(p);
    const existing = parent.children[name];
    if (existing?.type === 'dir') throw new FsError('EISDIR', p);
    const next = opts.append && existing ? existing.content + content : content;
    const delta = next.length - (existing?.content.length ?? 0);
    if (this.totalSize() + delta > MAX_TOTAL) throw new FsError('EQUOTA', p);
    parent.children[name] = {
      type: 'file',
      content: next,
      binary: opts.binary ?? existing?.binary ?? false,
      mime: opts.mime ?? existing?.mime ?? mimeFor(name),
      mtime: now(),
    };
    parent.mtime = now();
    this.changed();
  }

  mkdir(path: string, recursive = false): void {
    const p = normalize(path);
    if (p === '/') return;
    if (recursive) {
      let cur = '';
      for (const part of p.split('/').filter(Boolean)) {
        cur += '/' + part;
        const n = this.get(cur);
        if (!n) this.mkdir(cur);
        else if (n.type !== 'dir') throw new FsError('ENOTDIR', cur);
      }
      return;
    }
    const name = basename(p);
    if (!validName(name)) throw new FsError('EINVAL', p);
    const parent = this.dirOf(p);
    if (parent.children[name]) throw new FsError('EEXIST', p);
    parent.children[name] = newDir();
    parent.mtime = now();
    this.changed();
  }

  rm(path: string, recursive = false): void {
    const p = normalize(path);
    if (p === '/' || p === HOME) throw new FsError('EBUSY', p);
    const n = this.stat(p);
    if (n.type === 'dir' && !recursive && Object.keys(n.children).length) throw new FsError('ENOTEMPTY', p);
    const parent = this.dirOf(p);
    delete parent.children[basename(p)];
    parent.mtime = now();
    this.changed();
  }

  /** Moves or renames; moving onto an existing directory puts the item inside it. */
  mv(src: string, dst: string): void {
    const s = normalize(src);
    let d = normalize(dst);
    if (s === '/' || s === HOME) throw new FsError('EBUSY', s);
    const node = this.stat(s);
    if (this.isDir(d)) d = join(d, basename(s));
    if (d === s) return;
    if (d.startsWith(s + '/')) throw new FsError('EINVAL', d);
    if (this.exists(d)) throw new FsError('EEXIST', d);
    const name = basename(d);
    if (!validName(name)) throw new FsError('EINVAL', d);
    const target = this.dirOf(d);
    const from = this.dirOf(s);
    delete from.children[basename(s)];
    target.children[name] = node;
    target.mtime = from.mtime = now();
    this.changed();
  }

  cp(src: string, dst: string, recursive = false): void {
    const s = normalize(src);
    let d = normalize(dst);
    const node = this.stat(s);
    if (node.type === 'dir' && !recursive) throw new FsError('EISDIR', s);
    if (this.isDir(d)) d = join(d, basename(s));
    if (d === s || d.startsWith(s + '/')) throw new FsError('EINVAL', d);
    if (this.exists(d)) throw new FsError('EEXIST', d);
    const copy = JSON.parse(JSON.stringify(node)) as VNode;
    const delta = this.sizeOf(copy);
    if (this.totalSize() + delta > MAX_TOTAL) throw new FsError('EQUOTA', d);
    const name = basename(d);
    if (!validName(name)) throw new FsError('EINVAL', d);
    const parent = this.dirOf(d);
    copy.mtime = now();
    parent.children[name] = copy;
    parent.mtime = now();
    this.changed();
  }

  private sizeOf(n: VNode): number {
    return n.type === 'file' ? n.content.length : Object.values(n.children).reduce((a, c) => a + this.sizeOf(c), 0);
  }

  size(path: string): number {
    return this.sizeOf(this.stat(path));
  }

  totalSize(): number {
    return this.sizeOf(this.root);
  }

  /** All paths below `path` (depth first), used by find and tree. */
  walk(path: string, fn: (p: string, n: VNode, depth: number) => void, depth = 0): void {
    const n = this.stat(path);
    fn(normalize(path), n, depth);
    if (n.type === 'dir') for (const { name } of this.readdir(path)) this.walk(join(path, name), fn, depth + 1);
  }

  toJSON(): { v: 1; root: Dir } {
    return { v: 1, root: this.root };
  }

  static fromJSON(data: unknown): VFS {
    const check = (n: unknown, depth: number): VNode => {
      if (depth > 40 || typeof n !== 'object' || n === null) throw new Error('invalid filesystem');
      const o = n as Record<string, unknown>;
      if (o.type === 'file' && typeof o.content === 'string') {
        return {
          type: 'file',
          content: o.content,
          binary: o.binary === true,
          mime: typeof o.mime === 'string' ? o.mime : 'application/octet-stream',
          mtime: typeof o.mtime === 'number' ? o.mtime : now(),
        };
      }
      if (o.type === 'dir' && typeof o.children === 'object' && o.children !== null) {
        const children: Record<string, VNode> = {};
        for (const [k, v] of Object.entries(o.children as Record<string, unknown>)) {
          if (!validName(k)) throw new Error('invalid name');
          children[k] = check(v, depth + 1);
        }
        return { type: 'dir', children, mtime: typeof o.mtime === 'number' ? o.mtime : now() };
      }
      throw new Error('invalid filesystem');
    };
    const root = (data as { root?: unknown })?.root;
    const r = check(root, 0);
    if (r.type !== 'dir') throw new Error('invalid filesystem');
    const fs = new VFS(r);
    if (fs.totalSize() > MAX_TOTAL * 1.5) throw new FsError('EQUOTA', '/');
    for (const d of ['/home', HOME, `${HOME}/Documents`, `${HOME}/Notes`, `${HOME}/Pictures`])
      if (!fs.exists(d)) fs.mkdir(d, true);
    return fs;
  }
}

export function formatSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Decodes a data URL to bytes (used when downloading binary files). */
export function dataUrlToBlob(url: string): Blob {
  const [head, body = ''] = url.split(',');
  const mime = /data:([^;]+)/.exec(head ?? '')?.[1] ?? 'application/octet-stream';
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
