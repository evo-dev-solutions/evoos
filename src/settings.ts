export type ThemeChoice = 'light' | 'dark' | 'system';
export const ACCENTS = ['blue', 'teal', 'pink', 'amber', 'violet', 'green'] as const;
export type Accent = (typeof ACCENTS)[number];
export const WALLPAPERS = 6;

export interface Settings {
  theme: ThemeChoice;
  wallpaper: number;
  accent: Accent;
  clock24: boolean;
}

export const DEFAULTS: Settings = { theme: 'system', wallpaper: 1, accent: 'blue', clock24: true };
const KEY = 'evoos:settings';

export function loadSettings(): Settings {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return sanitize(JSON.parse(raw));
  } catch {
    return { ...DEFAULTS };
  }
}

export function sanitize(o: unknown): Settings {
  const r = (typeof o === 'object' && o !== null ? o : {}) as Record<string, unknown>;
  const theme = r.theme === 'light' || r.theme === 'dark' || r.theme === 'system' ? r.theme : DEFAULTS.theme;
  const wp =
    typeof r.wallpaper === 'number' && r.wallpaper >= 1 && r.wallpaper <= WALLPAPERS
      ? Math.floor(r.wallpaper)
      : DEFAULTS.wallpaper;
  const accent = ACCENTS.includes(r.accent as Accent) ? (r.accent as Accent) : DEFAULTS.accent;
  return { theme, wallpaper: wp, accent, clock24: r.clock24 === false ? false : true };
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* settings not persisted */
  }
}
