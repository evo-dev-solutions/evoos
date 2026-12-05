// The "kernel" of EvoOS: owns the disk, settings, shell context and window manager, and opens apps.
import { isImage, VFS } from './fs';
import { seedFs } from './seed';
import { createStore, type Store } from './store';
import { loadSettings, saveSettings, type Settings } from './settings';
import { newCtx, type Ctx } from './shell';
import { runInSandbox } from './sandbox';
import { WindowManager, type Win } from './wm';
import { toast } from './dialog';
import { t, onLang } from './i18n';
import { APP_NAMES } from './shell';

export type AppId = 'files' | 'terminal' | 'editor' | 'calculator' | 'notes' | 'viewer' | 'settings' | 'about';

export interface Sys {
  fs: VFS;
  store: Store;
  settings: Settings;
  wm: WindowManager;
  ctx: Ctx;
  open(app: AppId, arg?: string): Win | null;
  openPath(path: string): string | null;
  patchSettings(p: Partial<Settings>): void;
  applySettings(): void;
  resetDisk(): Promise<void>;
  replaceDisk(fs: VFS): Promise<void>;
  flush(): Promise<void>;
  clear(): void;
}

export type AppFactory = (sys: Sys, arg?: string) => Win;
const apps = new Map<AppId, AppFactory>();
export function registerApp(id: AppId, f: AppFactory): void {
  apps.set(id, f);
}

export const isAppId = (s: string): s is AppId => APP_NAMES.includes(s);

export async function boot(layer: HTMLElement, hooks: { clearTerminal: () => void }): Promise<Sys> {
  const store = await createStore();
  let fs = seedFs();
  try {
    const raw = await store.load();
    if (raw) fs = VFS.fromJSON(JSON.parse(raw));
  } catch {
    fs = seedFs(); // corrupt disk: start over rather than brick the desktop
  }
  const wm = new WindowManager(layer);
  const settings = loadSettings();
  const ctx: Ctx = newCtx(fs, {
    open: (target) => sys.openPath(target),
    clear: () => hooks.clearTerminal(),
    setTheme: (v) => {
      if (v !== 'light' && v !== 'dark' && v !== 'system') return false;
      sys.patchSettings({ theme: v });
      return true;
    },
    runJs: (code) => runInSandbox(code),
    reboot: () => location.reload(),
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  let unsub: () => void = () => undefined;
  const persist = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void sys.flush(), 400);
  };
  const watch = () => {
    unsub();
    unsub = sys.fs.onChange(persist);
  };

  const sys: Sys = {
    fs,
    store,
    settings,
    wm,
    ctx,
    open(app, arg) {
      const existing = wm.byApp(app)[0];
      const single = app === 'settings' || app === 'about' || app === 'calculator';
      if (existing && (single || (app === 'viewer' && !arg))) {
        wm.focus(existing);
        return existing;
      }
      const f = apps.get(app);
      return f ? f(sys, arg) : null;
    },
    openPath(target) {
      if (isAppId(target) && !sys.fs.exists(target)) {
        sys.open(target);
        return null;
      }
      const p = target.startsWith('/') ? target : `${sys.ctx.cwd}/${target}`;
      try {
        const norm = new URL(p, 'file:///').pathname;
        if (!sys.fs.exists(norm)) return `${target}: no such file or application`;
        if (sys.fs.isDir(norm)) sys.open('files', norm);
        else if (isImage(norm)) sys.open('viewer', norm);
        else sys.open('editor', norm);
        return null;
      } catch {
        return `${target}: invalid path`;
      }
    },
    patchSettings(p) {
      sys.settings = { ...sys.settings, ...p };
      saveSettings(sys.settings);
      sys.applySettings();
    },
    applySettings() {
      const s = sys.settings;
      const dark = s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      const root = document.documentElement;
      root.dataset.theme = dark ? 'dark' : 'light';
      root.dataset.accent = s.accent;
      root.dataset.wallpaper = String(s.wallpaper);
    },
    async flush() {
      try {
        await sys.store.save(JSON.stringify(sys.fs.toJSON()));
      } catch {
        toast(t('toast.copyFail'));
      }
    },
    async replaceDisk(next) {
      sys.fs = next;
      sys.ctx.fs = next;
      sys.ctx.cwd = '/home/user';
      watch();
      await sys.flush();
      for (const w of [...wm.wins]) if (w.app === 'files' || w.app === 'notes') void wm.close(w);
    },
    async resetDisk() {
      await sys.replaceDisk(seedFs());
      toast(t('toast.reset'));
    },
    clear: hooks.clearTerminal,
  };
  watch();
  sys.applySettings();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => sys.applySettings());
  window.addEventListener('pagehide', () => void sys.flush());
  onLang(() => sys.applySettings());
  return sys;
}
