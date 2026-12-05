// Window manager: stacking, focus, drag, resize, minimise, maximise, keyboard cycling.
import { clamp, h } from './dom';
import { t } from './i18n';

export interface WinOpts {
  app: string;
  title: string;
  icon: string;
  w: number;
  h: number;
  content: HTMLElement;
  /** Return false to keep the window open (e.g. unsaved changes). */
  onClose?: () => boolean | Promise<boolean>;
  onDispose?: () => void;
  minW?: number;
  minH?: number;
}

export interface Win {
  id: number;
  app: string;
  el: HTMLElement;
  opts: WinOpts;
  minimized: boolean;
  maximized: boolean;
  setTitle(title: string): void;
  title: string;
}

const MOBILE = 720;

export class WindowManager {
  wins: Win[] = [];
  focused: Win | null = null;
  private z = 10;
  private nextId = 1;
  private listeners = new Set<() => void>();

  constructor(private layer: HTMLElement) {
    window.addEventListener('resize', () => {
      for (const w of this.wins) if (w.maximized || this.isMobile()) this.fit(w);
    });
  }

  onChange(fn: () => void): void {
    this.listeners.add(fn);
  }
  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  isMobile(): boolean {
    return this.layer.clientWidth <= MOBILE;
  }

  open(o: WinOpts): Win {
    const id = this.nextId++;
    const bounds = { w: this.layer.clientWidth, h: this.layer.clientHeight };
    const mobile = this.isMobile();
    const w = Math.min(o.w, bounds.w - 16);
    const hgt = Math.min(o.h, bounds.h - 16);
    const off = (this.wins.length % 8) * 28;
    const x = clamp(Math.round((bounds.w - w) / 2) - 60 + off, 8, Math.max(8, bounds.w - w - 8));
    const y = clamp(Math.round((bounds.h - hgt) / 2) - 40 + off, 8, Math.max(8, bounds.h - hgt - 8));

    const titleEl = h('span', { class: 'win-title' }, o.title);
    const bMin = h('button', { class: 'wb min', type: 'button', 'aria-label': t('win.minimize'), title: t('win.minimize') }, '–');
    const bMax = h('button', { class: 'wb max', type: 'button', 'aria-label': t('win.maximize'), title: t('win.maximize') }, '▢');
    const bCls = h('button', { class: 'wb cls', type: 'button', 'aria-label': t('win.close'), title: t('win.close') }, '✕');
    for (const [b, key] of [
      [bMin, 'win.minimize'],
      [bMax, 'win.maximize'],
      [bCls, 'win.close'],
    ] as const) {
      b.dataset.i18nAttr = `aria-label:${key};title:${key}`;
    }
    const bar = h(
      'header',
      { class: 'win-bar' },
      h('span', { class: 'win-ico', dataset: {} }),
      titleEl,
      h('span', { class: 'win-btns' }, bMin, bMax, bCls),
    );
    (bar.firstElementChild as HTMLElement).innerHTML = o.icon;
    const body = h('div', { class: 'win-body' }, o.content);
    const el = h(
      'section',
      { class: 'win', role: 'dialog', 'aria-label': o.title, tabindex: -1, dataset: { app: o.app, win: String(id) } },
      bar,
      body,
      h('i', { class: 'rz rz-r', dataset: { dir: 'r' } }),
      h('i', { class: 'rz rz-b', dataset: { dir: 'b' } }),
      h('i', { class: 'rz rz-br', dataset: { dir: 'br' } }),
    );
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hgt}px` });

    const win: Win = {
      id,
      app: o.app,
      el,
      opts: o,
      minimized: false,
      maximized: false,
      title: o.title,
      setTitle: (title) => {
        win.title = title;
        titleEl.textContent = title;
        el.setAttribute('aria-label', title);
        this.emit();
      },
    };
    this.layer.append(el);
    this.wins.push(win);

    el.addEventListener('pointerdown', () => this.focus(win), true);
    bMin.addEventListener('click', () => this.minimize(win));
    bMax.addEventListener('click', () => this.toggleMax(win));
    bCls.addEventListener('click', () => void this.close(win));
    bar.addEventListener('dblclick', (e) => {
      if (!(e.target as HTMLElement).closest('.win-btns')) this.toggleMax(win);
    });
    bar.addEventListener('pointerdown', (e) => this.startDrag(win, e));
    el.querySelectorAll<HTMLElement>('.rz').forEach((r) =>
      r.addEventListener('pointerdown', (e) => this.startResize(win, r.dataset.dir ?? 'br', e)),
    );

    if (mobile) this.toggleMax(win, true);
    this.focus(win);
    this.emit();
    return win;
  }

  private fit(w: Win): void {
    if (!w.maximized) return;
    Object.assign(w.el.style, { left: '0px', top: '0px', width: '100%', height: '100%' });
  }

  async close(win: Win): Promise<void> {
    if (win.opts.onClose && (await win.opts.onClose()) === false) return;
    win.opts.onDispose?.();
    win.el.remove();
    this.wins = this.wins.filter((w) => w !== win);
    if (this.focused === win) {
      this.focused = null;
      const next = [...this.wins]
        .filter((w) => !w.minimized)
        .sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex))[0];
      if (next) this.focus(next);
    }
    this.emit();
  }

  focus(win: Win): void {
    if (win.minimized) {
      win.minimized = false;
      win.el.classList.remove('minimized');
    }
    this.focused = win;
    win.el.style.zIndex = String(++this.z);
    for (const w of this.wins) w.el.classList.toggle('focused', w === win);
    this.emit();
  }

  minimize(win: Win): void {
    win.minimized = true;
    win.el.classList.add('minimized');
    win.el.classList.remove('focused');
    if (this.focused === win) {
      this.focused = null;
      const next = this.wins.filter((w) => !w.minimized).sort((a, b) => Number(b.el.style.zIndex) - Number(a.el.style.zIndex))[0];
      if (next) this.focus(next);
    }
    this.emit();
  }

  toggleMax(win: Win, force?: boolean): void {
    const to = force ?? !win.maximized;
    if (to === win.maximized) return;
    const s = win.el.style;
    if (to) {
      win.el.dataset.restore = JSON.stringify({ l: s.left, t: s.top, w: s.width, h: s.height });
      win.maximized = true;
      win.el.classList.add('maximized');
      this.fit(win);
    } else {
      win.maximized = false;
      win.el.classList.remove('maximized');
      const r = JSON.parse(win.el.dataset.restore ?? '{}') as { l?: string; t?: string; w?: string; h?: string };
      Object.assign(s, { left: r.l ?? '40px', top: r.t ?? '40px', width: r.w ?? '640px', height: r.h ?? '420px' });
    }
    this.emit();
  }

  closeFocused(): void {
    if (this.focused) void this.close(this.focused);
  }

  /** Brings the next (or previous) window forward. */
  cycle(dir: 1 | -1): void {
    if (this.wins.length < 2) return;
    const order = [...this.wins].sort((a, b) => a.id - b.id);
    const i = this.focused ? order.indexOf(this.focused) : -1;
    this.focus(order[(i + dir + order.length) % order.length] as Win);
  }

  byApp(app: string): Win[] {
    return this.wins.filter((w) => w.app === app);
  }

  private startDrag(win: Win, e: PointerEvent): void {
    if ((e.target as HTMLElement).closest('.win-btns') || win.maximized || e.button !== 0) return;
    const el = win.el;
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = el.offsetLeft;
    const oy = el.offsetTop;
    const bounds = { w: this.layer.clientWidth, h: this.layer.clientHeight };
    const move = (ev: PointerEvent) => {
      el.style.left = `${clamp(ox + ev.clientX - sx, 80 - el.offsetWidth, bounds.w - 80)}px`;
      el.style.top = `${clamp(oy + ev.clientY - sy, 0, bounds.h - 36)}px`;
    };
    this.track(move);
    e.preventDefault();
  }

  private startResize(win: Win, dir: string, e: PointerEvent): void {
    if (win.maximized || e.button !== 0) return;
    const el = win.el;
    const sx = e.clientX;
    const sy = e.clientY;
    const ow = el.offsetWidth;
    const oh = el.offsetHeight;
    const minW = win.opts.minW ?? 280;
    const minH = win.opts.minH ?? 180;
    const move = (ev: PointerEvent) => {
      if (dir.includes('r')) el.style.width = `${Math.max(minW, ow + ev.clientX - sx)}px`;
      if (dir.includes('b')) el.style.height = `${Math.max(minH, oh + ev.clientY - sy)}px`;
    };
    this.track(move);
    e.preventDefault();
    e.stopPropagation();
  }

  private track(move: (e: PointerEvent) => void): void {
    document.body.classList.add('dragging');
    const up = () => {
      document.body.classList.remove('dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
}
