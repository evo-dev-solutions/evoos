import { t, type I18nKey } from './i18n';

type Attrs = Record<string, string | number | boolean | EventListener | Record<string, string> | undefined>;

/** Tiny hyperscript helper. Keys starting with "on" are listeners, `class`/`dataset` are special, `true` sets a boolean attribute. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...kids: (Node | string | null | undefined)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') e.className = String(v);
    else if (k === 'dataset' && typeof v === 'object') Object.assign(e.dataset, v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined) e.append(c);
  return e;
}

/** Element whose text comes from the dictionary and follows language changes (data-i18n). */
export function ti<K extends keyof HTMLElementTagNameMap>(tag: K, key: I18nKey, attrs: Attrs = {}): HTMLElementTagNameMap[K] {
  const e = h(tag, attrs);
  e.dataset.i18n = key;
  e.textContent = t(key);
  return e;
}

/** Sets translated attributes (aria-label, title, placeholder…) that follow language changes. */
export function ta<E extends HTMLElement>(e: E, pairs: Record<string, I18nKey>): E {
  const spec = Object.entries(pairs).map(([a, k]) => `${a}:${k}`);
  e.dataset.i18nAttr = (e.dataset.i18nAttr ? e.dataset.i18nAttr + ';' : '') + spec.join(';');
  for (const [a, k] of Object.entries(pairs)) e.setAttribute(a, t(k));
  return e;
}

export function svg(markup: string, cls = ''): HTMLElement {
  const s = document.createElement('span');
  s.className = cls;
  s.innerHTML = markup; // trusted, static icon markup only
  return s;
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
