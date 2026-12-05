import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOME, VFS } from '../../src/fs';
import { seedFs } from '../../src/seed';
import { complete, exec, newCtx, tokenize, type Ctx, type Host } from '../../src/shell';

function setup(): { ctx: Ctx; calls: string[] } {
  const calls: string[] = [];
  const host: Host = {
    open: (t) => (t.includes('missing') ? 'no such file' : (calls.push('open:' + t), null)),
    clear: () => void calls.push('clear'),
    setTheme: (t) => (['light', 'dark', 'system'].includes(t) ? (calls.push('theme:' + t), true) : false),
    runJs: (code) => Promise.resolve({ out: `ran ${code.length}`, error: null, timedOut: false }),
    reboot: () => void calls.push('reboot'),
  };
  return { ctx: newCtx(seedFs(), host), calls };
}
const run = async (ctx: Ctx, line: string) => (await exec(ctx, line)).out;

test('tokenizer handles quotes, escapes and operators', () => {
  assert.deepEqual(
    tokenize(`echo "a b" 'c d' e\\ f | cat > out`).map((t) => t.v),
    ['echo', 'a b', 'c d', 'e f', '|', 'cat', '>', 'out'],
  );
  assert.throws(() => tokenize('echo "oops'));
});

test('navigation: pwd, cd, relative and ~ paths', async () => {
  const { ctx } = setup();
  assert.equal(await run(ctx, 'pwd'), HOME + '\n');
  await run(ctx, 'cd Documents');
  assert.equal(await run(ctx, 'pwd'), `${HOME}/Documents\n`);
  await run(ctx, 'cd ..');
  await run(ctx, 'cd /tmp');
  assert.equal(ctx.cwd, '/tmp');
  await run(ctx, 'cd ~');
  assert.equal(ctx.cwd, HOME);
  const bad = await exec(ctx, 'cd nowhere');
  assert.equal(bad.code, 1);
  assert.match(bad.out, /No such file or directory/);
  assert.match((await exec(ctx, 'cd README.txt')).out, /Not a directory/);
});

test('ls variants', async () => {
  const { ctx } = setup();
  assert.match(await run(ctx, 'ls'), /Documents\/.*README\.txt/s);
  assert.match(await run(ctx, 'ls -l Documents'), /welcome\.md/);
  await run(ctx, 'touch .secret');
  assert.ok(!(await run(ctx, 'ls')).includes('.secret'));
  assert.ok((await run(ctx, 'ls -a')).includes('.secret'));
  assert.match((await exec(ctx, 'ls nope')).out, /No such file/);
  assert.match((await exec(ctx, 'ls -z')).out, /invalid option/);
});

test('file commands: mkdir, touch, echo redirect, cat, cp, mv, rm', async () => {
  const { ctx } = setup();
  await run(ctx, 'mkdir -p a/b/c');
  await run(ctx, 'echo hello > a/f.txt');
  await run(ctx, 'echo more >> a/f.txt');
  assert.equal(await run(ctx, 'cat a/f.txt'), 'hello\nmore\n');
  await run(ctx, 'cp a/f.txt a/g.txt');
  await run(ctx, 'mv a/g.txt a/b/h.txt');
  assert.equal(await run(ctx, 'cat a/b/h.txt'), 'hello\nmore\n');
  assert.match((await exec(ctx, 'rm a')).out, /Is a directory/);
  await run(ctx, 'rm -r a');
  assert.ok(!ctx.fs.exists(`${HOME}/a`));
  assert.equal((await exec(ctx, 'rm -f ghost')).code, 0);
  assert.equal((await exec(ctx, 'rm ghost')).code, 1);
  assert.equal(await run(ctx, 'echo -n hi'), 'hi');
});

test('pipes, grep, wc, head, tail, sort, uniq', async () => {
  const { ctx } = setup();
  await run(ctx, 'echo "b\na\nb\nc" > l.txt');
  assert.equal(await run(ctx, 'cat l.txt | sort | uniq'), 'a\nb\nc\n');
  assert.equal(await run(ctx, 'cat l.txt | grep -c b'), '2\n');
  assert.equal(await run(ctx, 'cat l.txt | wc -l'), '4\n');
  assert.equal(await run(ctx, 'head -n 1 l.txt'), 'b\n');
  assert.equal(await run(ctx, 'tail -n 1 l.txt'), 'c\n');
  assert.equal(await run(ctx, 'sort -r l.txt | head -n 1'), 'c\n');
  assert.equal(await run(ctx, 'grep -n a l.txt'), '2:a\n');
  assert.equal(await run(ctx, 'grep -v b l.txt'), 'a\nc\n');
  assert.match((await exec(ctx, 'grep "(" l.txt')).out, /invalid regular expression/);
});

test('&&, ; and exit codes', async () => {
  const { ctx } = setup();
  assert.equal(await run(ctx, 'echo a && echo b'), 'a\nb\n');
  assert.equal(await run(ctx, 'cd nowhere && echo skipped'), 'cd: nowhere: No such file or directory\n');
  assert.equal(await run(ctx, 'cd nowhere ; echo ran'), 'cd: nowhere: No such file or directory\nran\n');
  assert.equal((await exec(ctx, 'nonsense')).code, 127);
  assert.equal((await exec(ctx, 'echo a &')).code, 2);
  assert.equal((await exec(ctx, 'echo a |')).code, 2);
});

test('variables, quoting and globs', async () => {
  const { ctx } = setup();
  await run(ctx, 'export GREETING=hi');
  assert.equal(await run(ctx, 'echo $GREETING $USER'), 'hi user\n');
  assert.equal(await run(ctx, `echo '$GREETING'`), '$GREETING\n');
  assert.equal(await run(ctx, 'echo "$HOME"'), HOME + '\n');
  await run(ctx, 'touch a.txt b.txt c.md');
  assert.equal(await run(ctx, 'echo *.txt'), 'a.txt b.txt README.txt\n');
  assert.equal(await run(ctx, 'echo *.zip'), '*.zip\n');
  assert.equal(await run(ctx, 'echo ~'), HOME + '\n');
});

test('find and tree', async () => {
  const { ctx } = setup();
  const found = await run(ctx, 'find Documents -name "*.md"');
  assert.equal(found, 'Documents/welcome.md\n');
  assert.match(await run(ctx, 'tree Documents'), /├── .*\n.*└── /);
});

test('host commands: open, clear, theme, reboot, run, js', async () => {
  const { ctx, calls } = setup();
  await run(ctx, 'open Documents/welcome.md');
  await run(ctx, 'open calculator');
  assert.deepEqual(calls, [`open:${HOME}/Documents/welcome.md`, 'open:calculator']);
  assert.match((await exec(ctx, 'open missing.txt')).out, /no such file/);
  await run(ctx, 'clear');
  await run(ctx, 'theme dark');
  assert.match((await exec(ctx, 'theme neon')).out, /usage/);
  await run(ctx, 'reboot');
  assert.deepEqual(calls.slice(2), ['clear', 'theme:dark', 'reboot']);
  assert.match(await run(ctx, 'run Projects/hello.js'), /^ran \d+/);
  assert.match((await exec(ctx, 'run README.txt')).out, /only \.js/);
  assert.match(await run(ctx, 'js 2**10'), /^ran/);
});

test('sandbox failures are reported as errors', async () => {
  const { ctx } = setup();
  ctx.host.runJs = () => Promise.resolve({ out: 'partial', error: 'TypeError: x', timedOut: false });
  const r = await exec(ctx, 'js "boom()"');
  assert.equal(r.code, 1);
  assert.match(r.out, /partial\nTypeError: x/);
  ctx.host.runJs = () => Promise.resolve({ out: '', error: null, timedOut: true });
  assert.match((await exec(ctx, 'js "while(true){}"')).out, /timed out/);
});

test('network tools are honestly unavailable', async () => {
  const { ctx } = setup();
  assert.match((await exec(ctx, 'curl https://example.com')).out, /network access is not available/);
});

test('calc, history, du, neofetch tell the truth about the system', async () => {
  const { ctx } = setup();
  assert.equal(await run(ctx, 'calc "2*(3+4)"'), '14\n');
  assert.match((await exec(ctx, 'calc 1+')).out, /invalid expression/);
  assert.match(await run(ctx, 'history'), /calc/);
  assert.match(await run(ctx, 'neofetch'), /not a real OS/);
  assert.match(await run(ctx, 'uname -a'), /not a real kernel/);
  assert.match(await run(ctx, 'du Documents'), /Documents/);
});

test('tab completion for commands, files and directories', () => {
  const { ctx } = setup();
  assert.deepEqual(complete(ctx, 'neo').options, ['neofetch']);
  assert.ok(complete(ctx, 'cat Doc').options.includes('Documents/'));
  assert.deepEqual(complete(ctx, 'cat Documents/we').options, ['Documents/welcome.md']);
  assert.equal(complete(ctx, 'cat Documents/we').prefix, 'cat ');
  assert.deepEqual(complete(ctx, 'cat zzz').options, []);
});

test('empty and whitespace lines do nothing', async () => {
  const { ctx } = setup();
  assert.equal((await exec(ctx, '   ')).out, '');
  assert.equal(ctx.history.length, 0);
  assert.ok(new VFS().exists('/'));
});

test('globs keep the directory exactly as typed', async () => {
  const { ctx } = setup();
  await run(ctx, 'mkdir -p d && touch d/a.md d/b.md');
  assert.equal(await run(ctx, 'echo d/*.md'), 'd/a.md d/b.md\n');
  await run(ctx, 'cd d');
  assert.equal(await run(ctx, 'echo *.md'), 'a.md b.md\n');
});
