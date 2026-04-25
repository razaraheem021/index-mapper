/**
 * keyGenerator.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Three strategies for generating stable, unique keys for array items.
 *
 *  1. identity  – WeakMap-based. Assigns a short ID to every object reference
 *                 the first time it's seen. Key survives re-renders as long as
 *                 the same object reference is in the array. Zero copying, O(1).
 *
 *  2. field     – Reads a specified property (e.g. "id", "uuid") directly from
 *                 the object. Fastest when your data already has a unique field.
 *
 *  3. hash      – Lightweight djb2 hash over JSON.stringify. Use only for truly
 *                 immutable, serialisable data with no circular references.
 *
 * For primitives (strings, numbers, booleans) all three strategies fall back to
 * a prefixed string so keys never collide across types.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── Identity store ──────────────────────────────────────────────────────────
// WeakMap: does NOT prevent GC – objects that leave the array are cleaned up
// automatically by the runtime.
const _weakStore = new WeakMap();
let _uid = 0;

/**
 * Return a stable short ID for an object reference.
 * Format: "im<base36>" → e.g. "im1", "im2a", "imzz9"
 * @param {object} obj
 * @returns {string}
 */
export function identityKey(obj) {
  if (!_weakStore.has(obj)) {
    _weakStore.set(obj, 'im' + (++_uid).toString(36));
  }
  return _weakStore.get(obj);
}

// ─── Field key ───────────────────────────────────────────────────────────────

/**
 * Return the stringified value of a specific field on the item.
 * @param {object} item
 * @param {string} field
 * @returns {string}
 */
export function fieldKey(item, field) {
  const val = item[field];
  if (val == null) {
    // field missing or null – fall back to identity to stay unique
    return identityKey(item);
  }
  return String(val);
}

// ─── Hash key ────────────────────────────────────────────────────────────────

/**
 * Fast non-cryptographic djb2 hash over a string.
 * @param {string} str
 * @returns {string} base-36 unsigned integer
 */
function djb2(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    // h = h * 33 ^ charCode
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  // >>> 0 converts to unsigned 32-bit
  return (h >>> 0).toString(36);
}

/**
 * Return a hash key based on the serialised content of the item.
 * Falls back to identityKey if serialisation throws (circular refs, etc.).
 * @param {*} item
 * @returns {string}
 */
export function hashKey(item) {
  try {
    return 'h' + djb2(JSON.stringify(item));
  } catch (_) {
    // Circular ref or BigInt – degrade gracefully
    if (item !== null && typeof item === 'object') return identityKey(item);
    return primitiveKey(item);
  }
}

// ─── Primitive key ───────────────────────────────────────────────────────────

/**
 * Stable key for primitive values. Prefixed by type to prevent cross-type
 * collisions: primitiveKey(1) !== primitiveKey("1")
 * @param {string|number|boolean|null|undefined|symbol|bigint} val
 * @returns {string}
 */
export function primitiveKey(val) {
  return typeof val + ':' + String(val);
}

// ─── Unified resolver ────────────────────────────────────────────────────────

/**
 * Resolve a stable key for any item using the configured strategy.
 *
 * @param {*}      item      - The array element
 * @param {object} options
 * @param {string} [options.strategy='identity'] - 'identity' | 'field' | 'hash'
 * @param {string} [options.keyField]            - field name for 'field' strategy
 * @returns {string}
 */
export function resolveKey(item, options = {}) {
  const { strategy = 'identity', keyField } = options;

  // Primitives always use primitive key (no WeakMap entry possible)
  if (item === null || typeof item !== 'object') {
    return primitiveKey(item);
  }

  switch (strategy) {
    case 'field':
      if (!keyField) {
        throw new Error(
          '[index-mapper] strategy="field" requires a keyField option. ' +
          'Example: { strategy: "field", keyField: "id" }'
        );
      }
      return fieldKey(item, keyField);

    case 'hash':
      return hashKey(item);

    case 'identity':
    default:
      return identityKey(item);
  }
}

/**
 * Reset the internal UID counter.
 * Useful in unit tests to get deterministic key values.
 * NOTE: Does NOT clear the WeakMap — that's handled by GC.
 */
export function _resetKeyStore() {
  _uid = 0;
}
