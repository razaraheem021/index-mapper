/**
 * stableMap.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Drop-in replacement for Array.prototype.map that passes a stable, unique key
 * as the second argument to the callback instead of the numeric index.
 *
 * Why this matters
 * ────────────────
 * When you write:
 *   items.map((item, index) => <Row key={index} {...item} />)
 *
 * React uses the numeric index as the reconciliation key. If an item is
 * prepended or removed, every subsequent key shifts by one — React sees N
 * "changed" nodes and re-renders the whole list. With stable keys React can
 * identify the exact diff: only the truly new/removed node is touched.
 *
 * Usage
 * ─────
 *   import { stableMap } from 'index-mapper';
 *
 *   // callback receives (item, stableKey, index, array)
 *   stableMap(users, (user, key) => <Row key={key} data={user} />)
 *
 *   // with field strategy
 *   stableMap(users, (user, key) => <Row key={key} data={user} />, { keyField: 'id' })
 *
 *   // with hash strategy (immutable data)
 *   stableMap(tags, (tag, key) => <Tag key={key} label={tag} />, { strategy: 'hash' })
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { resolveKey } from './keyGenerator.js';

/**
 * Map over an array with stable keys instead of numeric indices.
 *
 * @template T, R
 * @param {T[]}    arr       - Source array
 * @param {function(T, string, number, T[]): R} fn - Callback: (item, stableKey, index, array)
 * @param {object} [options]
 * @param {string} [options.strategy='identity']  - Key strategy: 'identity' | 'field' | 'hash'
 * @param {string} [options.keyField]             - Field to use when strategy='field'
 * @returns {R[]}
 */
export function stableMap(arr, fn, options) {
  if (!Array.isArray(arr)) {
    throw new TypeError('[index-mapper] stableMap: first argument must be an array, got ' + typeof arr);
  }
  if (typeof fn !== 'function') {
    throw new TypeError('[index-mapper] stableMap: second argument must be a function');
  }

  const len = arr.length;
  const result = new Array(len);

  for (let i = 0; i < len; i++) {
    const item = arr[i];
    const key  = resolveKey(item, options);
    result[i]  = fn(item, key, i, arr);
  }

  return result;
}
