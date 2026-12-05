import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import type { Server } from 'node:http';
import { launch, openPage, startServer } from './harness';

let browser: Browser;
let server: Server;
let base: string;
before(async () => {
  ({ server, url: base } = await startServer());
  browser = await launch();
});
after(async () => {
  await browser.close();
  server.close();
});

const openApp = async (page: Page, name: string) => {
  await page.click('#start');
  await page.click(`#startmenu >> text="${name}"`);
};
const term = async (page: Page, cmd: string) => {
  await page.fill('.tinput', cmd);
  await page.press('.tinput', 'Enter');
};
const screenText = (page: Page) => page.textContent('.tscreen').then((s) => s ?? '');
const typeInEditor = async (page: Page, code: string) => {
  await page.fill('.etext', code);
};

describe('EvoOS', () => {
  test('boots in English, shows the welcome dialog once, and has no console errors', async () => {
    const { page, errors } = await openPage(browser, base, { onboarding: true });
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    await page.waitForSelector('.modal');
    assert.match((await page.textContent('.modal')) ?? '', /Welcome to EvoOS/);
    await page.click('.modal button');
    await page.waitForSelector('.win[data-app="files"]');
    assert.ok((await page.textContent('.flist')) ?? '', 'files are listed');
    assert.equal(await page.locator('.dicon').count(), 8);
    await page.reload();
    await page.waitForSelector('#desktop');
    assert.equal(await page.locator('.modal').count(), 0, 'onboarding is not shown again');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('terminal: files, pipes, redirection and persistence across reloads', async () => {
    const { page, errors } = await openPage(browser, base);
    await openApp(page, 'Terminal');
    await term(page, 'mkdir work && echo "hello evo" > work/a.txt');
    await term(page, 'cat work/a.txt | wc -w');
    await page.waitForFunction(() => [...document.querySelectorAll('.tline')].some((l) => l.textContent?.trim() === '2'));
    await term(page, 'curl https://example.com');
    assert.match(await screenText(page), /network access is not available/);
    await page.waitForTimeout(700); // disk is flushed shortly after a change
    await page.reload();
    await page.waitForSelector('#desktop');
    await openApp(page, 'Terminal');
    await term(page, 'cat work/a.txt');
    await page.waitForFunction(() => document.querySelector('.tscreen')?.textContent?.includes('hello evo'));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('terminal: tab completion and history', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Terminal');
    await page.fill('.tinput', 'neo');
    await page.press('.tinput', 'Tab');
    assert.equal(await page.inputValue('.tinput'), 'neofetch');
    await page.press('.tinput', 'Enter');
    await page.waitForFunction(() => document.querySelector('.tscreen')?.textContent?.includes('not a real OS'));
    await page.press('.tinput', 'ArrowUp');
    assert.equal(await page.inputValue('.tinput'), 'neofetch');
    await page.close();
  });

  test('editor runs JavaScript in the sandbox and shows its output', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Editor');
    await typeInEditor(page, 'console.log("sum", [1,2,3].reduce((a,b)=>a+b)); return "done"');
    await page.click('.editor button:has-text("Run")');
    await page.waitForFunction(() => /sum 6\n=> done/.test(document.querySelector('.eout')?.textContent ?? ''));
    await page.close();
  });

  test('sandbox has no network: even globalThis.fetch is blocked by the worker CSP', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Editor');
    await typeInEditor(
      page,
      'console.log(typeof fetch); const r = await globalThis.fetch(location.origin + "/"); return r.status',
    );
    await page.click('.editor button:has-text("Run")');
    await page.waitForFunction(() => /undefined/.test(document.querySelector('.eout')?.textContent ?? ''));
    const text = (await page.textContent('.eout')) ?? '';
    assert.match(text, /✖/, 'the real fetch must fail');
    assert.ok(!/=> 200/.test(text));
    await page.close();
  });

  test('sandbox: an infinite loop is killed after 3 seconds and the desktop stays alive', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Editor');
    await typeInEditor(page, 'while (true) {}');
    const t0 = Date.now();
    await page.click('.editor button:has-text("Run")');
    await page.waitForFunction(
      () => /longer than 3 seconds/.test(document.querySelector('.eout')?.textContent ?? ''),
      undefined,
      { timeout: 8000 },
    );
    assert.ok(Date.now() - t0 < 7000);
    await openApp(page, 'Calculator');
    await page.waitForSelector('.win[data-app="calculator"]');
    await page.close();
  });

  test('editor: save as, dirty marker and the unsaved-changes dialog', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Editor');
    await typeInEditor(page, 'draft');
    assert.match((await page.textContent('.win[data-app="editor"] .win-title')) ?? '', /^●/);
    await page.click('.win[data-app="editor"] .wb.cls');
    await page.waitForSelector('.modal');
    assert.match((await page.textContent('.modal')) ?? '', /Save changes/);
    await page.click('.modal button:has-text("Cancel")');
    assert.equal(await page.locator('.win[data-app="editor"]').count(), 1);
    await page.click('.etext');
    await page.keyboard.press('Control+s');
    await page.fill('.modal input', '/home/user/Documents/draft.txt');
    await page.press('.modal input', 'Enter');
    await page.waitForFunction(() =>
      /draft\.txt/.test(document.querySelector('.win[data-app="editor"] .win-title')?.textContent ?? ''),
    );
    assert.ok(!/^●/.test((await page.textContent('.win[data-app="editor"] .win-title')) ?? ''));
    await page.click('.win[data-app="editor"] .wb.cls');
    await page.waitForFunction(() => !document.querySelector('.win[data-app="editor"]'));
    await page.close();
  });

  test('files: create, rename, open and delete with in-page dialogs', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Files');
    await page.click('.files button:has-text("New file")');
    await page.fill('.modal input', 'todo.md');
    await page.press('.modal input', 'Enter');
    await page.waitForSelector('.frow[data-name="todo.md"]');
    await page.click('.files button:has-text("Rename")');
    await page.fill('.modal input', 'plan.md');
    await page.press('.modal input', 'Enter');
    await page.waitForSelector('.frow[data-name="plan.md"]');
    await page.dblclick('.frow[data-name="plan.md"]');
    await page.waitForSelector('.win[data-app="editor"]');
    await page.click('.win[data-app="editor"] .wb.cls');
    await page.waitForFunction(() => !document.querySelector('.win[data-app="editor"]'));
    await page.click('.files button:has-text("Delete")');
    await page.click('.modal button:has-text("Yes")');
    await page.waitForFunction(() => !document.querySelector('.frow[data-name="plan.md"]'));
    await page.close();
  });

  test('viewer shows the sample pictures', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Terminal');
    await term(page, 'open Pictures/sunset.svg');
    await page.waitForSelector('.vimg');
    assert.ok(await page.evaluate(() => (document.querySelector('.vimg') as HTMLImageElement).naturalWidth > 0));
    await page.close();
  });

  test('calculator evaluates expressions safely', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Calculator');
    await page.fill('.cdisplay', '2+3*4');
    await page.press('.cdisplay', 'Enter');
    assert.equal(await page.textContent('.cresult'), '14');
    await page.fill('.cdisplay', 'alert(1)');
    await page.press('.cdisplay', 'Enter');
    assert.match((await page.textContent('.cresult')) ?? '', /Invalid/);
    await page.close();
  });

  test('notes are saved to the virtual disk', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Notes');
    await page.click('.notes button:has-text("New note")');
    await page.fill('.ntext', '# Shopping\nmilk');
    await page.waitForFunction(() => /Shopping/.test(document.querySelector('.nitem.sel')?.textContent ?? ''));
    await openApp(page, 'Terminal');
    await term(page, 'cat Notes/note-*.md');
    await page.waitForFunction(() => document.querySelector('.tscreen')?.textContent?.includes('milk'));
    await page.close();
  });

  test('windows: drag, maximize, minimize via taskbar and close', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'About EvoOS');
    const win = page.locator('.win[data-app="about"]');
    const before = await win.boundingBox();
    const bar = await page.locator('.win[data-app="about"] .win-bar').boundingBox();
    assert.ok(before && bar);
    await page.mouse.move(bar.x + 60, bar.y + 12);
    await page.mouse.down();
    await page.mouse.move(bar.x + 160, bar.y + 82, { steps: 5 });
    await page.mouse.up();
    const after = await win.boundingBox();
    assert.ok(after && Math.abs(after.x - before.x - 100) < 3 && Math.abs(after.y - before.y - 70) < 3);
    await page.click('.win[data-app="about"] .wb.max');
    const max = await win.boundingBox();
    assert.ok(max && max.width >= 1400);
    await page.click('.task');
    assert.equal(await win.isVisible(), false);
    await page.click('.task');
    assert.equal(await win.isVisible(), true);
    await page.click('.win[data-app="about"] .wb.cls');
    assert.equal(await page.locator('.win').count(), 0);
    await page.close();
  });

  test('keyboard: Alt+T opens a terminal, Alt+W closes it', async () => {
    const { page } = await openPage(browser, base);
    await page.waitForSelector('.dicon');
    await page.keyboard.press('Alt+t');
    await page.waitForSelector('.win[data-app="terminal"]');
    await page.keyboard.press('Alt+w');
    await page.waitForFunction(() => !document.querySelector('.win'));
    await page.close();
  });

  test('settings: dark theme, accent and reset disk', async () => {
    const { page } = await openPage(browser, base);
    await openApp(page, 'Settings');
    await page.click('.settings button:has-text("Dark")');
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark');
    await page.click('.swatch.acc-pink');
    assert.equal(await page.getAttribute('html', 'data-accent'), 'pink');
    await openApp(page, 'Terminal');
    await term(page, 'touch scratch.txt');
    await page.click('.task >> nth=0');
    await page.click('.settings button:has-text("Reset disk")');
    await page.click('.modal button:has-text("Yes")');
    await page.waitForFunction(() => /Disk reset/.test(document.querySelector('.toast')?.textContent ?? ''));
    await openApp(page, 'Terminal');
    await page.click('.win[data-app="terminal"]:last-of-type .tinput');
    await page.close();
  });

  test('language switch to French persists and READMEs-style labels follow', async () => {
    const { page } = await openPage(browser, base);
    await page.click('#lang');
    assert.equal(await page.getAttribute('html', 'lang'), 'fr');
    assert.match((await page.textContent('#start')) ?? '', /Démarrer/);
    await openApp(page, 'Calculatrice');
    assert.match((await page.textContent('.win-title')) ?? '', /Calculatrice/);
    await page.click('#lang');
    assert.match((await page.textContent('.win-title')) ?? '', /Calculator/);
    await page.click('#lang');
    await page.reload();
    await page.waitForSelector('#desktop');
    assert.equal(await page.getAttribute('html', 'lang'), 'fr');
    await page.close();
  });

  test('mobile: no horizontal overflow and windows fill the screen', async () => {
    const { page } = await openPage(browser, base, { width: 390, height: 780 });
    await openApp(page, 'Files');
    const win = await page.locator('.win').boundingBox();
    assert.ok(win && win.width >= 388);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.close();
  });

  test('a corrupted disk in IndexedDB falls back to the sample disk', async () => {
    const { page } = await openPage(browser, base);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const r = indexedDB.open('evoos', 1);
          r.onsuccess = () => {
            const tx = r.result.transaction('disk', 'readwrite');
            tx.objectStore('disk').put('{not json', 'system');
            tx.oncomplete = () => resolve();
          };
        }),
    );
    await page.reload();
    await page.waitForSelector('#desktop');
    await openApp(page, 'Terminal');
    await term(page, 'ls');
    await page.waitForFunction(() => document.querySelector('.tscreen')?.textContent?.includes('Documents'));
    await page.close();
  });
});
