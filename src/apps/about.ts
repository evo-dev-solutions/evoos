import { h, ti } from '../dom';
import { ICONS } from '../icons';
import { registerApp, type Sys } from '../os';
import { launch } from './common';

export function aboutApp(sys: Sys) {
  const logo = h('div', { class: 'alogo' });
  logo.innerHTML = ICONS.files.replace('f59e0b', '3b82f6').replace('d97706', '8b5cf6');
  const root = h(
    'div',
    { class: 'app about' },
    logo,
    ti('h2', 'about.title'),
    ti('p', 'about.tag', { class: 'lead' }),
    ti('p', 'about.honest'),
    ti('p', 'about.privacy'),
    ti('h3', 'about.shortcuts'),
    h('ul', {}, ...(['about.sc1', 'about.sc2', 'about.sc3', 'about.sc4'] as const).map((k) => ti('li', k))),
    h(
      'p',
      { class: 'hint' },
      ti('span', 'about.by'),
      ' · ',
      h('a', { href: 'https://github.com/evo-dev-solutions/evoos', target: '_blank', rel: 'noopener' }, 'GitHub ↗'),
    ),
  );
  return launch(sys, 'about', [440, 480], root, { minW: 300 });
}

registerApp('about', aboutApp);
