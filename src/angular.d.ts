import { KeyOptions } from './index.js';

/** Angular trackBy function type */
export type TrackByFn = (index: number, item: unknown) => string;

/** trackBy factory using a specific field (e.g. 'id', 'uuid') */
export function trackByField(field: string): TrackByFn;

/** trackBy factory using WeakMap object identity */
export function trackByIdentity(): TrackByFn;

/** trackBy factory using content hash (for immutable data) */
export function trackByHash(): TrackByFn;

/** Generic trackBy factory — accepts same options as stableMap */
export function createTrackByFn(options?: KeyOptions): TrackByFn;
