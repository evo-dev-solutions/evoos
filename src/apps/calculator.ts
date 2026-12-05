import { evaluate, formatResult } from '../calc';
import { h, ta, ti } from '../dom';
import { t } from '../i18n';
import { registerApp, type Sys } from '../os';
import { launch } from './common';

const KEYS: [string, string, string?][] = [
  ['C', 'C', 'fn'],
  ['(', '('],
  [')', ')'],
  ['⌫', 'BS', 'fn'],
  ['÷', '÷', 'op'],
  ['7', '7'],
  ['8', '8'],
  ['9', '9'],
  ['√', '√(', 'fn'],
  ['×', '×', 'op'],
  ['4', '4'],
  ['5', '5'],
  ['6', '6'],
  ['^', '^', 'fn'],
  ['−', '−', 'op'],
  ['1', '1'],
  ['2', '2'],
  ['3', '3'],
  ['%', '%', 'fn'],
  ['+', '+', 'op'],
  ['0', '0'],
  ['.', '.'],
  ['π', 'π', 'fn'],
  ['!', '!', 'fn'],
  ['=', '=', 'eq'],
];

export function calculatorApp(sys: Sys) {
  const display = h('input', {
    class: 'cdisplay',
    type: 'text',
    inputmode: 'text',
    autocomplete: 'off',
    spellcheck: 'false',
    value: '',
  });
  ta(display, { 'aria-label': 'calc.display' });
  const result = h('output', { class: 'cresult', 'aria-live': 'polite' });
  const hist = h('ol', { class: 'chist', 'aria-label': t('calc.history') });
  ta(hist, { 'aria-label': 'calc.history' });

  const equals = () => {
    const src = display.value.trim();
    if (!src) return;
    try {
      const r = formatResult(evaluate(src));
      result.textContent = r;
      result.classList.remove('err');
      const li = h('li', {}, h('span', {}, src), h('b', {}, '= ' + r));
      li.addEventListener('click', () => {
        display.value = r;
        display.focus();
      });
      hist.prepend(li);
      while (hist.children.length > 20) hist.lastElementChild?.remove();
      display.value = r;
    } catch {
      result.textContent = t('calc.invalid');
      result.classList.add('err');
    }
  };
  const press = (v: string) => {
    if (v === 'C') {
      display.value = '';
      result.textContent = '';
    } else if (v === 'BS') display.value = display.value.slice(0, -1);
    else if (v === '=') return equals();
    else display.value += v;
    display.focus();
  };
  display.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      equals();
    } else if (e.key === 'Escape') press('C');
  });
  const pad = h(
    'div',
    { class: 'cpad' },
    ...KEYS.map(([label, v, cls]) =>
      h('button', { class: 'ckey ' + (cls ?? ''), type: 'button', onclick: () => press(v) }, label),
    ),
  );
  const root = h('div', { class: 'app calculator' }, display, result, pad, ti('h3', 'calc.history'), hist);
  const win = launch(sys, 'calculator', [320, 520], root, { minW: 280, minH: 420 });
  setTimeout(() => display.focus(), 30);
  return win;
}

registerApp('calculator', calculatorApp);
