import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, formatResult } from '../../src/calc';

const ev = (s: string) => evaluate(s);

test('arithmetic and precedence', () => {
  assert.equal(ev('1+2*3'), 7);
  assert.equal(ev('(1+2)*3'), 9);
  assert.equal(ev('2^3^2'), 512); // right associative
  assert.equal(ev('-2^2'), -4);
  assert.equal(ev('10%4'), 2);
  assert.equal(ev('7/2'), 3.5);
  assert.equal(ev('2×3−1÷2'), 5.5);
});

test('functions, constants, factorial', () => {
  assert.equal(ev('sqrt(16)'), 4);
  assert.ok(Math.abs(ev('sin(pi/2)') - 1) < 1e-12);
  assert.equal(ev('log(1000)'), 3);
  assert.equal(ev('5!'), 120);
  assert.equal(ev('abs(-3)+floor(2.9)'), 5);
  assert.equal(ev('√9'), 3);
});

test('decimal comma and exponent notation', () => {
  assert.equal(ev('1,5+1'), 2.5);
  assert.equal(ev('1e3+1'), 1001);
});

test('invalid input throws instead of evaluating code', () => {
  for (const bad of ['', '1+', '(1', '1)', 'foo(1)', '2 $ 3', 'alert(1)', 'process.exit()', '1 2', '(-1)!', '1.5!'])
    assert.throws(() => ev(bad), Error, bad);
});

test('formatting removes float noise', () => {
  assert.equal(formatResult(0.1 + 0.2), '0.3');
  assert.equal(formatResult(1 / 3), '0.333333333333');
  assert.equal(formatResult(1e21), '1e+21');
  assert.equal(formatResult(Infinity), '∞');
  assert.equal(formatResult(NaN), 'Error');
});
