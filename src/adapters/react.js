/**
 * react.js  –  index-mapper/react
 * ─────────────────────────────────────────────────────────────────────────────
 * React-specific utilities built on top of the core engine.
 *
 * Peer dependency: react ≥ 16.8 (hooks required)
 *
 * Exports
 * ───────
 *   useStableMap(arr, fn, deps?, options?)
 *     Memoised stableMap hook. Re-runs only when arr or deps change.
 *
 *   useKeyedList(arr, options?)
 *     Returns the array enriched with _key on every item, memoised by arr ref.
 *     Ideal for preparing list data in a parent and passing down to children.
 *
 *   withStableKey(Component, options?)
 *     HOC — wraps a component so it automatically receives a `stableKey` prop
 *     when rendered inside a stableMap callback. Keeps JSX clean.
 *
 * Usage
 * ─────
 *   import { useStableMap, useKeyedList } from 'index-mapper/react';
 *
 *   // Inside a component:
 *   const rows = useStableMap(users, (user, key) => (
 *     <UserRow key={key} data={user} />
 *   ));
 *
 *   // Pre-keyed list (useful when list data is shared across components):
 *   const keyedUsers = useKeyedList(users, { keyField: 'id' });
 *   return keyedUsers.map(u => <UserRow key={u._key} data={u} />);
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useMemo, useRef } from 'react';
import { resolveKey }      from '../core/keyGenerator.js';
import { stableMap }       from '../core/stableMap.js';
import { withStableKeys }  from '../core/withStableKeys.js';

// ─── useStableMap ─────────────────────────────────────────────────────────────

/**
 * Memoised stableMap hook.
 *
 * Re-runs when `arr` reference changes or when any value in `deps` changes.
 * The callback `fn` is NOT tracked as a dependency — wrap it in useCallback
 * yourself if it closes over props/state that should trigger a re-run.
 *
 * @template T, R
 * @param {T[]}   arr      - Source array (re-runs on reference change)
 * @param {function(T, string, number, T[]): R} fn - (item, stableKey, index, arr) => ReactNode
 * @param {any[]} [deps=[]] - Additional memoisation dependencies
 * @param {object} [options={}]
 * @param {string} [options.strategy='identity']
 * @param {string} [options.keyField]
 * @returns {R[]}
 */
export function useStableMap(arr, fn, deps = [], options = {}) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => stableMap(arr, fn, options), [arr, ...deps]);
}

// ─── useKeyedList ─────────────────────────────────────────────────────────────

/**
 * Returns the array with a `_key` (or custom keyProp) injected on every item.
 * Memoised by `arr` reference — no extra deps needed.
 *
 * @template T
 * @param {T[]}    arr
 * @param {object} [options={}]
 * @param {string} [options.strategy='identity']
 * @param {string} [options.keyField]
 * @param {string} [options.keyProp='_key']
 * @returns {(T & { _key: string })[]}
 */
export function useKeyedList(arr, options = {}) {
  // Stable options ref so a new options literal on every render doesn't bust the memo
  const optsRef = useRef(options);
  optsRef.current = options;

  return useMemo(
    () => withStableKeys(arr, optsRef.current),
    [arr] // intentionally only re-runs when arr ref changes
  );
}

// ─── withStableKey HOC ────────────────────────────────────────────────────────

/**
 * Higher-order component that auto-injects a `stableKey` prop.
 *
 * Instead of:
 *   stableMap(items, (item, key) => <Card key={key} stableKey={key} {...item} />)
 *
 * You can write:
 *   const KeyedCard = withStableKey(Card);
 *   stableMap(items, (item, key) => <KeyedCard key={key} {...item} />)
 *
 * The wrapped component receives `stableKey` automatically.
 *
 * @param {React.ComponentType} Component
 * @param {object} [options={}]
 * @returns {React.ComponentType}
 */
export function withStableKey(Component, options = {}) {
  const displayName = Component.displayName || Component.name || 'Component';

  function StableKeyWrapper(props) {
    const key = resolveKey(props, options);
    return <Component {...props} stableKey={key} />;
  }

  StableKeyWrapper.displayName = `WithStableKey(${displayName})`;
  return StableKeyWrapper;
}
