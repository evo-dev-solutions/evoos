import { HOME, basename, isImage, normalize } from '../fs';
import { h, ti } from '../dom';
import { promptText, toast } from '../dialog';
import { t } from '../i18n';
import { registerApp, type Sys } from '../os';
import { launch } from './common';

export function viewerApp(sys: Sys, file?: string) {
  const stage = h('div', { class: 'vstage' });
  const label = h('span', { class: 'epath' });
  const ref: { win?: ReturnType<typeof launch> } = {};

  const show = (p: string) => {
    const path = normalize(p, sys.ctx.cwd);
    stage.textContent = '';
    try {
      const node = sys.fs.stat(path);
      if (node.type !== 'file') throw new Error('dir');
      label.textContent = path;
      ref.win?.setTitle(`${basename(path)} — ${t('app.viewer')}`);
      if (isImage(path)) {
        const src = node.binary
          ? node.content
          : `data:${node.mime || 'image/svg+xml'};charset=utf-8,${encodeURIComponent(node.content)}`;
        stage.append(h('img', { class: 'vimg', src, alt: t('viewer.alt', { name: basename(path) }) }));
      } else if (!node.binary) {
        stage.append(h('pre', { class: 'vtext' }, node.content));
      } else {
        stage.append(h('p', { class: 'nempty' }, t('viewer.unsupported')));
      }
    } catch {
      toast(`${p}: ${t('viewer.unsupported')}`);
      stage.append(ti('p', 'viewer.empty', { class: 'nempty' }));
    }
  };
  const open = async () => {
    const p = await promptText(t('viewer.promptOpen'), HOME + '/Pictures/');
    if (p?.trim()) show(p.trim());
  };
  const root = h(
    'div',
    { class: 'app viewer' },
    h(
      'div',
      { class: 'etools' },
      ti('button', 'viewer.open', { class: 'btn small', type: 'button', onclick: () => void open() }),
      label,
    ),
    stage,
  );
  const win = launch(sys, 'viewer', [560, 420], root, { minW: 300 });
  ref.win = win;
  if (file) show(file);
  else stage.append(ti('p', 'viewer.empty', { class: 'nempty' }));
  return win;
}

registerApp('viewer', viewerApp);
