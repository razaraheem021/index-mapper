/**
 * createMapper.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Factory that pre-configures a stableMap instance with fixed options.
 * Avoids passing the same options object on every call in large projects.
 *
 * Usage
 * ─────
 *   import { createMapper } from 'index-mapper';
 *
 *   // Create once per entity type, at module level:
 *   const mapUser    = createMapper({ keyField: 'userId' });
 *   const mapProduct = createMapper({ keyField: 'sku' });
 *   const mapTag     = createMapper({ strategy: 'hash' });
 *
 *   // Use like a normal map callback factory:
 *   mapUser(users,    (u, key) => <UserRow   key={key} data={u} />)
 *   mapProduct(prods, (p, key) => <ProdCard  key={key} data={p} />)
 *   mapTag(tags,      (t, key) => <Tag       key={key} label={t.name} />)
 *
 *   // withKeys variant (pre-keyed array):
 *   const keyedUsers = mapUser.withKeys(users);
 *   keyedUsers.map(u => <UserRow key={u._key} data={u} />)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { stableMap }      from './stableMap.js';
import { withStableKeys } from './withStableKeys.js';

/**
 * @param {object} [defaultOptions={}] - Default options forwarded to stableMap / withStableKeys.
 * @returns {{ (arr, fn): any[], withKeys(arr): any[] }}
 */
export function createMapper(defaultOptions = {}) {
  /**
   * Pre-configured stableMap.
   * @param {any[]}    arr
   * @param {Function} fn   - (item, stableKey, index, array) => result
   * @param {object}   [overrides] - Per-call option overrides (merged with defaultOptions)
   */
  function mapper(arr, fn, overrides) {
    return stableMap(arr, fn, Object.assign({}, defaultOptions, overrides));
  }

  /**
   * Pre-configured withStableKeys.
   * @param {any[]}  arr
   * @param {object} [overrides]
   */
  mapper.withKeys = function withKeys(arr, overrides) {
    return withStableKeys(arr, Object.assign({}, defaultOptions, overrides));
  };

  /**
   * Expose the resolved options so callers can inspect them.
   */
  mapper.options = defaultOptions;

  return mapper;
}
