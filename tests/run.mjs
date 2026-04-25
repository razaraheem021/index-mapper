/**
 * tests/run.mjs
 * Self-contained test runner — no test framework needed.
 * Run: node tests/run.mjs
 */

import {
  stableMap,
  withStableKeys,
  createMapper,
  resolveKey,
  identityKey,
  fieldKey,
  hashKey,
  primitiveKey,
  _resetKeyStore,
} from '../src/index.js';

import {
  compareIndexVsStable,
  benchmarkMap,
  estimateRenderSavings,
} from '../src/utils/perf.js';

import {
  trackByField,
  trackByIdentity,
  trackByHash,
  createTrackByFn,
} from '../src/adapters/angular.js';

// ─── Mini test harness ────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function assert(label, condition) {
  if (condition) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    failed++;
  }
}

function assertEqual(label, actual, expected) {
  const ok = actual === expected;
  if (ok) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    console.error(`       expected: ${JSON.stringify(expected)}`);
    console.error(`       actual:   ${JSON.stringify(actual)}`);
    failed++;
  }
}

function section(name) {
  console.log(`\n── ${name} ${'─'.repeat(50 - name.length)}`);
}

function throws(label, fn) {
  try {
    fn();
    console.error(`  ❌ FAIL: ${label} — expected throw but none occurred`);
    failed++;
  } catch (_) {
    console.log(`  ✅ ${label}`);
    passed++;
  }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

section('keyGenerator — primitives');
_resetKeyStore();

assertEqual('number key format',    primitiveKey(1),     'number:1');
assertEqual('string key format',    primitiveKey('x'),   'string:x');
assertEqual('boolean key format',   primitiveKey(true),  'boolean:true');
assertEqual('null key format',      primitiveKey(null),  'object:null');
assertEqual('different types differ', primitiveKey(1) === primitiveKey('1'), false);

section('keyGenerator — identity');
_resetKeyStore();

const obj1 = { a: 1 };
const obj2 = { a: 2 };
const k1 = identityKey(obj1);
const k2 = identityKey(obj2);
const k1b = identityKey(obj1);

assert('identity key is a string',         typeof k1 === 'string');
assert('identity key starts with im',      k1.startsWith('im'));
assert('same object gets same key',        k1 === k1b);
assert('different objects get different keys', k1 !== k2);

section('keyGenerator — field');
_resetKeyStore();

const user = { id: 42, name: 'Alice' };
assertEqual('field key uses value', fieldKey(user, 'id'), '42');

const noId = { name: 'Bob' };
const fallback = fieldKey(noId, 'id');
assert('missing field falls back to identity', fallback.startsWith('im'));

section('keyGenerator — hash');
const item = { x: 1, y: 2 };
const h1 = hashKey(item);
const h2 = hashKey({ x: 1, y: 2 });
assert('hash key is a string',           typeof h1 === 'string');
assert('hash key starts with h',         h1.startsWith('h'));
assert('same content → same hash',       h1 === h2);
assert('different content → diff hash',  hashKey({ x: 9 }) !== h1);

section('stableMap — basic');
_resetKeyStore();

const data = [{ v: 1 }, { v: 2 }, { v: 3 }];
const keys = stableMap(data, (_item, key) => key);

assert('returns array of same length',  keys.length === 3);
assert('all keys are strings',          keys.every(k => typeof k === 'string'));
assert('all keys are unique',           new Set(keys).size === 3);

section('stableMap — stability');
_resetKeyStore();

const items = [{ id: 1 }, { id: 2 }];
const run1  = stableMap(items, (_i, k) => k);
const run2  = stableMap(items, (_i, k) => k);
assert('keys are stable across calls',  run1[0] === run2[0] && run1[1] === run2[1]);

section('stableMap — with field strategy');
const users = [{ id: 'u1', name: 'A' }, { id: 'u2', name: 'B' }];
const ukeys = stableMap(users, (_u, k) => k, { strategy: 'field', keyField: 'id' });
assertEqual('field key #0', ukeys[0], 'u1');
assertEqual('field key #1', ukeys[1], 'u2');

section('stableMap — callback args');
const argCheck = stableMap([{ x: 99 }], (item, key, idx, arr) => ({ item, key, idx, arr }));
assertEqual('item passed correctly',  argCheck[0].item.x, 99);
assertEqual('index passed correctly', argCheck[0].idx, 0);
assert('array passed correctly',      Array.isArray(argCheck[0].arr));
assert('key is string',               typeof argCheck[0].key === 'string');

section('stableMap — error handling');
throws('throws on non-array input', () => stableMap('not array', () => {}));
throws('throws on non-function callback', () => stableMap([], 'not fn'));

section('withStableKeys — basic');
const raw = [{ name: 'A' }, { name: 'B' }];
const keyed = withStableKeys(raw);
assert('returns new array',             keyed !== raw);
assert('_key injected on item 0',       typeof keyed[0]._key === 'string');
assert('_key injected on item 1',       typeof keyed[1]._key === 'string');
assert('_key values are unique',        keyed[0]._key !== keyed[1]._key);
assert('original name preserved',       keyed[0].name === 'A');
assert('original not mutated',          !('_key' in raw[0]));

section('withStableKeys — primitives');
const prims = withStableKeys([1, 2, 3]);
assert('primitive wrapped in object',   typeof prims[0] === 'object');
assertEqual('value preserved',          prims[0].value, 1);
assert('_key present on primitive',     typeof prims[0]._key === 'string');

section('withStableKeys — custom keyProp');
const custom = withStableKeys([{ a: 1 }], { keyProp: '__id' });
assert('custom keyProp injected',       typeof custom[0].__id === 'string');
assert('default _key not present',      !('_key' in custom[0]));

section('createMapper — factory');
const mapUser = createMapper({ strategy: 'field', keyField: 'id' });
const rows    = mapUser([{ id: 'x' }, { id: 'y' }], (_u, k) => k);
assertEqual('pre-configured keyField works #0', rows[0], 'x');
assertEqual('pre-configured keyField works #1', rows[1], 'y');

section('createMapper — withKeys');
const krows = mapUser.withKeys([{ id: 'z', name: 'Z' }]);
assertEqual('withKeys uses pre-configured strategy', krows[0]._key, 'z');

section('resolveKey — unified resolver');
assertEqual('resolveKey primitive',   resolveKey(42).startsWith('number:'), true);
assert('resolveKey object',           resolveKey({ a: 1 }).startsWith('im'));
assertEqual('resolveKey field',       resolveKey({ id: 'abc' }, { strategy: 'field', keyField: 'id' }), 'abc');

section('Angular adapters');
const afn1 = trackByField('id');
assertEqual('trackByField returns field value',  afn1(0, { id: 'user-1' }), 'user-1');

const afn2 = trackByIdentity();
const angObj = { name: 'test' };
const angKey = afn2(0, angObj);
assert('trackByIdentity returns string',         typeof angKey === 'string');
assert('trackByIdentity stable on same ref',     afn2(1, angObj) === angKey);

const afn3 = trackByHash();
assert('trackByHash returns string',             typeof afn3(0, { a: 1 }) === 'string');
assert('trackByHash same content same key',      afn3(0, { a: 1 }) === afn3(1, { a: 1 }));

const afn4 = createTrackByFn({ strategy: 'field', keyField: 'sku' });
assertEqual('createTrackByFn field',             afn4(0, { sku: 'PROD-99' }), 'PROD-99');

section('perf — estimateRenderSavings');
const prepend = estimateRenderSavings({ listSize: 1000, operation: 'prepend', changeCount: 1 });
assertEqual('prepend: index rerenders = listSize+change', prepend.withIndexKeys_rerenders, 1001);
assertEqual('prepend: stable rerenders = changeCount',    prepend.withStableKeys_rerenders, 1);
assert('prepend: saves >99%',   parseFloat(prepend.improvementPercent) > 99);

const reorder = estimateRenderSavings({ listSize: 500, operation: 'reorder' });
assertEqual('reorder: index rerenders = listSize', reorder.withIndexKeys_rerenders, 500);
assertEqual('reorder: stable rerenders = 0',       reorder.withStableKeys_rerenders, 0);

const append = estimateRenderSavings({ listSize: 1000, operation: 'append', changeCount: 5 });
assertEqual('append: same cost either way', append.withIndexKeys_rerenders, append.withStableKeys_rerenders);

section('perf — compareIndexVsStable');
const arr100 = Array.from({ length: 100 }, (_, i) => ({ id: i, v: Math.random() }));
const cmp = compareIndexVsStable(arr100, { iterations: 500 });
assert('compareIndexVsStable returns arraySize',  cmp.arraySize === 100);
assert('overhead factor is a string ending x',    cmp.overheadFactor.endsWith('x'));
assert('note is a non-empty string',              typeof cmp.note === 'string' && cmp.note.length > 0);

section('perf — benchmarkMap');
const bench = benchmarkMap([10, 50, 100], { iterations: 200 });
assert('returns one row per size',                bench.length === 3);
assert('ms_per_call is a number',                 typeof bench[0].ms_per_call === 'number');
assert('ops_per_sec is a string',                 typeof bench[0].ops_per_sec === 'string');

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log(`\n${'═'.repeat(54)}`);
console.log(`  Tests: ${passed + failed}  |  ✅ Passed: ${passed}  |  ❌ Failed: ${failed}`);
console.log(`${'═'.repeat(54)}\n`);

if (failed > 0) process.exit(1);
