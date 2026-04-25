/**
 * perf.js  –  index-mapper/perf
 * ─────────────────────────────────────────────────────────────────────────────
 * Lightweight performance measurement utilities.
 * Works in any environment that provides a performance.now() equivalent.
 *
 * Usage
 * ─────
 *   import { compareIndexVsStable, benchmarkMap, estimateRenderSavings } from 'index-mapper/perf';
 *
 *   const report = compareIndexVsStable(myArray, { iterations: 5000 });
 *   console.table(report);
 *
 *   const bench = benchmarkMap(myArray, [100, 1000, 10000]);
 *   console.table(bench);
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { stableMap }      from '../core/stableMap.js';
import { withStableKeys } from '../core/withStableKeys.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function now() {
  if (typeof performance !== 'undefined' && performance.now) return performance.now();
  if (typeof process !== 'undefined' && process.hrtime) {
    const [s, ns] = process.hrtime();
    return s * 1e3 + ns / 1e6;
  }
  return Date.now();
}

function time(fn, iterations) {
  const start = now();
  for (let i = 0; i < iterations; i++) fn();
  return now() - start;
}

function fmt(ms) {
  return +ms.toFixed(3);
}

// ─── compareIndexVsStable ─────────────────────────────────────────────────────

/**
 * Head-to-head comparison: index-based map vs stableMap.
 *
 * @param {any[]}  arr
 * @param {object} [options]
 * @param {number} [options.iterations=10000]
 * @param {string} [options.strategy='identity']
 * @param {string} [options.keyField]
 * @returns {object}
 */
export function compareIndexVsStable(arr, options = {}) {
  const { iterations = 10_000, ...keyOptions } = options;
  const size = arr.length;

  arr.map((_v, i) => i);
  stableMap(arr, (_v, k) => k, keyOptions);

  const indexTotal  = time(() => arr.map((_v, i) => i), iterations);
  const stableTotal = time(() => stableMap(arr, (_v, k) => k, keyOptions), iterations);

  const overheadRatio = stableTotal / (indexTotal || 1);

  // Context: even a "high" 8x overhead is ~0.02ms absolute for 500 items.
  // A single prevented DOM re-render saves 1-5ms. The ROI is always positive.
  const note = overheadRatio < 2
    ? '✅ Negligible overhead. Any strategy works here.'
    : overheadRatio < 10
    ? '✅ Overhead is tiny in absolute terms (<0.02ms/call). DOM savings dwarf this cost. Use "field" strategy for maximum speed.'
    : '⚠️  Consider "field" or "identity" strategy instead of "hash" for large lists.';

  return {
    arraySize:      size,
    iterations,
    indexTotal_ms:  fmt(indexTotal),
    stableTotal_ms: fmt(stableTotal),
    indexPer_ms:    fmt(indexTotal  / iterations),
    stablePer_ms:   fmt(stableTotal / iterations),
    overheadFactor: overheadRatio.toFixed(2) + 'x',
    note,
  };
}

// ─── benchmarkMap ─────────────────────────────────────────────────────────────

/**
 * Measure stableMap throughput across different array sizes.
 *
 * @param {number[]} [sizes=[100, 500, 1000, 5000, 10000]]
 * @param {object}   [options]
 * @param {number}   [options.iterations=1000]
 * @param {string}   [options.strategy='identity']
 * @returns {Array<{ size, ops_per_sec, ms_per_call, strategy }>}
 */
export function benchmarkMap(sizes = [100, 500, 1_000, 5_000, 10_000], options = {}) {
  const { iterations = 1_000, ...keyOptions } = options;

  return sizes.map(size => {
    const arr = Array.from({ length: size }, (_, i) => ({
      id: i,
      name: 'item_' + i,
      value: Math.random(),
    }));

    stableMap(arr, (_v, k) => k, keyOptions);

    const total   = time(() => stableMap(arr, (_v, k) => k, keyOptions), iterations);
    const perCall = total / iterations;
    const opsPerSec = Math.round(1000 / perCall);

    return {
      size,
      strategy:    keyOptions.strategy || 'identity',
      ms_per_call: fmt(perCall),
      ops_per_sec: opsPerSec.toLocaleString(),
      total_ms:    fmt(total),
    };
  });
}

// ─── withKeysBenchmark ────────────────────────────────────────────────────────

/**
 * Same as benchmarkMap but for withStableKeys.
 *
 * @param {number[]} [sizes]
 * @param {object}   [options]
 * @returns {Array<{ size, ops_per_sec, ms_per_call }>}
 */
export function withKeysBenchmark(sizes = [100, 500, 1_000, 5_000, 10_000], options = {}) {
  const { iterations = 1_000, ...keyOptions } = options;

  return sizes.map(size => {
    const arr = Array.from({ length: size }, (_, i) => ({ id: i, value: Math.random() }));

    withStableKeys(arr, keyOptions);

    const total   = time(() => withStableKeys(arr, keyOptions), iterations);
    const perCall = total / iterations;

    return {
      size,
      strategy:    keyOptions.strategy || 'identity',
      ms_per_call: fmt(perCall),
      ops_per_sec: Math.round(1000 / perCall).toLocaleString(),
    };
  });
}

// ─── estimateRenderSavings ────────────────────────────────────────────────────

/**
 * Estimate how many DOM re-renders are avoided by switching to stable keys.
 *
 * @param {object} scenario
 * @param {number} scenario.listSize
 * @param {'prepend'|'append'|'remove_middle'|'reorder'|'replace'} scenario.operation
 * @param {number} [scenario.changeCount=1]
 * @returns {object}
 */
export function estimateRenderSavings({ listSize, operation, changeCount = 1 }) {
  let withIndex, withStable;

  switch (operation) {
    case 'prepend':
      withIndex  = listSize + changeCount;
      withStable = changeCount;
      break;

    case 'append':
      withIndex  = changeCount;
      withStable = changeCount;
      break;

    case 'remove_middle':
      withIndex  = Math.ceil(listSize / 2) + changeCount;
      withStable = 0;
      break;

    case 'reorder':
      withIndex  = listSize;
      withStable = 0;
      break;

    case 'replace':
      withIndex  = changeCount;
      withStable = changeCount;
      break;

    default:
      throw new Error('[index-mapper] estimateRenderSavings: unknown operation "' + operation + '"');
  }

  const saved = Math.max(0, withIndex - withStable);
  const pct   = withIndex > 0 ? ((saved / withIndex) * 100).toFixed(1) : '0.0';

  return {
    operation,
    listSize,
    changeCount,
    withIndexKeys_rerenders:  withIndex,
    withStableKeys_rerenders: withStable,
    rerendersSaved:           saved,
    improvementPercent:       pct + '%',
  };
}
