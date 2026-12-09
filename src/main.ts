import './apps/files';
import './apps/terminal';
import './apps/editor';
import './apps/calculator';
import './apps/notes';
import './apps/viewer';
import './apps/settings';
import './apps/about';
import { clearActiveTerminal } from './apps/terminal';
import { h } from './dom';
import { confirmBox, info } from './dialog';
import { applyStatic, detectLang, getLang, locale, onLang, setLang, t, type I18nKey } from './i18n';
import { ICONS } from './icons';
import { boot, type AppId, type Sys } from './os';

const APPS: AppId[] = ['files', 'terminal', 'editor', 'notes', 'calculator', 'viewer', 'settings', 'about'];
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

async function main(): Promise<void> {
  setLang(detectLang(), false);
  applyStatic();
  document.title = t('meta.title');

  const sys = await boot($('windows'), { clearTerminal: clearActiveTerminal });
  const appName = (a: AppId) => t(`app.${a}` as I18nKey);

  // Desktop icons
  const icons = $('icons');
  for (const a of APPS) {
    const b = h(
      'button',
      { class: 'dicon', type: 'button', dataset: { app: a } },
      h('span', { class: 'dimg' }),
      h('span', { class: 'dlabel', dataset: { i18n: `app.${a}` } }, appName(a)),
    );
    (b.firstElementChild as HTMLElement).innerHTML = ICONS[a];
    b.addEventListener('click', () => sys.open(a));
    icons.append(b);
  }

  // Start menu
  const menu = $('startmenu');
  const startBtn = $<HTMLButtonElement>('start');
  const closeMenu = () => {
    menu.hidden = true;
    startBtn.setAttribute('aria-expanded', 'false');
  };
  const buildMenu = () => {
    menu.textContent = '';
    for (const a of APPS) {
      const b = h('button', { class: 'mitem', type: 'button', role: 'menuitem' }, h('span', { class: 'mimg' }), appName(a));
      (b.firstElementChild as HTMLElement).innerHTML = ICONS[a];
      b.addEventListener('click', () => {
        closeMenu();
        sys.open(a);
      });
      menu.append(b);
    }
    menu.append(h('hr'));
    const reset = h('button', { class: 'mitem plain', type: 'button', role: 'menuitem' }, t('start.reset'));
    reset.addEventListener('click', async () => {
      closeMenu();
      if (await confirmBox(t('set.resetConfirm'))) await sys.resetDisk();
    });
    const reboot = h('button', { class: 'mitem plain', type: 'button', role: 'menuitem' }, t('start.reboot'));
    reboot.addEventListener('click', () => (void sys.flush().then(() => location.reload()), closeMenu()));
    menu.append(reset, reboot);
  };
  startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = menu.hidden;
    menu.hidden = !open;
    startBtn.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector<HTMLElement>('button')?.focus();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && !(e.target as HTMLElement).closest('#startmenu, #start')) closeMenu();
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenu();
      startBtn.focus();
    }
    const items = [...menu.querySelectorAll<HTMLElement>('button')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    }
  });

  // Task buttons
  const tasks = $('tasks');
  const renderTasks = () => {
    tasks.textContent = '';
    for (const w of sys.wm.wins) {
      const focused = sys.wm.focused === w && !w.minimized;
      const b = h(
        'button',
        { class: 'task' + (w.minimized ? ' min' : ''), type: 'button', 'aria-pressed': String(focused), title: w.title },
        h('span', { class: 'timg' }),
        h('span', { class: 'tlabel' }, w.title),
      );
      (b.firstElementChild as HTMLElement).innerHTML = w.opts.icon;
      b.addEventListener('click', () => (focused ? sys.wm.minimize(w) : sys.wm.focus(w)));
      tasks.append(b);
    }
  };
  sys.wm.onChange(renderTasks);

  // Tray: language + clock
  const langBtn = $<HTMLButtonElement>('lang');
  const syncLang = () => {
    langBtn.textContent = getLang() === 'en' ? 'FR' : 'EN';
    langBtn.lang = getLang() === 'en' ? 'fr' : 'en';
    document.title = t('meta.title');
    applyStatic();
    buildMenu();
    renderTasks();
    tick();
  };
  langBtn.addEventListener('click', () => setLang(getLang() === 'en' ? 'fr' : 'en'));
  const clock = $('clock');
  function tick() {
    const d = new Date();
    clock.textContent = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: !sys.settings.clock24 });
    clock.setAttribute('datetime', d.toISOString());
  }
  setInterval(tick, 10_000);
  onLang(syncLang);
  syncLang();

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      sys.wm.cycle(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key.toLowerCase() === 'w') {
      e.preventDefault();
      sys.wm.closeFocused();
    } else if (e.key.toLowerCase() === 't') {
      e.preventDefault();
      sys.open('terminal');
    }
  });

  // First run
  $('boot').remove();
  let seen = false;
  try {
    seen = localStorage.getItem('evoos:onboarded') === '1';
  } catch {
    /* storage disabled */
  }
  if (!seen) {
    await info(t('onboard.title'), t('onboard.text'), t('onboard.ok'));
    try {
      localStorage.setItem('evoos:onboarded', '1');
    } catch {
      /* ignore */
    }
    sys.open('files');
  } else if (new URLSearchParams(location.search).get('app')) {
    const a = new URLSearchParams(location.search).get('app') as AppId;
    if (APPS.includes(a)) sys.open(a);
  }
  (window as unknown as { __sys: Sys }).__sys = sys;
}

void main();
