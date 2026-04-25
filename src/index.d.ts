/**
 * index-mapper — TypeScript declarations
 * Works with both JavaScript and TypeScript projects.
 */

// ─── Key options ──────────────────────────────────────────────────────────────

export interface KeyOptions {
  /** Key generation strategy. Default: 'identity' */
  strategy?: 'identity' | 'field' | 'hash';
  /**
   * Property name to use when strategy === 'field'.
   * Required when strategy is 'field'.
   */
  keyField?: string;
}

// ─── Core API ─────────────────────────────────────────────────────────────────

/**
 * Drop-in replacement for Array.prototype.map.
 * Callback receives (item, stableKey, index, array) instead of (item, index, array).
 *
 * @example
 * stableMap(users, (user, key) => <Row key={key} data={user} />)
 */
export function stableMap<T, R>(
  arr: T[],
  fn: (item: T, stableKey: string, index: number, array: T[]) => R,
  options?: KeyOptions
): R[];

// ─── withStableKeys ───────────────────────────────────────────────────────────

export interface WithStableKeysOptions extends KeyOptions {
  /** Name of the injected key property. Default: '_key' */
  keyProp?: string;
}

/** Enriches each item with a `_key` property (or custom keyProp). */
export function withStableKeys<T extends object>(
  arr: T[],
  options?: WithStableKeysOptions
): (T & { _key: string })[];

export function withStableKeys<T>(
  arr: T[],
  options?: WithStableKeysOptions
): ({ value: T; _key: string })[];

// ─── createMapper ─────────────────────────────────────────────────────────────

export interface Mapper {
  <T, R>(
    arr: T[],
    fn: (item: T, stableKey: string, index: number, array: T[]) => R,
    overrides?: KeyOptions
  ): R[];
  withKeys<T extends object>(arr: T[], overrides?: WithStableKeysOptions): (T & { _key: string })[];
  options: KeyOptions;
}

/** Factory that pre-configures a stableMap instance with fixed options. */
export function createMapper(defaultOptions?: KeyOptions): Mapper;

// ─── Key generators (advanced) ────────────────────────────────────────────────

export function resolveKey(item: unknown, options?: KeyOptions): string;
export function identityKey(obj: object): string;
export function fieldKey(item: object, field: string): string;
export function hashKey(item: unknown): string;
export function primitiveKey(val: string | number | boolean | null | undefined | symbol | bigint): string;
export function _resetKeyStore(): void;
