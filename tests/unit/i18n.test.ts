import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DICTS, detectLang, setLang, t } from '../../src/i18n';

test('both languages define exactly the same keys', () => {
  assert.deepEqual(Object.keys(DICTS.fr).sort(), Object.keys(DICTS.en).sort());
});

test('no empty strings and placeholders match between languages', () => {
  for (const k of Object.keys(DICTS.en) as (keyof typeof DICTS.en)[]) {
    assert.ok(DICTS.en[k].length > 0 && DICTS.fr[k].length > 0, k);
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    assert.equal(ph(DICTS.en[k]), ph(DICTS.fr[k]), k);
  }
});

test('language detection defaults to English and honours ?lang=', () => {
  assert.equal(detectLang(''), 'en');
  assert.equal(detectLang('?lang=fr'), 'fr');
  assert.equal(detectLang('?lang=de'), 'en');
});

test('t interpolates variables and follows setLang', () => {
  setLang('en', false);
  assert.equal(t('files.items', { n: 3 }), '3 items');
  setLang('fr', false);
  assert.equal(t('files.items', { n: 3 }), '3 éléments');
  setLang('en', false);
});
