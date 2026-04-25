import * as React from 'react';
import { KeyOptions, WithStableKeysOptions } from './index.js';

/**
 * Memoised stableMap hook.
 * Re-runs only when `arr` reference or `deps` change.
 *
 * @example
 * const rows = useStableMap(users, (user, key) => <Row key={key} data={user} />);
 */
export function useStableMap<T, R>(
  arr: T[],
  fn: (item: T, stableKey: string, index: number, array: T[]) => R,
  deps?: React.DependencyList,
  options?: KeyOptions
): R[];

/**
 * Returns the array with `_key` (or custom keyProp) injected on every item.
 * Memoised by `arr` reference.
 *
 * @example
 * const keyed = useKeyedList(users, { keyField: 'id' });
 * return keyed.map(u => <Row key={u._key} data={u} />);
 */
export function useKeyedList<T extends object>(
  arr: T[],
  options?: WithStableKeysOptions
): (T & { _key: string })[];

/**
 * HOC that auto-injects a `stableKey` prop into the wrapped component.
 */
export function withStableKey<P extends object>(
  Component: React.ComponentType<P>,
  options?: KeyOptions
): React.FC<P & { stableKey?: string }>;
