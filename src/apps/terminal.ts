import { complete, exec } from '../shell';
import { h, ta } from '../dom';
import { HOME } from '../fs';
import { t } from '../i18n';
import { registerApp, type Sys } from '../os';
import { launch } from './common';

let activeClear: () => void = () => undefined;
export const clearActiveTerminal = (): void => activeClear();

export function terminalApp(sys: Sys) {
  const screen = h('div', { class: 'tscreen', role: 'log', 'aria-live': 'polite' });
  const promptEl = h('span', { class: 'tprompt' });
  const input = h('input', { class: 'tinput', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  ta(input, { 'aria-label': 'term.input' });
  let hist = -1;
  let draft = '';

  const prompt = () => {
    const cwd =
      sys.ctx.cwd === HOME ? '~' : sys.ctx.cwd.startsWith(HOME + '/') ? '~' + sys.ctx.cwd.slice(HOME.length) : sys.ctx.cwd;
    return `user@evoos:${cwd}$`;
  };
  const refresh = () => (promptEl.textContent = prompt());
  const print = (text: string, cls = '') => {
    screen.append(h('div', { class: 'tline ' + cls }, text));
    screen.scrollTop = screen.scrollHeight;
  };
  const clear = () => {
    screen.textContent = '';
  };

  let busy = false;
  const submit = async () => {
    if (busy) return;
    const line = input.value;
    input.value = '';
    hist = -1;
    print(`${prompt()} ${line}`, 'cmd');
    activeClear = clear;
    busy = true;
    input.disabled = true;
    try {
      const r = await exec(sys.ctx, line);
      if (r.out) print(r.out.replace(/\n$/, ''), r.code ? 'err' : '');
    } finally {
      busy = false;
      input.disabled = false;
      refresh();
      input.focus();
    }
  };

  input.addEventListener('keydown', (e) => {
    const H = sys.ctx.history;
    if (e.key === 'Enter') {
      e.preventDefault();
      void submit();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (hist === -1) draft = input.value;
      if (hist < H.length - 1) hist++;
      input.value = H[H.length - 1 - hist] ?? '';
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hist > -1) hist--;
      input.value = hist === -1 ? draft : (H[H.length - 1 - hist] ?? '');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const { prefix, options } = complete(sys.ctx, input.value);
      if (options.length === 1) input.value = prefix + (options[0] as string);
      else if (options.length > 1) {
        let common = options[0] as string;
        for (const o of options) while (!o.startsWith(common)) common = common.slice(0, -1);
        const word = input.value.slice(prefix.length);
        if (common.length > word.length) input.value = prefix + common;
        else print(options.join('  '));
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      clear();
    }
  });

  print(t('term.welcome'), 'dim');
  refresh();
  const root = h('div', { class: 'app terminal' }, screen, h('div', { class: 'trow' }, promptEl, input));
  root.addEventListener('pointerdown', (e) => {
    if (!(e.target as HTMLElement).closest('input') && !getSelection()?.toString()) setTimeout(() => input.focus(), 0);
  });
  const win = launch(sys, 'terminal', [640, 400], root, { minW: 320 });
  activeClear = clear;
  setTimeout(() => input.focus(), 30);
  return win;
}

registerApp('terminal', terminalApp);
