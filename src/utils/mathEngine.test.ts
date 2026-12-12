import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateExpression, evaluateLiveExpression } from './mathEngine';
import { formatDisplayNumber, getLanguageDir, getTranslation } from '../i18n/translations';

test('standard arithmetic and BigNumber precision avoid 0.1+0.2 drift', () => {
  const res1 = evaluateExpression('(125 × 8) + 75');
  assert.equal(res1.ok, true);
  assert.equal(res1.value, '1075');

  const res2 = evaluateExpression('0.1 + 0.2');
  assert.equal(res2.ok, true);
  assert.equal(res2.value, '0.3');
});

test('scientific trig in Deg and Rad modes with exact fractions', () => {
  const radSin = evaluateExpression('sin(pi / 6)', { angleUnit: 'rad' });
  assert.equal(radSin.ok, true);
  assert.equal(radSin.value, '0.5');
  assert.equal(radSin.exact, '1/2');

  const degCos = evaluateExpression('cos(60)', { angleUnit: 'deg' });
  assert.equal(degCos.ok, true);
  assert.equal(degCos.value, '0.5');

  const graSin = evaluateExpression('sin(100)', { angleUnit: 'gra' });
  assert.equal(graSin.ok, true);
  assert.equal(graSin.value, '1');
});

test('complex numbers, factorial, combinations, and division by zero guard', () => {
  const cRes = evaluateExpression('(3 + 2i) * (1 - 4i)');
  assert.equal(cRes.ok, true);
  assert.equal(cRes.value, '11 - 10i');

  const factRes = evaluateExpression('5! + nCr(5, 2)');
  assert.equal(factRes.ok, true);
  assert.equal(factRes.value, '130');

  const divZero = evaluateExpression('10 / 0');
  assert.equal(divZero.ok, false);
  assert.equal(divZero.errorCode, 'DIV_ZERO');
});

test('live real-time automatic calculation handles complete and incomplete expressions', () => {
  const sum = evaluateLiveExpression('۲ + ۲');
  assert.equal(sum.ok, true);
  assert.equal(sum.value, '4');
  assert.equal(sum.isPartial, false);

  const mul = evaluateLiveExpression('12 × 8');
  assert.equal(mul.ok, true);
  assert.equal(mul.value, '96');

  const root = evaluateLiveExpression('√144');
  assert.equal(root.ok, true);
  assert.equal(root.value, '12');

  const trailingOp = evaluateLiveExpression('2 + ');
  assert.equal(trailingOp.ok, true);
  assert.equal(trailingOp.value, '2');
  assert.equal(trailingOp.isPartial, true);

  const unclosedTrig = evaluateLiveExpression('sin(30', { angleUnit: 'deg' });
  assert.equal(unclosedTrig.ok, true);
  assert.equal(unclosedTrig.value, '0.5');
  assert.equal(unclosedTrig.isPartial, true);
});

test('multilingual i18n and numeral formatting', () => {
  assert.equal(getLanguageDir('fa'), 'rtl');
  assert.equal(getLanguageDir('ar'), 'rtl');
  assert.equal(getLanguageDir('en'), 'ltr');
  assert.equal(getTranslation('fa').appName, 'ماشین حساب پیشرفته');
  assert.equal(formatDisplayNumber('1075', 'latin'), '1,075');
  assert.equal(formatDisplayNumber('1075', 'persian'), '۱,۰۷۵');
});
