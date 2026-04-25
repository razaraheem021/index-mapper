/**
 * index-mapper — main entry point
 *
 * Core exports (zero dependencies, framework-agnostic):
 *   stableMap        – drop-in .map() replacement with stable keys
 *   withStableKeys   – enrich array items with a _key property
 *   createMapper     – factory for pre-configured mapper instances
 *
 * Key generator internals (for advanced use):
 *   resolveKey       – unified key resolver
 *   identityKey      – WeakMap-based object identity key
 *   fieldKey         – field-based key
 *   hashKey          – content hash key
 *   primitiveKey     – key for primitive values
 *
 * Sub-path exports (import separately to keep bundle small):
 *   index-mapper/react    – useStableMap, useKeyedList, withStableKey
 *   index-mapper/angular  – trackByField, trackByIdentity, trackByHash, createTrackByFn
 *   index-mapper/perf     – compareIndexVsStable, benchmarkMap, estimateRenderSavings
 */

export { stableMap }           from './core/stableMap.js';
export { withStableKeys }      from './core/withStableKeys.js';
export { createMapper }        from './core/createMapper.js';
export {
  resolveKey,
  identityKey,
  fieldKey,
  hashKey,
  primitiveKey,
  _resetKeyStore,
}                              from './core/keyGenerator.js';
