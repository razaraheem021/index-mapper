/**
 * angular.js  –  index-mapper/angular
 * ─────────────────────────────────────────────────────────────────────────────
 * Angular-specific trackBy helpers for *ngFor directives.
 *
 * Angular's *ngFor already re-uses DOM nodes when you supply trackBy, but the
 * default behaviour (no trackBy) suffers from the same problem as index keys in
 * React: every change re-renders the whole list.
 *
 * This adapter provides factory functions that return a properly-typed trackBy
 * callback ready to pass to *ngFor.
 *
 * Usage (component)
 * ─────────────────
 *   import { trackByField, trackByIdentity } from 'index-mapper/angular';
 *
 *   @Component({ ... })
 *   export class UserListComponent {
 *     trackUser    = trackByField('id');          // items have item.id
 *     trackProduct = trackByField('sku');         // items have item.sku
 *     trackGeneric = trackByIdentity();           // objects without a stable field
 *   }
 *
 *   // Template:
 *   // <div *ngFor="let user of users; trackBy: trackUser">{{ user.name }}</div>
 *
 * Performance impact
 * ──────────────────
 * Without trackBy → Angular re-creates every DOM node on any list change.
 * With trackBy    → Only genuinely added/removed nodes are touched. Existing
 *                   nodes are reused and only their bindings are updated.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { resolveKey, fieldKey, identityKey, hashKey, primitiveKey } from '../core/keyGenerator.js';

// ─── trackByField ─────────────────────────────────────────────────────────────

/**
 * Returns an Angular trackBy function that uses a specific field as the key.
 * Best choice when your items have a stable unique identifier (id, uuid, sku…).
 *
 * @param {string} field - The property name to use as the tracking key.
 * @returns {(index: number, item: any) => string}
 */
export function trackByField(field) {
  if (!field) {
    throw new Error('[index-mapper] trackByField requires a field name string.');
  }
  return function(_index, item) {
    if (item === null || typeof item !== 'object') return primitiveKey(item);
    return fieldKey(item, field);
  };
}

// ─── trackByIdentity ──────────────────────────────────────────────────────────

/**
 * Returns an Angular trackBy function that uses WeakMap-based object identity.
 * Use when items are the same object references across renders (e.g. NgRx store
 * selectors that return normalised entity objects).
 *
 * @returns {(index: number, item: any) => string}
 */
export function trackByIdentity() {
  return function(_index, item) {
    if (item === null || typeof item !== 'object') return primitiveKey(item);
    return identityKey(item);
  };
}

// ─── trackByHash ──────────────────────────────────────────────────────────────

/**
 * Returns an Angular trackBy function that hashes each item's content.
 * Use for immutable, serialisable data where object references change but
 * content stays the same (e.g. items that come back from an HTTP call every
 * time but haven't actually changed).
 *
 * @returns {(index: number, item: any) => string}
 */
export function trackByHash() {
  return function(_index, item) {
    return hashKey(item);
  };
}

// ─── createTrackByFn (generic) ────────────────────────────────────────────────

/**
 * Generic factory. Mirrors the core resolveKey API so you can pass the same
 * options object you use with stableMap/withStableKeys.
 *
 * @param {object} [options={}]
 * @param {string} [options.strategy='identity'] - 'identity' | 'field' | 'hash'
 * @param {string} [options.keyField]
 * @returns {(index: number, item: any) => string}
 */
export function createTrackByFn(options = {}) {
  return function(_index, item) {
    return resolveKey(item, options);
  };
}
