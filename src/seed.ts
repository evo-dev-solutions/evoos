// First-boot content of the virtual disk.
import { HOME, VFS } from './fs';

const svg = (bg1: string, bg2: string, shapes: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/>${shapes}</svg>\n`;

export function seedFs(): VFS {
  const fs = new VFS();
  for (const d of ['/bin', '/tmp', '/etc', HOME, `${HOME}/Documents`, `${HOME}/Notes`, `${HOME}/Pictures`, `${HOME}/Projects`])
    fs.mkdir(d, true);

  fs.writeFile(
    `${HOME}/README.txt`,
    [
      'Welcome to EvoOS.',
      '',
      'This is a desktop SIMULATION that runs entirely in your browser tab.',
      'It is not an operating system: there is no kernel, and nothing here touches your computer',
      'except the files you import yourself.',
      '',
      'Try: open the Terminal (Alt+T) and type `help`, edit a file, change the wallpaper in Settings.',
      'Your files live in this browser (IndexedDB). Export them any time from Settings.',
      '',
    ].join('\n'),
  );
  fs.writeFile(
    `${HOME}/Documents/welcome.md`,
    '# Hello from EvoOS\n\n- Double-click files to open them.\n- Drag windows by their title bar, resize from the edges.\n- `Ctrl+Space` opens the launcher.\n\nEverything is saved automatically.\n',
  );
  fs.writeFile(`${HOME}/Documents/todo.txt`, 'Buy milk\nWrite a plugin\nTry the terminal\n');
  fs.writeFile(
    `${HOME}/Notes/ideas.md`,
    'Ideas\n=====\n\n1. A weather widget\n2. Dark wallpaper pack\n3. Sync with the cloud (not today)\n',
  );
  fs.writeFile(
    `${HOME}/Projects/hello.js`,
    [
      '// Run this with the Run button in the editor, or `run Projects/hello.js` in the terminal.',
      '// It executes in a sandboxed Web Worker with no network and no access to the desktop.',
      'const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));',
      'for (let i = 0; i < 10; i++) console.log(`fib(${i}) = ${fib(i)}`);',
      '',
    ].join('\n'),
  );
  fs.writeFile(`${HOME}/Projects/data.json`, JSON.stringify({ name: 'EvoOS', version: 1, apps: 8 }, null, 2) + '\n');
  fs.writeFile(
    `${HOME}/Pictures/sunset.svg`,
    svg(
      '#ff7e5f',
      '#6a3093',
      '<circle cx="320" cy="250" r="90" fill="#ffd166"/><rect y="300" width="640" height="100" fill="#2b1055" opacity=".85"/>',
    ),
    { mime: 'image/svg+xml' },
  );
  fs.writeFile(
    `${HOME}/Pictures/forest.svg`,
    svg(
      '#a8e063',
      '#0f6b4f',
      '<g fill="#0b3d2e"><path d="M90 330 L140 160 L190 330Z"/><path d="M200 340 L270 120 L340 340Z"/><path d="M360 330 L430 170 L500 330Z"/></g><rect y="330" width="640" height="70" fill="#083226"/>',
    ),
    { mime: 'image/svg+xml' },
  );
  fs.writeFile(
    `${HOME}/Pictures/ocean.svg`,
    svg(
      '#74ebd5',
      '#3b5bdb',
      '<path d="M0 250 Q80 220 160 250 T320 250 T480 250 T640 250 V400 H0Z" fill="#fff" opacity=".35"/><path d="M0 300 Q80 270 160 300 T320 300 T480 300 T640 300 V400 H0Z" fill="#fff" opacity=".5"/>',
    ),
    { mime: 'image/svg+xml' },
  );
  fs.writeFile('/etc/motd', 'EvoOS 1.0 (browser simulation)\n');
  return fs;
}
