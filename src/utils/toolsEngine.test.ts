import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBMI,
  computeCompoundInterest,
  computeLinearRegression,
  computeOhmsLaw,
  computePythagorean,
  computeStatistics,
  convertBase,
  convertUnit,
  gregorianToJalali,
  isPrime,
  primeFactorization,
} from './toolsEngine';

test('unit conversions and base conversions', () => {
  assert.equal(convertUnit('length', 1, 'km', 'm'), 1000);
  assert.equal(convertUnit('temperature', 100, 'C', 'F'), 212);
  const bases = convertBase('255', 10);
  assert.equal(bases.hex, 'FF');
  assert.equal(bases.bin, '11111111');
});

test('finance, statistics, and regression', () => {
  const ci = computeCompoundInterest(1000, 10, 1, 1);
  assert.equal(ci.finalAmount, 1100);

  const stats = computeStatistics([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.equal(stats.mean, 5);
  assert.equal(stats.popStdDev, 2);

  const reg = computeLinearRegression([
    { x: 1, y: 3 },
    { x: 2, y: 5 },
    { x: 3, y: 7 },
  ]);
  assert.equal(reg.slope, 2);
  assert.equal(reg.intercept, 1);
  assert.equal(reg.rSquared, 1);
});

test('primes, geometry, physics, BMI, and Jalali date', () => {
  assert.equal(isPrime(97), true);
  assert.deepEqual(primeFactorization(360), [2, 2, 2, 3, 3, 5]);
  assert.equal(computePythagorean(3, 4).hypotenuse, 5);
  assert.equal(computeOhmsLaw(12, 3).resistanceOhm, 4);
  assert.equal(computeBMI(70, 175).bmi, 22.86);
  assert.deepEqual(gregorianToJalali(2025, 3, 21), [1404, 1, 1]);
});
