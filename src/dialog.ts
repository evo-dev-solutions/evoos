// In-page dialogs and toasts (no native alert/confirm/prompt: they block the page and cannot be styled or tested reliably).
import { h } from './dom';
import { t } from './i18n';

let layer: HTMLElement | null = null;
const getLayer = (): HTMLElement => layer ?? (layer = document.getElementById('modal-layer') ?? document.body);

function modal<T>(build: (close: (v: T) => void) => { body: HTMLElement; focus?: HTMLElement }, cancelValue: T): Promise<T> {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const close = (v: T) => {
      overlay.remove();
      prevFocus?.focus?.();
      resolve(v);
    };
    const { body, focus } = build(close);
    const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, body);
    const overlay = h('div', { class: 'overlay' }, box);
    overlay.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close(cancelValue);
      }
      if (e.key === 'Tab') {
        const f = [...box.querySelectorAll<HTMLElement>('button,input,select,textarea')].filter(
          (x) => !x.hasAttribute('disabled'),
        );
        if (!f.length) return;
        const first = f[0] as HTMLElement;
        const last = f[f.length - 1] as HTMLElement;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
    overlay.addEventListener('pointerdown', (e) => {
      if (e.target === overlay) close(cancelValue);
    });
    getLayer().append(overlay);
    (focus ?? box.querySelector<HTMLElement>('button'))?.focus();
  });
}

export function promptText(message: string, initial = ''): Promise<string | null> {
  return modal<string | null>((close) => {
    const input = h('input', { type: 'text', value: initial, spellcheck: 'false', 'aria-label': message });
    const ok = h('button', { class: 'btn primary', type: 'submit' }, t('dlg.ok'));
    const cancel = h('button', { class: 'btn', type: 'button', onclick: () => close(null) }, t('dlg.cancel'));
    const form = h('form', { class: 'dlg-form' }, h('p', {}, message), input, h('div', { class: 'dlg-btns' }, cancel, ok));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      close(input.value);
    });
    queueMicrotask(() => input.select());
    return { body: form, focus: input };
  }, null);
}

export function confirmBox(message: string, labels: { yes?: string; no?: string } = {}): Promise<boolean> {
  return modal<boolean>((close) => {
    const yes = h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, labels.yes ?? t('dlg.yes'));
    const no = h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, labels.no ?? t('dlg.no'));
    return { body: h('div', { class: 'dlg-form' }, h('p', {}, message), h('div', { class: 'dlg-btns' }, no, yes)), focus: yes };
  }, false);
}

/** Three-way choice used for "save changes before closing?". */
export function choose3(message: string, a: string, b: string, c: string): Promise<'a' | 'b' | 'c'> {
  return modal<'a' | 'b' | 'c'>((close) => {
    const bA = h('button', { class: 'btn primary', type: 'button', onclick: () => close('a') }, a);
    const bB = h('button', { class: 'btn', type: 'button', onclick: () => close('b') }, b);
    const bC = h('button', { class: 'btn', type: 'button', onclick: () => close('c') }, c);
    return { body: h('div', { class: 'dlg-form' }, h('p', {}, message), h('div', { class: 'dlg-btns' }, bC, bB, bA)), focus: bA };
  }, 'c');
}

export function info(title: string, text: string, okLabel: string): Promise<void> {
  return modal<void>((close) => {
    const ok = h('button', { class: 'btn primary', type: 'button', onclick: () => close() }, okLabel);
    return {
      body: h('div', { class: 'dlg-form' }, h('h2', {}, title), h('p', {}, text), h('div', { class: 'dlg-btns' }, ok)),
      focus: ok,
    };
  }, undefined);
}

export function toast(message: string): void {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = h('div', { class: 'toast', role: 'status' }, message);
  host.append(el);
  setTimeout(() => el.remove(), 3200);
}
