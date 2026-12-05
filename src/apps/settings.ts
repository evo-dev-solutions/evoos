import { MAX_TOTAL, VFS, formatSize } from '../fs';
import { download, h, ta, ti } from '../dom';
import { confirmBox, toast } from '../dialog';
import { getLang, onLang, setLang, t, type I18nKey, type Lang } from '../i18n';
import { ACCENTS, WALLPAPERS, type Accent, type ThemeChoice } from '../settings';
import { registerApp, type Sys } from '../os';
import { launch } from './common';

export function settingsApp(sys: Sys) {
  const section = (key: I18nKey, ...kids: HTMLElement[]) => h('section', { class: 'sset' }, ti('h3', key), ...kids);
  const group = (label: I18nKey) => ta(h('div', { class: 'sgroup', role: 'group' }), { 'aria-label': label });

  const theme = group('set.theme');
  const accent = group('set.accent');
  const wall = group('set.wallpaper');
  const lang = group('set.language');
  const clock = h('input', { type: 'checkbox', id: 'set-clock' });
  const used = h('p', { class: 'hint' });
  const bar = h('progress', { max: MAX_TOTAL, value: 0, class: 'meter' });
  const note = h('p', { class: 'hint' });
  const picker = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });

  function render() {
    const s = sys.settings;
    theme.textContent = '';
    for (const v of ['light', 'dark', 'system'] as ThemeChoice[]) {
      const b = ti('button', `set.theme.${v}` as I18nKey, {
        class: 'btn small',
        type: 'button',
        'aria-pressed': String(s.theme === v),
      });
      b.addEventListener('click', () => (sys.patchSettings({ theme: v }), render()));
      theme.append(b);
    }
    accent.textContent = '';
    for (const a of ACCENTS as readonly Accent[]) {
      const b = h('button', { class: 'swatch acc-' + a, type: 'button', 'aria-pressed': String(s.accent === a) });
      b.dataset.i18nAttr = `aria-label:accent.${a};title:accent.${a}`;
      b.setAttribute('aria-label', t(`accent.${a}` as I18nKey));
      b.title = t(`accent.${a}` as I18nKey);
      b.addEventListener('click', () => (sys.patchSettings({ accent: a }), render()));
      accent.append(b);
    }
    wall.textContent = '';
    for (let i = 1; i <= WALLPAPERS; i++) {
      const b = h('button', {
        class: 'swatch wp wp-' + i,
        type: 'button',
        'aria-pressed': String(s.wallpaper === i),
        'aria-label': `${t('set.wallpaper')} ${i}`,
      });
      b.addEventListener('click', () => (sys.patchSettings({ wallpaper: i }), render()));
      wall.append(b);
    }
    lang.textContent = '';
    for (const [l, label] of [
      ['en', 'English'],
      ['fr', 'Français'],
    ] as [Lang, string][]) {
      const b = h('button', { class: 'btn small', type: 'button', lang: l, 'aria-pressed': String(getLang() === l) }, label);
      b.addEventListener('click', () => (setLang(l), render()));
      lang.append(b);
    }
    clock.checked = s.clock24;
    const total = sys.fs.totalSize();
    bar.value = total;
    used.textContent = t('set.used', { used: formatSize(total), total: formatSize(MAX_TOTAL) });
    note.textContent = t(sys.store.kind === 'indexeddb' ? 'set.persist.indexeddb' : 'set.persist.memory');
  }

  clock.addEventListener('change', () => sys.patchSettings({ clock24: clock.checked }));
  const exportDisk = () => download('evoos-disk.json', new Blob([JSON.stringify(sys.fs.toJSON())], { type: 'application/json' }));
  picker.addEventListener('change', () => {
    const f = picker.files?.[0];
    picker.value = '';
    if (!f) return;
    void f.text().then(async (txt) => {
      try {
        await sys.replaceDisk(VFS.fromJSON(JSON.parse(txt)));
        toast(t('set.imported'));
        render();
      } catch {
        toast(t('set.importBad'));
      }
    });
  });
  const reset = async () => {
    if (await confirmBox(t('set.resetConfirm'))) {
      await sys.resetDisk();
      render();
    }
  };

  const root = h(
    'div',
    { class: 'app settings' },
    section(
      'set.appearance',
      h('div', { class: 'srow' }, ti('span', 'set.theme'), theme),
      h('div', { class: 'srow' }, ti('span', 'set.accent'), accent),
      h('div', { class: 'srow' }, ti('span', 'set.wallpaper'), wall),
      h('label', { class: 'srow', for: 'set-clock' }, ti('span', 'set.clock'), clock),
    ),
    section('set.language', lang),
    section(
      'set.storage',
      bar,
      used,
      note,
      h(
        'div',
        { class: 'sgroup' },
        ti('button', 'set.export', { class: 'btn small', type: 'button', onclick: exportDisk }),
        ti('button', 'set.import', { class: 'btn small', type: 'button', onclick: () => picker.click() }),
        ti('button', 'set.reset', { class: 'btn small danger', type: 'button', onclick: () => void reset() }),
      ),
    ),
    picker,
  );
  const off = onLang(render);
  render();
  return launch(sys, 'settings', [520, 560], root, { minW: 320, onDispose: off });
}

registerApp('settings', settingsApp);
