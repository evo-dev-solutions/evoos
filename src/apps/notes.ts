import { HOME, extname, join } from '../fs';
import { h, ta, ti } from '../dom';
import { confirmBox } from '../dialog';
import { onLang, t } from '../i18n';
import { registerApp, type Sys } from '../os';
import { launch } from './common';

const DIR = join(HOME, 'Notes');
const isNote = (n: string) => ['md', 'txt', 'note'].includes(extname(n));

export function notesApp(sys: Sys) {
  let current: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const list = h('ul', { class: 'nlist' });
  const area = h('textarea', { class: 'ntext', spellcheck: 'false' });
  ta(area, { 'aria-label': 'notes.text' });
  const empty = ti('p', 'notes.empty', { class: 'nempty' });

  const titleOf = (text: string) =>
    text
      .split('\n')
      .find((l) => l.trim())
      ?.replace(/^#+\s*/, '')
      .trim()
      .slice(0, 48) || t('notes.untitled');
  const names = () => {
    sys.fs.mkdir(DIR, true);
    return sys.fs
      .readdir(DIR)
      .filter((e) => e.node.type === 'file' && isNote(e.name))
      .sort((a, b) => b.node.mtime - a.node.mtime)
      .map((e) => e.name);
  };
  const flushNow = () => {
    clearTimeout(timer);
    if (current) sys.fs.writeFile(join(DIR, current), area.value);
  };

  function render() {
    list.textContent = '';
    const all = names();
    if (current && !all.includes(current)) current = null;
    if (!current && all[0]) pick(all[0], false);
    for (const n of all) {
      const text = n === current ? area.value : sys.fs.readFile(join(DIR, n));
      const b = h(
        'button',
        { class: 'nitem' + (n === current ? ' sel' : ''), type: 'button', 'aria-pressed': String(n === current) },
        titleOf(text),
      );
      b.addEventListener('click', () => {
        flushNow();
        pick(n);
      });
      list.append(h('li', {}, b));
    }
    empty.hidden = all.length > 0;
    area.disabled = !current;
    if (!current) area.value = '';
    delBtn.disabled = !current;
  }
  function pick(n: string, redraw = true) {
    current = n;
    area.value = sys.fs.readFile(join(DIR, n));
    if (redraw) render();
  }

  const add = () => {
    flushNow();
    const n = `note-${Date.now().toString(36)}.md`;
    sys.fs.writeFile(join(DIR, n), '');
    pick(n);
    area.focus();
  };
  const remove = async () => {
    if (!current || !(await confirmBox(t('notes.confirmDelete')))) return;
    clearTimeout(timer);
    sys.fs.rm(join(DIR, current));
    current = null;
    render();
  };
  area.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      flushNow();
      render();
    }, 350);
  });

  const delBtn = ti('button', 'notes.delete', { class: 'btn small', type: 'button', onclick: () => void remove() });
  const root = h(
    'div',
    { class: 'app notes' },
    h(
      'aside',
      { class: 'nside' },
      ti('button', 'notes.new', { class: 'btn small primary', type: 'button', onclick: add }),
      list,
      empty,
    ),
    h('div', { class: 'nmain' }, area, h('div', { class: 'nbar' }, delBtn)),
  );
  const offLang = onLang(render);
  render();
  return launch(sys, 'notes', [640, 420], root, { minW: 360, onClose: () => (flushNow(), true), onDispose: offLang });
}

registerApp('notes', notesApp);
