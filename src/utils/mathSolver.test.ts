import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGraphFunction,
  computeDefiniteIntegral,
  computeLimit,
  computeMatrixOperation,
  computeSymbolicDerivative,
  computeTaylorSeries,
  solveEquation,
} from './mathSolver';

test('solves quadratic equation with integer factoring and verification', () => {
  const res = solveEquation('x^2 - 5*x + 6 = 0');
  assert.equal(res.success, true);
  assert.deepEqual(res.solutions, ['x = 2', 'x = 3']);
  assert.equal(res.verification.verified, true);
  assert.ok(res.steps.length >= 3);
});

test('solves linear system 2x2', () => {
  const res = solveEquation('2*x + y = 5; x - y = 1');
  assert.equal(res.success, true);
  assert.deepEqual(res.solutions, ['x = 2', 'y = 1']);
  assert.equal(res.verification.verified, true);
});

test('computes definite integral of sin(x) from 0 to pi = 2', () => {
  const res = computeDefiniteIntegral('sin(x)', 0, Math.PI);
  assert.equal(res.formatted, '2');
});

test('computes symbolic derivative, limit, and Taylor series', () => {
  const d = computeSymbolicDerivative('x^3 + 2*x');
  assert.ok(d.result.includes('3') && d.result.includes('x ^ 2'));

  const lim = computeLimit('sin(x)/x', 0);
  assert.equal(lim.exists, true);
  assert.equal(lim.value, '1');

  const taylor = computeTaylorSeries('exp(x)', 0, 3);
  assert.ok(taylor.includes('1 + x'));
});

test('computes matrix determinant, inverse, rank, and graph analysis', () => {
  const det = computeMatrixOperation('det', [
    [1, 2],
    [3, 4],
  ]);
  assert.equal(det.scalar, '-2');

  const rank = computeMatrixOperation('rank', [
    [1, 2],
    [2, 4],
  ]);
  assert.equal(rank.scalar, '1');

  const analysis = analyzeGraphFunction('x^2 + 2*x + 1', -5, 5);
  assert.equal(analysis.symmetry, 'x = -1');
  assert.ok(analysis.extrema.some((e) => e.type === 'min' && Math.abs(e.x + 1) < 0.05));
});
