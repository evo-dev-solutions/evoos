import { ICONS } from '../icons';
import { onLang, t, applyStatic, type I18nKey } from '../i18n';
import type { AppId, Sys } from '../os';
import type { Win, WinOpts } from '../wm';

export function launch(
  sys: Sys,
  app: AppId,
  size: [number, number],
  content: HTMLElement,
  extra: Partial<WinOpts> = {},
  titleFn: () => string = () => t(`app.${app}` as I18nKey),
): Win {
  const ref: { win?: Win } = {};
  const off = onLang(() => {
    applyStatic(content);
    ref.win?.setTitle(titleFn());
  });
  const win = sys.wm.open({
    app,
    title: titleFn(),
    icon: ICONS[app],
    w: size[0],
    h: size[1],
    content,
    ...extra,
    onDispose: () => {
      off();
      extra.onDispose?.();
    },
  });
  ref.win = win;
  return win;
}
