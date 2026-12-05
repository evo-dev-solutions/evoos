import {
  FsError,
  HOME,
  MAX_TOTAL,
  TEXT_EXT,
  basename,
  dataUrlToBlob,
  dirname,
  extname,
  formatSize,
  isImage,
  join,
  mimeFor,
} from '../fs';
import { download, h, ta, ti } from '../dom';
import { confirmBox, promptText, toast } from '../dialog';
import { FILE_ICON, FOLDER_ICON, IMAGE_ICON } from '../icons';
import { fmtNum, locale, onLang, t } from '../i18n';
import { registerApp, type Sys } from '../os';
import { launch } from './common';

export function filesApp(sys: Sys, start?: string) {
  let cwd = start && sys.fs.isDir(start) ? start : HOME;
  let selected: string | null = null;
  const list = h('ul', { class: 'flist', role: 'listbox', tabindex: 0 });
  const path = h('input', { class: 'fpath', type: 'text', spellcheck: 'false', value: cwd });
  ta(path, { 'aria-label': 'files.path' });
  const status = h('div', { class: 'fstatus', 'aria-live': 'polite' });
  const picker = h('input', { type: 'file', multiple: true, hidden: true });

  const fail = (e: unknown) => toast(t('files.error', { msg: e instanceof FsError ? `${e.code} ${e.message}` : String(e) }));
  const sel = () => (selected ? join(cwd, selected) : null);

  const go = (p: string) => {
    if (!sys.fs.isDir(p)) return;
    cwd = p;
    selected = null;
    render();
  };

  const openEntry = (name: string) => {
    const p = join(cwd, name);
    if (sys.fs.isDir(p)) go(p);
    else sys.openPath(p);
  };

  function render() {
    path.value = cwd;
    list.textContent = '';
    let entries: ReturnType<typeof sys.fs.readdir> = [];
    try {
      entries = sys.fs.readdir(cwd);
    } catch {
      cwd = HOME;
      entries = sys.fs.readdir(cwd);
    }
    if (!entries.length) list.append(h('li', { class: 'fempty', role: 'presentation' }, t('files.empty')));
    for (const { name, node } of entries) {
      const dir = node.type === 'dir';
      const icon = dir ? FOLDER_ICON : isImage(name) ? IMAGE_ICON : FILE_ICON;
      const li = h(
        'li',
        {
          class: 'frow' + (name === selected ? ' sel' : ''),
          role: 'option',
          'aria-selected': String(name === selected),
          dataset: { name },
        },
        h('span', { class: 'ficon' + (dir ? ' dir' : '') }),
        h('span', { class: 'fname' }, name),
        h('span', { class: 'fsize' }, dir ? '—' : formatSize(sys.fs.size(join(cwd, name)))),
        h('span', { class: 'fdate' }, new Date(node.mtime).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })),
      );
      (li.firstElementChild as HTMLElement).innerHTML = icon;
      li.addEventListener('click', () => {
        selected = name;
        render();
      });
      li.addEventListener('dblclick', () => openEntry(name));
      list.append(li);
    }
    status.textContent = selected ? t('files.selected', { name: selected }) : t('files.items', { n: fmtNum(entries.length) });
    for (const b of toolbar.querySelectorAll<HTMLButtonElement>('[data-needs-sel]')) b.disabled = !selected;
  }

  list.addEventListener('keydown', (e) => {
    const rows = [...list.querySelectorAll<HTMLElement>('.frow')].map((r) => r.dataset.name as string);
    const i = selected ? rows.indexOf(selected) : -1;
    if (e.key === 'ArrowDown' && rows.length) selected = rows[Math.min(rows.length - 1, i + 1)] ?? null;
    else if (e.key === 'ArrowUp' && rows.length) selected = rows[Math.max(0, i - 1)] ?? null;
    else if (e.key === 'Enter' && selected) return openEntry(selected);
    else if (e.key === 'Backspace') go(dirname(cwd));
    else if (e.key === 'Delete' && selected) return void del();
    else return;
    e.preventDefault();
    render();
    list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  });

  const run = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      fail(e);
    }
  };
  const mk = async (kind: 'folder' | 'file') => {
    const name = await promptText(t(kind === 'folder' ? 'files.promptFolder' : 'files.promptFile'));
    if (!name?.trim()) return;
    run(() => {
      const p = join(cwd, name.trim());
      if (kind === 'folder') sys.fs.mkdir(p);
      else sys.fs.writeFile(p, '');
      selected = basename(p);
    });
    render();
  };
  const rename = async () => {
    if (!selected) return;
    const name = await promptText(t('files.promptRename', { name: selected }), selected);
    if (!name?.trim() || name === selected) return;
    run(() => {
      sys.fs.mv(join(cwd, selected as string), join(cwd, name.trim()));
      selected = name.trim();
    });
    render();
  };
  const del = async () => {
    const p = sel();
    if (!p || !(await confirmBox(t('files.confirmDelete', { name: basename(p) })))) return;
    run(() => {
      sys.fs.rm(p, true);
      selected = null;
    });
  };
  const downloadSel = () => {
    const p = sel();
    if (!p || sys.fs.isDir(p)) return;
    const node = sys.fs.stat(p);
    if (node.type !== 'file') return;
    download(
      basename(p),
      node.binary ? dataUrlToBlob(node.content) : new Blob([node.content], { type: node.mime || 'text/plain' }),
    );
  };

  picker.addEventListener('change', () => {
    for (const f of [...(picker.files ?? [])]) {
      const asText = f.type.startsWith('text/') || TEXT_EXT.includes(extname(f.name));
      if (f.size * (asText ? 1 : 1.4) > MAX_TOTAL) {
        toast(t('files.uploadTooBig', { name: f.name }));
        continue;
      }
      const r = new FileReader();
      r.onload = () => {
        run(() => sys.fs.writeFile(join(cwd, f.name), String(r.result), { binary: !asText, mime: f.type || mimeFor(f.name) }));
      };
      if (asText) r.readAsText(f);
      else r.readAsDataURL(f);
    }
    picker.value = '';
  });

  const btn = (key: Parameters<typeof ti>[1], fn: () => void, needsSel = false) => {
    const b = ti('button', key, { class: 'btn small', type: 'button', onclick: fn });
    if (needsSel) b.dataset.needsSel = '1';
    return b;
  };
  const up = btn('files.up', () => go(dirname(cwd)));
  const places = h(
    'nav',
    { class: 'places' },
    ti('h3', 'files.places'),
    ...[
      ['files.home', HOME],
      ['files.root', '/'],
    ].map(([k, p]) => {
      const b = ti('button', k as 'files.home', { class: 'place', type: 'button' });
      b.addEventListener('click', () => go(p as string));
      return b;
    }),
  );
  const toolbar = h(
    'div',
    { class: 'ftools' },
    up,
    btn('files.newFolder', () => void mk('folder')),
    btn('files.newFile', () => void mk('file')),
    btn('files.rename', () => void rename(), true),
    btn('files.delete', () => void del(), true),
    btn('files.upload', () => picker.click()),
    btn('files.download', downloadSel, true),
  );
  path.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const p = new URL(path.value || '/', 'file://' + cwd + '/').pathname.replace(/\/+$/, '') || '/';
      if (sys.fs.isDir(p)) go(p);
      else path.value = cwd;
    }
  });

  const root = h('div', { class: 'app files' }, toolbar, path, h('div', { class: 'fbody' }, places, list), status, picker);
  const offFs = sys.fs.onChange(render);
  const offLang = onLang(render);
  const off = () => (offFs(), offLang());
  render();
  const win = launch(sys, 'files', [680, 440], root, { onDispose: off, minW: 360 });
  return win;
}

registerApp('files', filesApp);
