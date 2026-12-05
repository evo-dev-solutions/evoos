import { FsError, basename, join, HOME, extname, normalize } from '../fs';
import { h, ta, ti } from '../dom';
import { choose3, promptText, toast } from '../dialog';
import { t } from '../i18n';
import { registerApp, type Sys } from '../os';
import { runInSandbox } from '../sandbox';
import { launch } from './common';

export function editorApp(sys: Sys, file?: string) {
  let path: string | null = null;
  let saved = '';
  const area = h('textarea', { class: 'etext', spellcheck: 'false', wrap: 'off' });
  ta(area, { 'aria-label': 'editor.text' });
  const out = h('pre', { class: 'eout', 'aria-live': 'polite' });
  const outBox = h('div', { class: 'eoutbox', hidden: true }, ti('h3', 'editor.output'), out);
  const label = h('span', { class: 'epath' });
  const ref: { win?: ReturnType<typeof launch> } = {};

  const dirty = () => area.value !== saved;
  const name = () => (path ? basename(path) : t('editor.untitled'));
  const title = () => `${dirty() ? '● ' : ''}${name()} — ${t('app.editor')}`;
  const sync = () => {
    label.textContent = path ?? t('editor.untitled');
    ref.win?.setTitle(title());
  };

  const load = (p: string) => {
    try {
      const norm = normalize(p, sys.ctx.cwd);
      area.value = sys.fs.readFile(norm);
      saved = area.value;
      path = norm;
      sync();
    } catch (e) {
      toast(e instanceof FsError ? `${e.code}: ${p}` : String(e));
    }
  };

  const save = async (as = false): Promise<boolean> => {
    let target = path;
    if (!target || as) {
      const p = await promptText(t('editor.promptSave'), target ?? join(HOME, 'Documents', 'untitled.txt'));
      if (!p?.trim()) return false;
      target = normalize(p.trim(), HOME);
    }
    try {
      sys.fs.writeFile(target, area.value);
    } catch (e) {
      toast(e instanceof FsError ? `${e.code}: ${target}` : String(e));
      return false;
    }
    path = target;
    saved = area.value;
    sync();
    toast(t('editor.saved', { name: basename(target) }));
    return true;
  };

  const run = async () => {
    if (path && extname(path) !== 'js' && extname(path) !== 'mjs') {
      toast(t('editor.noRun'));
      return;
    }
    outBox.hidden = false;
    out.textContent = t('editor.running');
    runBtn.disabled = true;
    const r = await runInSandbox(area.value);
    runBtn.disabled = false;
    out.textContent = r.timedOut ? t('editor.timeout') : [r.out, r.error ? `✖ ${r.error}` : ''].filter(Boolean).join('\n') || '∅';
    out.classList.toggle('err', Boolean(r.error) || r.timedOut);
  };

  const newDoc = async () => {
    if (dirty()) {
      const c = await choose3(t('editor.unsaved', { name: name() }), t('editor.save'), t('dlg.no'), t('dlg.cancel'));
      if (c === 'c' || (c === 'a' && !(await save()))) return;
    }
    area.value = '';
    saved = '';
    path = null;
    out.textContent = '';
    outBox.hidden = true;
    sync();
  };
  const openDoc = async () => {
    const p = await promptText(t('editor.promptOpen'), path ?? HOME + '/');
    if (p?.trim()) load(p.trim());
  };

  const runBtn = ti('button', 'editor.run', { class: 'btn small primary', type: 'button', onclick: () => void run() });
  const bar = h(
    'div',
    { class: 'etools' },
    ti('button', 'editor.new', { class: 'btn small', type: 'button', onclick: () => void newDoc() }),
    ti('button', 'editor.open', { class: 'btn small', type: 'button', onclick: () => void openDoc() }),
    ti('button', 'editor.save', { class: 'btn small', type: 'button', onclick: () => void save() }),
    ti('button', 'editor.saveAs', { class: 'btn small', type: 'button', onclick: () => void save(true) }),
    runBtn,
    label,
  );
  area.addEventListener('input', sync);
  area.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void save();
    }
  });
  const root = h('div', { class: 'app editor' }, bar, area, outBox, ti('p', 'editor.runHint', { class: 'hint' }));
  const win = launch(
    sys,
    'editor',
    [660, 460],
    root,
    {
      minW: 360,
      onClose: async () => {
        if (!dirty()) return true;
        const c = await choose3(t('editor.unsaved', { name: name() }), t('editor.save'), t('dlg.no'), t('dlg.cancel'));
        if (c === 'c') return false;
        return c === 'b' ? true : save();
      },
    },
    title,
  );
  ref.win = win;
  if (file) load(file);
  else sync();
  setTimeout(() => area.focus(), 30);
  return win;
}

registerApp('editor', editorApp);
