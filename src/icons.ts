// App icons: a coloured tile with a simple white glyph (static, trusted markup).
export type AppId = 'files' | 'terminal' | 'editor' | 'calculator' | 'notes' | 'viewer' | 'settings' | 'about';

const tile = (c1: string, c2: string, glyph: string, id: string) =>
  `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="ic-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="40" height="40" rx="10" fill="url(#ic-${id})"/><g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`;

export const ICONS: Record<AppId, string> = {
  files: tile(
    '#f59e0b',
    '#d97706',
    '<path d="M9 14a2 2 0 0 1 2-2h5l3 3h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z"/>',
    'files',
  ),
  terminal: tile('#374151', '#111827', '<path d="M11 14l6 6-6 6M20 27h9"/>', 'terminal'),
  editor: tile('#3b82f6', '#1d4ed8', '<path d="M24 11l5 5-12 12-6 1 1-6z"/><path d="M22 13l5 5"/>', 'editor'),
  calculator: tile(
    '#14b8a6',
    '#0f766e',
    '<rect x="11" y="9" width="18" height="22" rx="3"/><path d="M15 15h10M15 21h2M20 21h2M15 26h2M20 26h2M25 21v5"/>',
    'calculator',
  ),
  notes: tile('#facc15', '#ca8a04', '<path d="M12 10h16v20H12z"/><path d="M16 16h8M16 21h8M16 26h5"/>', 'notes'),
  viewer: tile(
    '#ec4899',
    '#9d174d',
    '<rect x="9" y="11" width="22" height="18" rx="3"/><circle cx="16" cy="18" r="2"/><path d="M10 27l7-6 5 4 4-3 5 4"/>',
    'viewer',
  ),
  settings: tile(
    '#8b5cf6',
    '#5b21b6',
    '<circle cx="20" cy="20" r="4"/><path d="M20 9v4M20 27v4M9 20h4M27 20h4M12.5 12.5l2.8 2.8M24.7 24.7l2.8 2.8M12.5 27.5l2.8-2.8M24.7 15.3l2.8-2.8"/>',
    'settings',
  ),
  about: tile('#64748b', '#334155', '<circle cx="20" cy="20" r="9"/><path d="M20 19v6M20 15h.01"/>', 'about'),
};

export const FILE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3v5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
export const FOLDER_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="currentColor" opacity=".85"/></svg>';
export const IMAGE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><path d="M5 17l5-4 3 2.5 3-2.5 3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
