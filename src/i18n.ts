// English first, French on demand.
export type Lang = 'en' | 'fr';

const en = {
  'meta.title': 'EvoOS — a desktop in your browser',
  'meta.description':
    'A complete desktop environment in one tab: windows, a virtual file system that survives reloads, a shell, an editor with sandboxed JavaScript, and more. Nothing leaves your browser.',
  skip: 'Skip to the desktop',
  'lang.label': 'Passer en français',
  'lang.title': 'Français',
  'nav.source': 'Source ↗',
  'desktop.label': 'Desktop',
  'taskbar.label': 'Taskbar',
  start: 'Start',
  'start.title': 'Applications',
  'start.reset': 'Reset disk…',
  'start.reboot': 'Restart',
  'tray.lang': 'Language',
  'tray.clock': 'Clock',
  'win.minimize': 'Minimize',
  'win.maximize': 'Maximize / restore',
  'win.close': 'Close',
  'app.files': 'Files',
  'app.terminal': 'Terminal',
  'app.editor': 'Editor',
  'app.calculator': 'Calculator',
  'app.notes': 'Notes',
  'app.viewer': 'Viewer',
  'app.settings': 'Settings',
  'app.about': 'About EvoOS',
  'dlg.ok': 'OK',
  'dlg.cancel': 'Cancel',
  'dlg.yes': 'Yes',
  'dlg.no': 'No',
  'files.path': 'Current folder path',
  'files.up': 'Up',
  'files.newFolder': 'New folder',
  'files.newFile': 'New file',
  'files.rename': 'Rename',
  'files.delete': 'Delete',
  'files.upload': 'Upload',
  'files.download': 'Download',
  'files.open': 'Open',
  'files.empty': 'This folder is empty.',
  'files.name': 'Name',
  'files.size': 'Size',
  'files.modified': 'Modified',
  'files.items': '{n} items',
  'files.selected': '{name} selected',
  'files.promptFolder': 'Name of the new folder',
  'files.promptFile': 'Name of the new file',
  'files.promptRename': 'New name for {name}',
  'files.confirmDelete': 'Delete {name}? This cannot be undone.',
  'files.places': 'Places',
  'files.home': 'Home',
  'files.root': 'Root',
  'files.error': 'Could not complete the action: {msg}',
  'files.uploadTooBig': '{name} is too large for the virtual disk.',
  'term.welcome': 'EvoOS shell. Type help for commands, Tab completes, ↑ ↓ browse history.',
  'term.input': 'Command',
  'editor.open': 'Open',
  'editor.save': 'Save',
  'editor.saveAs': 'Save as…',
  'editor.run': 'Run',
  'editor.new': 'New',
  'editor.path': 'File path',
  'editor.untitled': 'untitled',
  'editor.saved': 'Saved {name}',
  'editor.unsaved': 'Save changes to {name} before closing?',
  'editor.output': 'Output',
  'editor.running': 'Running in the sandbox…',
  'editor.timeout': 'Stopped: the script ran longer than 3 seconds.',
  'editor.noRun': 'Only .js files can be run.',
  'editor.opened': 'Opened {name}',
  'editor.promptOpen': 'Path of the file to open',
  'editor.promptSave': 'Save as (path)',
  'editor.text': 'Editor text',
  'editor.runHint': 'JavaScript runs in an isolated worker with no network or storage access.',
  'calc.display': 'Expression',
  'calc.history': 'History',
  'calc.clear': 'Clear',
  'calc.invalid': 'Invalid expression',
  'notes.new': 'New note',
  'notes.delete': 'Delete note',
  'notes.empty': 'No notes yet. Create one.',
  'notes.text': 'Note text',
  'notes.untitled': 'Untitled note',
  'notes.confirmDelete': 'Delete this note?',
  'viewer.empty': 'Open an image or a text file from Files.',
  'viewer.unsupported': 'This file type cannot be previewed.',
  'viewer.open': 'Open file…',
  'viewer.promptOpen': 'Path of the file to view',
  'viewer.alt': 'Preview of {name}',
  'set.appearance': 'Appearance',
  'set.theme': 'Theme',
  'set.theme.light': 'Light',
  'set.theme.dark': 'Dark',
  'set.theme.system': 'System',
  'set.accent': 'Accent colour',
  'set.wallpaper': 'Wallpaper',
  'set.clock': '24-hour clock',
  'set.language': 'Language',
  'set.storage': 'Storage',
  'set.used': '{used} used of {total}',
  'set.persist.indexeddb': 'Your files are saved in this browser (IndexedDB) and survive reloads.',
  'set.persist.memory': 'Storage is unavailable here: your files only live until you close the tab.',
  'set.export': 'Export disk (JSON)',
  'set.import': 'Import disk…',
  'set.reset': 'Reset disk…',
  'set.resetConfirm': 'Erase every file and restore the sample disk?',
  'set.importBad': 'That file is not a valid EvoOS disk.',
  'set.imported': 'Disk imported.',
  'accent.blue': 'Blue',
  'accent.teal': 'Teal',
  'accent.pink': 'Pink',
  'accent.amber': 'Amber',
  'accent.violet': 'Violet',
  'accent.green': 'Green',
  'about.title': 'EvoOS',
  'about.tag': 'A desktop environment that lives in one browser tab.',
  'about.honest':
    'EvoOS is a simulation built with plain TypeScript: windows, a virtual file system and a shell. It is not a real operating system and runs nothing outside your browser.',
  'about.privacy':
    'Everything stays on your device. No account, no server, no tracking. JavaScript you run is isolated in a worker without network access.',
  'about.shortcuts': 'Shortcuts',
  'about.sc1': 'Alt + ← / → : switch window',
  'about.sc2': 'Alt + W : close window',
  'about.sc3': 'Alt + T : new terminal',
  'about.sc4': 'Ctrl + S : save in the editor',
  'about.by': 'Open source by Evo Dev Solutions',
  'toast.saved': 'Disk saved',
  'toast.reset': 'Disk reset',
  'toast.copyFail': 'Could not complete the action',
  'onboard.title': 'Welcome to EvoOS',
  'onboard.text':
    'Open apps from the Start menu or the desktop icons. Drag windows, create files, run JavaScript in the editor or the terminal — your files are kept in this browser.',
  'onboard.ok': 'Start exploring',
  'model.note': 'EvoOS is a simulation, not a real operating system.',
  'boot.text': 'Starting EvoOS…',
};

type Key = keyof typeof en;

const fr: Record<Key, string> = {
  'meta.title': 'EvoOS — un bureau dans votre navigateur',
  'meta.description':
    'Un environnement de bureau complet dans un onglet : fenêtres, système de fichiers virtuel conservé entre les rechargements, shell, éditeur avec JavaScript isolé, et plus. Rien ne quitte votre navigateur.',
  skip: 'Aller au bureau',
  'lang.label': 'Switch to English',
  'lang.title': 'English',
  'nav.source': 'Source ↗',
  'desktop.label': 'Bureau',
  'taskbar.label': 'Barre des tâches',
  start: 'Démarrer',
  'start.title': 'Applications',
  'start.reset': 'Réinitialiser le disque…',
  'start.reboot': 'Redémarrer',
  'tray.lang': 'Langue',
  'tray.clock': 'Horloge',
  'win.minimize': 'Réduire',
  'win.maximize': 'Agrandir / restaurer',
  'win.close': 'Fermer',
  'app.files': 'Fichiers',
  'app.terminal': 'Terminal',
  'app.editor': 'Éditeur',
  'app.calculator': 'Calculatrice',
  'app.notes': 'Notes',
  'app.viewer': 'Visionneuse',
  'app.settings': 'Réglages',
  'app.about': 'À propos d’EvoOS',
  'dlg.ok': 'OK',
  'dlg.cancel': 'Annuler',
  'dlg.yes': 'Oui',
  'dlg.no': 'Non',
  'files.path': 'Chemin du dossier courant',
  'files.up': 'Dossier parent',
  'files.newFolder': 'Nouveau dossier',
  'files.newFile': 'Nouveau fichier',
  'files.rename': 'Renommer',
  'files.delete': 'Supprimer',
  'files.upload': 'Importer',
  'files.download': 'Télécharger',
  'files.open': 'Ouvrir',
  'files.empty': 'Ce dossier est vide.',
  'files.name': 'Nom',
  'files.size': 'Taille',
  'files.modified': 'Modifié',
  'files.items': '{n} éléments',
  'files.selected': '{name} sélectionné',
  'files.promptFolder': 'Nom du nouveau dossier',
  'files.promptFile': 'Nom du nouveau fichier',
  'files.promptRename': 'Nouveau nom pour {name}',
  'files.confirmDelete': 'Supprimer {name} ? Action irréversible.',
  'files.places': 'Raccourcis',
  'files.home': 'Dossier personnel',
  'files.root': 'Racine',
  'files.error': 'Action impossible : {msg}',
  'files.uploadTooBig': '{name} est trop volumineux pour le disque virtuel.',
  'term.welcome': 'Shell EvoOS. Tapez help pour les commandes, Tab complète, ↑ ↓ parcourent l’historique.',
  'term.input': 'Commande',
  'editor.open': 'Ouvrir',
  'editor.save': 'Enregistrer',
  'editor.saveAs': 'Enregistrer sous…',
  'editor.run': 'Exécuter',
  'editor.new': 'Nouveau',
  'editor.path': 'Chemin du fichier',
  'editor.untitled': 'sans titre',
  'editor.saved': '{name} enregistré',
  'editor.unsaved': 'Enregistrer les modifications de {name} avant de fermer ?',
  'editor.output': 'Sortie',
  'editor.running': 'Exécution dans le bac à sable…',
  'editor.timeout': 'Arrêté : le script a dépassé 3 secondes.',
  'editor.noRun': 'Seuls les fichiers .js peuvent être exécutés.',
  'editor.opened': '{name} ouvert',
  'editor.promptOpen': 'Chemin du fichier à ouvrir',
  'editor.promptSave': 'Enregistrer sous (chemin)',
  'editor.text': 'Texte de l’éditeur',
  'editor.runHint': 'Le JavaScript s’exécute dans un worker isolé, sans accès réseau ni stockage.',
  'calc.display': 'Expression',
  'calc.history': 'Historique',
  'calc.clear': 'Effacer',
  'calc.invalid': 'Expression invalide',
  'notes.new': 'Nouvelle note',
  'notes.delete': 'Supprimer la note',
  'notes.empty': 'Aucune note pour l’instant. Créez-en une.',
  'notes.text': 'Texte de la note',
  'notes.untitled': 'Note sans titre',
  'notes.confirmDelete': 'Supprimer cette note ?',
  'viewer.empty': 'Ouvrez une image ou un fichier texte depuis Fichiers.',
  'viewer.unsupported': 'Ce type de fichier ne peut pas être affiché.',
  'viewer.open': 'Ouvrir un fichier…',
  'viewer.promptOpen': 'Chemin du fichier à afficher',
  'viewer.alt': 'Aperçu de {name}',
  'set.appearance': 'Apparence',
  'set.theme': 'Thème',
  'set.theme.light': 'Clair',
  'set.theme.dark': 'Sombre',
  'set.theme.system': 'Système',
  'set.accent': 'Couleur d’accent',
  'set.wallpaper': 'Fond d’écran',
  'set.clock': 'Horloge 24 heures',
  'set.language': 'Langue',
  'set.storage': 'Stockage',
  'set.used': '{used} utilisés sur {total}',
  'set.persist.indexeddb': 'Vos fichiers sont enregistrés dans ce navigateur (IndexedDB) et survivent aux rechargements.',
  'set.persist.memory': 'Le stockage est indisponible ici : vos fichiers ne durent que jusqu’à la fermeture de l’onglet.',
  'set.export': 'Exporter le disque (JSON)',
  'set.import': 'Importer un disque…',
  'set.reset': 'Réinitialiser le disque…',
  'set.resetConfirm': 'Effacer tous les fichiers et restaurer le disque d’exemple ?',
  'set.importBad': 'Ce fichier n’est pas un disque EvoOS valide.',
  'set.imported': 'Disque importé.',
  'accent.blue': 'Bleu',
  'accent.teal': 'Turquoise',
  'accent.pink': 'Rose',
  'accent.amber': 'Ambre',
  'accent.violet': 'Violet',
  'accent.green': 'Vert',
  'about.title': 'EvoOS',
  'about.tag': 'Un environnement de bureau qui vit dans un onglet de navigateur.',
  'about.honest':
    'EvoOS est une simulation écrite en TypeScript pur : fenêtres, système de fichiers virtuel et shell. Ce n’est pas un vrai système d’exploitation et rien ne s’exécute hors de votre navigateur.',
  'about.privacy':
    'Tout reste sur votre appareil. Pas de compte, pas de serveur, pas de suivi. Le JavaScript que vous exécutez est isolé dans un worker sans accès réseau.',
  'about.shortcuts': 'Raccourcis',
  'about.sc1': 'Alt + ← / → : changer de fenêtre',
  'about.sc2': 'Alt + W : fermer la fenêtre',
  'about.sc3': 'Alt + T : nouveau terminal',
  'about.sc4': 'Ctrl + S : enregistrer dans l’éditeur',
  'about.by': 'Open source par Evo Dev Solutions',
  'toast.saved': 'Disque enregistré',
  'toast.reset': 'Disque réinitialisé',
  'toast.copyFail': 'Action impossible',
  'onboard.title': 'Bienvenue dans EvoOS',
  'onboard.text':
    'Ouvrez des applications depuis le menu Démarrer ou les icônes du bureau. Déplacez les fenêtres, créez des fichiers, exécutez du JavaScript dans l’éditeur ou le terminal — vos fichiers restent dans ce navigateur.',
  'onboard.ok': 'Explorer',
  'model.note': 'EvoOS est une simulation, pas un vrai système d’exploitation.',
  'boot.text': 'Démarrage d’EvoOS…',
};

export const DICTS: Readonly<Record<Lang, Record<Key, string>>> = { en, fr };
export type I18nKey = Key;

let current: Lang = 'en';
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return current;
}

export function locale(): string {
  return current === 'fr' ? 'fr-FR' : 'en-US';
}

export function onLang(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function detectLang(search = typeof location === 'undefined' ? '' : location.search): Lang {
  const q = new URLSearchParams(search).get('lang');
  if (q === 'en' || q === 'fr') return q;
  try {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem('evo:lang');
    if (saved === 'en' || saved === 'fr') return saved;
  } catch {
    /* storage disabled */
  }
  return 'en';
}

export function setLang(lang: Lang, persist = true): void {
  current = lang;
  if (persist) {
    try {
      localStorage.setItem('evo:lang', lang);
    } catch {
      /* preference not persisted */
    }
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  for (const fn of listeners) fn();
}

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  const s = DICTS[current][key] ?? DICTS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/**
 * Translates markup: data-i18n="key" sets textContent, data-i18n-attr="placeholder:key;aria-label:key" sets attributes.
 */
export function applyStatic(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as Key);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-attr]').forEach((el) => {
    for (const pair of (el.dataset.i18nAttr ?? '').split(';')) {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim() as Key));
    }
  });
}

export function fmtNum(n: number, digits = 0): string {
  return n.toLocaleString(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits });
}
