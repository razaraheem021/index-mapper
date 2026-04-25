/**
 * withStableKeys.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Enrich each item in an array with a `_key` property containing a stable,
 * unique key. Useful when you want to prepare a dataset once (e.g. in a Redux
 * selector or API response normalizer) and then use `item._key` directly in
 * JSX/templates without calling stableMap on every render.
 *
 * Usage
 * ─────
 *   import { withStableKeys } from 'index-mapper';
 *
 *   // In your store / selector:
 *   const keyedUsers = withStableKeys(users);
 *
 *   // In your component:
 *   keyedUsers.map(user => <Row key={user._key} data={user} />)
 *
 *   // With a field strategy (objects already have an `id`):
 *   const keyedUsers = withStableKeys(users, { keyField: 'id' });
 *
 * Notes
 * ─────
 * - Returns a NEW array. Original array and objects are NOT mutated.
 * - For objects, each enriched item is a shallow copy: { ...original, _key }.
 * - For primitives, each enriched item is { value: original, _key }.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { resolveKey } from './keyGenerator.js';

/**
 * @template T
 * @param {T[]}    arr
 * @param {object} [options]
 * @param {string} [options.strategy='identity']
 * @param {string} [options.keyField]
 * @param {string} [options.keyProp='_key']  - Property name to inject (default '_key')
 * @returns {(T & { _key: string })[]}
 */
export function withStableKeys(arr, options = {}) {
  if (!Array.isArray(arr)) {
    throw new TypeError('[index-mapper] withStableKeys: first argument must be an array, got ' + typeof arr);
  }

  const { keyProp = '_key', ...keyOptions } = options;
  const len    = arr.length;
  const result = new Array(len);

  for (let i = 0; i < len; i++) {
    const item = arr[i];
    const key  = resolveKey(item, keyOptions);

    if (item !== null && typeof item === 'object') {
      // Shallow-copy object and inject key property
      result[i] = Object.assign({}, item, { [keyProp]: key });
    } else {
      // Wrap primitive in an object
      result[i] = { value: item, [keyProp]: key };
    }
  }

  return result;
}
