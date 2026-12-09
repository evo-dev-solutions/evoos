// A small POSIX-flavoured shell over the virtual filesystem: pipes, redirects, &&, ;, globs, variables, history.
import { FsError, HOME, type VFS, basename, dirname, extname, formatSize, join, normalize } from './fs';
import { evaluate, formatResult } from './calc';

export interface Host {
  open(target: string): string | null; // returns an error message, or null when it opened something
  clear(): void;
  setTheme(t: string): boolean;
  runJs(code: string): Promise<{ out: string; error: string | null; timedOut: boolean }>;
  reboot(): void;
}

export interface Ctx {
  fs: VFS;
  cwd: string;
  env: Record<string, string>;
  history: string[];
  host: Host;
  started: number;
}

export interface ExecResult {
  out: string;
  code: number;
}

class CmdError extends Error {
  constructor(
    msg: string,
    public readonly code = 1,
  ) {
    super(msg);
  }
}

export const APP_NAMES = ['files', 'terminal', 'editor', 'calculator', 'notes', 'viewer', 'settings', 'about'];

export function newCtx(fs: VFS, host: Host): Ctx {
  return {
    fs,
    cwd: HOME,
    env: { USER: 'user', HOME, SHELL: '/bin/evosh', HOSTNAME: 'evoos' },
    history: [],
    host,
    started: Date.now(),
  };
}

type Tok = { kind: 'word'; v: string; quoted: boolean } | { kind: 'op'; v: string };

export function tokenize(line: string): Tok[] {
  const toks: Tok[] = [];
  let cur = '';
  let has = false;
  let quoted = false;
  const flush = () => {
    if (has) toks.push({ kind: 'word', v: cur, quoted });
    cur = '';
    has = false;
    quoted = false;
  };
  for (let i = 0; i < line.length; i++) {
    const c = line.charAt(i);
    if (c === "'" || c === '"') {
      const end = line.indexOf(c, i + 1);
      if (end < 0) throw new CmdError('unterminated quote');
      let seg = line.slice(i + 1, end);
      if (c === '"') seg = seg.replace(/\\(["\\$])/g, '$1');
      // Marker so variables expand only inside double quotes and never in single quotes.
      cur += c === "'" ? seg.replace(/\$/g, '\u0000') : seg;
      has = true;
      quoted = true;
      i = end;
    } else if (c === '\\' && i + 1 < line.length) {
      cur += line.charAt(++i);
      has = true;
    } else if (/\s/.test(c)) flush();
    else if (c === '|' || c === ';' || c === '>' || c === '&') {
      if (c === '&' && line.charAt(i + 1) !== '&') throw new CmdError('background jobs are not supported');
      flush();
      const two = c === '>' && line.charAt(i + 1) === '>' ? '>>' : c === '&' ? '&&' : c;
      toks.push({ kind: 'op', v: two });
      i += two.length - 1;
    } else {
      cur += c;
      has = true;
    }
  }
  flush();
  return toks;
}

function expandVars(s: string, ctx: Ctx): string {
  return s.replace(/\$\{?(\w+)\}?/g, (_, k: string) => (k === 'PWD' ? ctx.cwd : (ctx.env[k] ?? ''))).replace(/\u0000/g, '$'); // eslint-disable-line no-control-regex -- NUL is the placeholder for an escaped $;
}

function globToRe(g: string): RegExp {
  return new RegExp(
    '^' +
      g
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.') +
      '$',
  );
}

function expandWord(w: string, quoted: boolean, ctx: Ctx): string[] {
  let v = expandVars(w, ctx);
  if (!quoted && (v === '~' || v.startsWith('~/'))) v = HOME + v.slice(1);
  if (!quoted && /[*?]/.test(v)) {
    const dir = dirname(normalize(v, ctx.cwd));
    const re = globToRe(basename(v));
    try {
      const hits = ctx.fs
        .readdir(dir)
        .filter((e) => re.test(e.name) && (basename(v).startsWith('.') || !e.name.startsWith('.')))
        .map((e) => (v.includes('/') ? v.slice(0, v.lastIndexOf('/') + 1) + e.name : e.name));
      if (hits.length) return hits;
    } catch {
      /* fall through to literal */
    }
  }
  return [v];
}

interface Stage {
  argv: string[];
}
interface Pipeline {
  stages: Stage[];
  redirect: { mode: '>' | '>>'; file: string } | null;
  sep: '&&' | ';' | null; // how it connects to the previous pipeline
}

function parse(line: string, ctx: Ctx): Pipeline[] {
  const toks = tokenize(line);
  const pipes: Pipeline[] = [];
  let cur: Pipeline = { stages: [{ argv: [] }], redirect: null, sep: null };
  let i = 0;
  const finish = (sep: '&&' | ';') => {
    if (!cur.stages.every((s) => s.argv.length)) throw new CmdError('syntax error near unexpected token');
    pipes.push(cur);
    cur = { stages: [{ argv: [] }], redirect: null, sep };
  };
  while (i < toks.length) {
    const tk = toks[i++] as Tok;
    if (tk.kind === 'word') {
      const stage = cur.stages[cur.stages.length - 1] as Stage;
      stage.argv.push(...expandWord(tk.v, tk.quoted, ctx));
    } else if (tk.v === '|') cur.stages.push({ argv: [] });
    else if (tk.v === '>' || tk.v === '>>') {
      const f = toks[i++];
      if (!f || f.kind !== 'word') throw new CmdError('syntax error: expected file after redirect');
      cur.redirect = { mode: tk.v, file: expandVars(f.v, ctx) };
    } else finish(tk.v === '&&' ? '&&' : ';');
  }
  if (cur.stages.some((s) => s.argv.length) || pipes.length === 0) {
    if (!cur.stages.every((s) => s.argv.length)) {
      if (pipes.length === 0 && cur.stages.length === 1 && cur.stages[0]?.argv.length === 0) return [];
      throw new CmdError('syntax error near unexpected token');
    }
    pipes.push(cur);
  }
  return pipes;
}

type Cmd = (args: string[], io: { stdin: string | null; ctx: Ctx }) => string | Promise<string>;

function fsMsg(e: unknown, p?: string): never {
  if (e instanceof FsError) {
    const msg: Record<string, string> = {
      ENOENT: 'No such file or directory',
      EEXIST: 'File exists',
      ENOTDIR: 'Not a directory',
      EISDIR: 'Is a directory',
      EINVAL: 'Invalid argument',
      ENOTEMPTY: 'Directory not empty',
      EQUOTA: 'Disk full (storage quota reached)',
      EBUSY: 'Resource busy',
    };
    throw new CmdError(`${p ?? e.path}: ${msg[e.code] ?? e.code}`);
  }
  throw e;
}

function flags(args: string[], known: string): { flags: Set<string>; rest: string[] } {
  const f = new Set<string>();
  const rest: string[] = [];
  let endOpts = false;
  for (const a of args) {
    if (!endOpts && a === '--') endOpts = true;
    else if (!endOpts && /^-[a-zA-Z]+$/.test(a)) {
      for (const ch of a.slice(1)) {
        if (!known.includes(ch)) throw new CmdError(`invalid option -- '${ch}'`);
        f.add(ch);
      }
    } else rest.push(a);
  }
  return { flags: f, rest };
}

const textOf = (io: { stdin: string | null; ctx: Ctx }, files: string[]): string => {
  if (!files.length) return io.stdin ?? '';
  return files
    .map((f) => {
      try {
        return io.ctx.fs.readFile(normalize(f, io.ctx.cwd));
      } catch (e) {
        return fsMsg(e, f);
      }
    })
    .join('');
};

const lines = (s: string): string[] => (s === '' ? [] : s.replace(/\n$/, '').split('\n'));

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const fmtDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const COMMANDS: Record<string, { run: Cmd; help: string }> = {
  help: {
    help: 'show this list',
    run: () =>
      Object.entries(COMMANDS)
        .map(([n, c]) => `  ${n.padEnd(9)} ${c.help}`)
        .join('\n') + '\n\nPipes (|), redirects (> >>), && ; globs (*.txt), $VARS and ~ work. Tab completes.',
  },
  ls: {
    help: 'list directory contents (-l long, -a hidden)',
    run: (a, { ctx }) => {
      const { flags: f, rest } = flags(a, 'la');
      const targets = rest.length ? rest : ['.'];
      const out: string[] = [];
      for (const t of targets) {
        const p = normalize(t, ctx.cwd);
        try {
          const n = ctx.fs.stat(p);
          const entries = n.type === 'dir' ? ctx.fs.readdir(p) : [{ name: basename(p), node: n }];
          if (targets.length > 1) out.push(`${t}:`);
          for (const e of entries.filter((e) => f.has('a') || !e.name.startsWith('.'))) {
            if (f.has('l'))
              out.push(
                `${e.node.type === 'dir' ? 'd' : '-'}  ${(e.node.type === 'dir' ? '-' : formatSize(e.node.content.length)).padStart(8)}  ${fmtDate(e.node.mtime)}  ${e.name}${e.node.type === 'dir' ? '/' : ''}`,
              );
            else out.push(e.name + (e.node.type === 'dir' ? '/' : ''));
          }
        } catch (e) {
          fsMsg(e, t);
        }
      }
      return out.length ? out.join(f.has('l') ? '\n' : '  ').replace(/ {2}(?=\S+:$)/gm, '\n') + '\n' : '';
    },
  },
  cd: {
    help: 'change directory',
    run: (a, { ctx }) => {
      const p = normalize(a[0] ?? '~', ctx.cwd);
      if (!ctx.fs.exists(p)) throw new CmdError(`${a[0]}: No such file or directory`);
      if (!ctx.fs.isDir(p)) throw new CmdError(`${a[0]}: Not a directory`);
      ctx.cwd = p;
      return '';
    },
  },
  pwd: { help: 'print working directory', run: (_a, { ctx }) => ctx.cwd + '\n' },
  cat: {
    help: 'print files (or stdin)',
    run: (a, io) => {
      if (io.stdin !== null && !a.length) return io.stdin;
      return textOf(io, a);
    },
  },
  echo: {
    help: 'print text (-n no newline)',
    run: (a) => {
      const n = a[0] === '-n';
      return (n ? a.slice(1) : a).join(' ') + (n ? '' : '\n');
    },
  },
  mkdir: {
    help: 'create directories (-p parents)',
    run: (a, { ctx }) => {
      const { flags: f, rest } = flags(a, 'p');
      if (!rest.length) throw new CmdError('missing operand');
      for (const p of rest)
        try {
          ctx.fs.mkdir(normalize(p, ctx.cwd), f.has('p'));
        } catch (e) {
          fsMsg(e, p);
        }
      return '';
    },
  },
  touch: {
    help: 'create empty files',
    run: (a, { ctx }) => {
      if (!a.length) throw new CmdError('missing operand');
      for (const p of a) {
        const full = normalize(p, ctx.cwd);
        try {
          if (!ctx.fs.exists(full)) ctx.fs.writeFile(full, '');
        } catch (e) {
          fsMsg(e, p);
        }
      }
      return '';
    },
  },
  rm: {
    help: 'remove files (-r directories, -f ignore missing)',
    run: (a, { ctx }) => {
      const { flags: f, rest } = flags(a, 'rf');
      if (!rest.length) throw new CmdError('missing operand');
      for (const p of rest)
        try {
          ctx.fs.rm(normalize(p, ctx.cwd), f.has('r'));
        } catch (e) {
          if (!(f.has('f') && e instanceof FsError && e.code === 'ENOENT'))
            fsMsg(e instanceof FsError && e.code === 'ENOTEMPTY' ? new FsError('EISDIR', e.path) : e, p);
        }
      return '';
    },
  },
  mv: {
    help: 'move or rename',
    run: (a, { ctx }) => {
      if (a.length < 2) throw new CmdError('usage: mv SOURCE... DEST');
      const dst = normalize(a[a.length - 1] as string, ctx.cwd);
      for (const s of a.slice(0, -1))
        try {
          ctx.fs.mv(normalize(s, ctx.cwd), dst);
        } catch (e) {
          fsMsg(e, s);
        }
      return '';
    },
  },
  cp: {
    help: 'copy (-r directories)',
    run: (a, { ctx }) => {
      const { flags: f, rest } = flags(a, 'r');
      if (rest.length < 2) throw new CmdError('usage: cp [-r] SOURCE... DEST');
      const dst = normalize(rest[rest.length - 1] as string, ctx.cwd);
      for (const s of rest.slice(0, -1))
        try {
          ctx.fs.cp(normalize(s, ctx.cwd), dst, f.has('r'));
        } catch (e) {
          fsMsg(e, s);
        }
      return '';
    },
  },
  tree: {
    help: 'show a directory tree',
    run: (a, { ctx }) => {
      const root = normalize(a[0] ?? '.', ctx.cwd);
      const out: string[] = [];
      const rec = (p: string, prefix: string) => {
        let entries;
        try {
          entries = ctx.fs.readdir(p);
        } catch (e) {
          return fsMsg(e, p);
        }
        entries.forEach((e, i) => {
          const last = i === entries.length - 1;
          out.push(`${prefix}${last ? '└── ' : '├── '}${e.name}${e.node.type === 'dir' ? '/' : ''}`);
          if (e.node.type === 'dir') rec(join(p, e.name), prefix + (last ? '    ' : '│   '));
        });
      };
      out.push(a[0] ?? '.');
      rec(root, '');
      return out.join('\n') + '\n';
    },
  },
  find: {
    help: 'find files: find [path] [-name pattern]',
    run: (a, { ctx }) => {
      let pattern: RegExp | null = null;
      const i = a.indexOf('-name');
      if (i >= 0) pattern = globToRe(a[i + 1] ?? '*');
      const start = a[0] && !a[0].startsWith('-') ? a[0] : '.';
      const base = normalize(start, ctx.cwd);
      const out: string[] = [];
      try {
        ctx.fs.walk(base, (p) => {
          if (!pattern || pattern.test(basename(p)))
            out.push(p === base ? start : start.replace(/\/$/, '') + p.slice(base.length === 1 ? 0 : base.length));
        });
      } catch (e) {
        fsMsg(e, start);
      }
      return out.join('\n') + '\n';
    },
  },
  grep: {
    help: 'search text: grep [-i -n -v -c] pattern [files]',
    run: (a, io) => {
      const { flags: f, rest } = flags(a, 'invc');
      const pat = rest.shift();
      if (pat === undefined) throw new CmdError('usage: grep [-invc] PATTERN [FILE...]');
      let re: RegExp;
      try {
        re = new RegExp(pat, f.has('i') ? 'i' : '');
      } catch {
        throw new CmdError('invalid regular expression');
      }
      const out: string[] = [];
      let count = 0;
      const srcs = rest.length ? rest : [null];
      for (const file of srcs) {
        const text = file === null ? (io.stdin ?? '') : textOf(io, [file]);
        lines(text).forEach((l, n) => {
          if (re.test(l) !== f.has('v')) {
            count++;
            out.push(`${srcs.length > 1 && file ? file + ':' : ''}${f.has('n') ? n + 1 + ':' : ''}${l}`);
          }
        });
      }
      return (f.has('c') ? String(count) : out.join('\n')) + (out.length || f.has('c') ? '\n' : '');
    },
  },
  wc: {
    help: 'count lines, words, bytes (-l -w -c)',
    run: (a, io) => {
      const { flags: f, rest } = flags(a, 'lwc');
      const s = textOf(io, rest);
      const l = (s.match(/\n/g) ?? []).length;
      const w = s.split(/\s+/).filter(Boolean).length;
      const parts = f.size ? [f.has('l') ? l : null, f.has('w') ? w : null, f.has('c') ? s.length : null] : [l, w, s.length];
      return parts.filter((x) => x !== null).join(' ') + '\n';
    },
  },
  head: {
    help: 'first lines (-n N)',
    run: (a, io) => {
      const i = a.indexOf('-n');
      const n = i >= 0 ? Number(a[i + 1]) : 10;
      const files = a.filter((_, k) => (k !== i && k !== i + 1) || i < 0);
      return (
        lines(textOf(io, files))
          .slice(0, Number.isFinite(n) ? n : 10)
          .join('\n') + '\n'
      );
    },
  },
  tail: {
    help: 'last lines (-n N)',
    run: (a, io) => {
      const i = a.indexOf('-n');
      const n = i >= 0 ? Number(a[i + 1]) : 10;
      const files = a.filter((_, k) => (k !== i && k !== i + 1) || i < 0);
      return (
        lines(textOf(io, files))
          .slice(-(Number.isFinite(n) ? n : 10))
          .join('\n') + '\n'
      );
    },
  },
  sort: {
    help: 'sort lines (-r reverse, -n numeric)',
    run: (a, io) => {
      const { flags: f, rest } = flags(a, 'rn');
      const l = lines(textOf(io, rest)).sort((x, y) =>
        f.has('n') ? Number.parseFloat(x) - Number.parseFloat(y) : x.localeCompare(y),
      );
      if (f.has('r')) l.reverse();
      return l.join('\n') + '\n';
    },
  },
  uniq: {
    help: 'drop adjacent duplicate lines',
    run: (a, io) =>
      lines(textOf(io, a))
        .filter((l, i, arr) => i === 0 || l !== arr[i - 1])
        .join('\n') + '\n',
  },
  clear: {
    help: 'clear the screen',
    run: (_a, { ctx }) => {
      ctx.host.clear();
      return '';
    },
  },
  history: {
    help: 'show command history',
    run: (_a, { ctx }) => ctx.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n') + '\n',
  },
  env: {
    help: 'show environment variables',
    run: (_a, { ctx }) =>
      Object.entries(ctx.env)
        .map(([k, v]) => `${k}=${v}`)
        .join('\n') + '\n',
  },
  export: {
    help: 'set a variable: export NAME=value',
    run: (a, { ctx }) => {
      for (const kv of a) {
        const m = /^([A-Za-z_]\w*)=(.*)$/.exec(kv);
        if (!m) throw new CmdError(`not a valid identifier: ${kv}`);
        ctx.env[m[1] as string] = m[2] as string;
      }
      return '';
    },
  },
  whoami: { help: 'print the user name', run: (_a, { ctx }) => (ctx.env.USER ?? 'user') + '\n' },
  hostname: { help: 'print the host name', run: (_a, { ctx }) => (ctx.env.HOSTNAME ?? 'evoos') + '\n' },
  date: { help: 'print the date and time', run: () => new Date().toString() + '\n' },
  uptime: {
    help: 'time since this session started',
    run: (_a, { ctx }) => {
      const s = Math.floor((Date.now() - ctx.started) / 1000);
      return `up ${Math.floor(s / 60)} min ${s % 60} s\n`;
    },
  },
  uname: {
    help: 'system name (-a all)',
    run: (a) => (a.includes('-a') ? 'EvoOS 1.0 evoos browser-simulation (not a real kernel)\n' : 'EvoOS\n'),
  },
  df: {
    help: 'virtual disk usage',
    run: (_a, { ctx }) => {
      const used = ctx.fs.totalSize();
      return `Filesystem  Size  Used  Use%\nvirtual     ${formatSize(8_000_000)}  ${formatSize(used)}  ${Math.round((used / 8_000_000) * 100)}%\n`;
    },
  },
  du: {
    help: 'size of files and folders',
    run: (a, { ctx }) => {
      const out: string[] = [];
      for (const t of a.length ? a : ['.']) {
        try {
          out.push(`${formatSize(ctx.fs.size(normalize(t, ctx.cwd))).padStart(8)}  ${t}`);
        } catch (e) {
          fsMsg(e, t);
        }
      }
      return out.join('\n') + '\n';
    },
  },
  neofetch: {
    help: 'about this system',
    run: (_a, { ctx }) =>
      [
        '  ┌──────────┐   user@evoos',
        '  │  EvoOS   │   ------------',
        '  └──────────┘   OS: EvoOS 1.0 (a browser simulation, not a real OS)',
        `                 Shell: evosh`,
        `                 Disk: ${formatSize(ctx.fs.totalSize())} of ${formatSize(8_000_000)} (browser storage)`,
        `                 Apps: ${APP_NAMES.length}`,
      ].join('\n') + '\n',
  },
  open: {
    help: 'open a file or app: open notes.md | open calculator',
    run: (a, { ctx }) => {
      if (!a[0]) throw new CmdError('usage: open FILE|APP');
      const target = APP_NAMES.includes(a[0]) ? a[0] : normalize(a[0], ctx.cwd);
      const err = ctx.host.open(target);
      if (err) throw new CmdError(err);
      return '';
    },
  },
  run: {
    help: 'run a .js file in the sandbox',
    run: async (a, { ctx }) => {
      if (!a[0]) throw new CmdError('usage: run FILE.js');
      const p = normalize(a[0], ctx.cwd);
      if (extname(p) !== 'js') throw new CmdError('only .js files can be run');
      let code: string;
      try {
        code = ctx.fs.readFile(p);
      } catch (e) {
        return fsMsg(e, a[0]);
      }
      return formatRun(await ctx.host.runJs(code));
    },
  },
  js: {
    help: 'evaluate JavaScript in the sandbox: js 2**10',
    run: async (a, { ctx }) => {
      if (!a.length) throw new CmdError('usage: js CODE');
      const code = a.join(' ');
      const res = await ctx.host.runJs(/\b(return|const|let|var|function|console)\b|;/.test(code) ? code : `return (${code})`);
      return formatRun(res);
    },
  },
  calc: {
    help: 'calculate: calc "2*(3+4)"',
    run: (a) => {
      try {
        return formatResult(evaluate(a.join(' '))) + '\n';
      } catch {
        throw new CmdError('invalid expression');
      }
    },
  },
  theme: {
    help: 'set the theme: theme light|dark|system',
    run: (a, { ctx }) => {
      if (!a[0] || !ctx.host.setTheme(a[0])) throw new CmdError('usage: theme light|dark|system');
      return '';
    },
  },
  reboot: {
    help: 'reload EvoOS (your files are kept)',
    run: (_a, { ctx }) => {
      ctx.host.reboot();
      return 'Rebooting…\n';
    },
  },
};
const NO_NET = new Set(['curl', 'wget', 'ping', 'ssh']);

function formatRun(r: { out: string; error: string | null; timedOut: boolean }): string {
  if (r.timedOut) throw new CmdError('timed out after 3 s (the sandbox was stopped)');
  const body = r.out ? r.out + '\n' : '';
  if (r.error) throw new CmdError((body ? body : '') + r.error);
  return body;
}

export const COMMAND_NAMES = Object.keys(COMMANDS);

async function runPipeline(p: Pipeline, ctx: Ctx): Promise<ExecResult> {
  let data: string | null = null;
  let out = '';
  for (const stage of p.stages) {
    const [name, ...args] = stage.argv as [string, ...string[]];
    const cmd = COMMANDS[name];
    if (!cmd) {
      return {
        out: NO_NET.has(name) ? `${name}: network access is not available in the sandbox\n` : `${name}: command not found\n`,
        code: 127,
      };
    }
    try {
      out = await cmd.run(args, { stdin: data, ctx });
      data = out;
    } catch (e) {
      if (e instanceof CmdError) return { out: `${name}: ${e.message}\n`, code: e.code };
      throw e;
    }
  }
  if (p.redirect) {
    try {
      ctx.fs.writeFile(normalize(p.redirect.file, ctx.cwd), out, { append: p.redirect.mode === '>>' });
    } catch (e) {
      try {
        fsMsg(e, p.redirect.file);
      } catch (c) {
        return { out: `${(c as Error).message}\n`, code: 1 };
      }
    }
    return { out: '', code: 0 };
  }
  return { out, code: 0 };
}

/** Executes one command line; never throws (errors become output with a non-zero code). */
export async function exec(ctx: Ctx, line: string): Promise<ExecResult> {
  const trimmed = line.trim();
  if (!trimmed) return { out: '', code: 0 };
  ctx.history.push(trimmed);
  if (ctx.history.length > 200) ctx.history.shift();
  let pipes: Pipeline[];
  try {
    pipes = parse(trimmed, ctx);
  } catch (e) {
    return { out: `evosh: ${(e as Error).message}\n`, code: 2 };
  }
  let out = '';
  let code = 0;
  for (const p of pipes) {
    if (p.sep === '&&' && code !== 0) continue;
    const r = await runPipeline(p, ctx);
    out += r.out;
    code = r.code;
  }
  return { out, code };
}

/** Tab completion for the last word of `line`. */
export function complete(ctx: Ctx, line: string): { prefix: string; options: string[] } {
  const m = /(^|\s)(\S*)$/.exec(line);
  const word = m?.[2] ?? '';
  const head = line.slice(0, line.length - word.length);
  const first = !head.trim();
  let options: string[];
  if (first && !word.includes('/')) {
    options = COMMAND_NAMES.filter((c) => c.startsWith(word));
  } else {
    const slash = word.lastIndexOf('/');
    const dirPart = slash >= 0 ? word.slice(0, slash + 1) : '';
    const namePart = word.slice(slash + 1);
    try {
      options = ctx.fs
        .readdir(normalize(dirPart || '.', ctx.cwd))
        .filter((e) => e.name.startsWith(namePart))
        .map((e) => dirPart + e.name + (e.node.type === 'dir' ? '/' : ''));
    } catch {
      options = [];
    }
  }
  return { prefix: head, options };
}
