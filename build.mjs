/**
 * build.mjs — custom zero-dependency bundler for index-mapper
 * Produces ESM (.js) and CJS (.cjs) bundles for each entry point.
 * Run: node build.mjs
 */

import { readFileSync, writeFileSync, mkdirSync, statSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createGzip } from 'zlib';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';

const ROOT = dirname(fileURLToPath(import.meta.url));

// ─── Entry points ─────────────────────────────────────────────────────────────
// Each entry: the file to bundle + which named exports to surface in the bundle.
// Files are listed in topological order (dependencies before dependants).

const ENTRIES = [
  {
    name:  'index',
    files: [
      'src/core/keyGenerator.js',
      'src/core/stableMap.js',
      'src/core/withStableKeys.js',
      'src/core/createMapper.js',
      'src/index.js',
    ],
    // Collected from src/index.js export list
    exports: [
      'stableMap', 'withStableKeys', 'createMapper',
      'resolveKey', 'identityKey', 'fieldKey', 'hashKey',
      'primitiveKey', '_resetKeyStore',
    ],
    external: [],
  },
  {
    name:  'react',
    files: [
      'src/core/keyGenerator.js',
      'src/core/stableMap.js',
      'src/core/withStableKeys.js',
      'src/adapters/react.js',
    ],
    exports: ['useStableMap', 'useKeyedList', 'withStableKey'],
    external: ['react'],
  },
  {
    name:  'angular',
    files: [
      'src/core/keyGenerator.js',
      'src/adapters/angular.js',
    ],
    exports: ['trackByField', 'trackByIdentity', 'trackByHash', 'createTrackByFn'],
    external: [],
  },
  {
    name:  'perf',
    files: [
      'src/core/keyGenerator.js',
      'src/core/stableMap.js',
      'src/core/withStableKeys.js',
      'src/utils/perf.js',
    ],
    exports: ['compareIndexVsStable', 'benchmarkMap', 'withKeysBenchmark', 'estimateRenderSavings'],
    external: [],
  },
];

// ─── Bundler ──────────────────────────────────────────────────────────────────

/**
 * Process a single source file into a bundle-friendly chunk.
 *  - Strips local import statements
 *  - Strips `export` keyword from declarations (function, const, class, etc.)
 *  - Keeps `export { }` re-export lines so we can parse the public API
 *  - Leaves external imports (e.g. 'react') intact for CJS transform
 */
function processFile(filePath, externals) {
  let src = readFileSync(filePath, 'utf8');

  // 1. Strip JSDoc block comments (keep code clean in bundle)
  src = src.replace(/\/\*\*[\s\S]*?\*\//g, '');

  // 2. Remove local import statements: import { ... } from './...'
  src = src.replace(/^import\s+\{[^}]+\}\s+from\s+['"][.][^'"]*['"]\s*;?\r?\n?/gm, '');

  // 3. Keep external import statements (e.g. react) — we'll transform for CJS later
  //    They're already untouched by step 2 (they start with non-dot specifiers)

  // 4. Remove `export ` prefix from named declarations:
  //    export function foo  → function foo
  //    export const foo     → const foo
  //    export class Foo     → class Foo
  //    export let / var     → let / var
  //    export async function → async function
  src = src.replace(/^export ((?:async\s+)?(?:function|const|let|var|class))/gm, '$1');

  // 5. Remove bare `export { ... }` re-export statements (index.js uses these)
  //    We generate exports explicitly at bundle end
  src = src.replace(/^export\s+\{[^}]+\}\s+from\s+['"][^'"]+['"]\s*;?\r?\n?/gm, '');
  src = src.replace(/^export\s+\{[^}]+\}\s*;?\r?\n?/gm, '');

  // 6. Remove `export default`
  src = src.replace(/^export default /gm, '');

  // 7. Trim leading/trailing blank lines in the chunk
  src = src.trim();

  return src;
}

/**
 * Build a single bundle entry.
 * @param {object} entry
 * @param {'esm'|'cjs'} format
 */
function buildBundle(entry, format) {
  const chunks = [];

  for (const relPath of entry.files) {
    const absPath = resolve(ROOT, relPath);
    const chunk = processFile(absPath, entry.external);
    if (chunk.trim()) {
      chunks.push(`// ── ${relPath} ──`);
      chunks.push(chunk);
      chunks.push('');
    }
  }

  const body = chunks.join('\n');

  let bundle;

  if (format === 'esm') {
    // Transform external imports to ESM (they're already ESM — keep as-is)
    // Add named exports at the bottom
    const exportLine = `export { ${entry.exports.join(', ')} };`;
    bundle = [
      '"use strict";\n',
      body,
      '',
      exportLine,
      '',
    ].join('\n');

    // The react adapter has JSX — for ESM we leave it, users' bundler handles it
    // For the react entry, external imports are already at the top of the chunk

  } else {
    // CJS: transform `import { x } from 'pkg'` → `const { x } = require('pkg')`
    let cjsBody = body.replace(
      /^import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]\s*;?/gm,
      (_m, names, pkg) => `const {${names}} = require('${pkg}');`
    );

    // Remove `import React from 'react'` style (default imports) if any
    cjsBody = cjsBody.replace(
      /^import\s+(\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/gm,
      (_m, name, pkg) => `const ${name} = require('${pkg}');`
    );

    const exportsObj = entry.exports
      .map(name => `  ${name},`)
      .join('\n');

    bundle = [
      '"use strict";\n',
      cjsBody,
      '',
      'module.exports = {',
      exportsObj,
      '};',
      '',
    ].join('\n');
  }

  return bundle;
}

// ─── Light minifier ───────────────────────────────────────────────────────────

function minify(code) {
  return code
    // Remove single-line comments (but not URLs like https://)
    .replace(/(?<!:)\/\/.*$/gm, '')
    // Collapse multiple blank lines to one
    .replace(/\n{3,}/g, '\n\n')
    // Remove trailing whitespace
    .replace(/[ \t]+$/gm, '')
    .trim();
}

// ─── Size reporter ────────────────────────────────────────────────────────────

async function gzipSize(filePath) {
  return new Promise((res, rej) => {
    const chunks = [];
    const gz = createGzip({ level: 9 });
    createReadStream(filePath)
      .pipe(gz)
      .on('data', d => chunks.push(d))
      .on('end', () => res(Buffer.concat(chunks).length))
      .on('error', rej);
    gz.on('error', rej);
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  mkdirSync(resolve(ROOT, 'dist'), { recursive: true });

  // Copy declaration files
  const declMap = {
    'src/index.d.ts':   'dist/index.d.ts',
    'src/react.d.ts':   'dist/react.d.ts',
    'src/angular.d.ts': 'dist/angular.d.ts',
    'src/perf.d.ts':    'dist/perf.d.ts',
  };
  for (const [src, dst] of Object.entries(declMap)) {
    try {
      writeFileSync(
        resolve(ROOT, dst),
        readFileSync(resolve(ROOT, src), 'utf8')
      );
    } catch (_) {}
  }

  const rows = [];

  for (const entry of ENTRIES) {
    for (const format of ['esm', 'cjs']) {
      const ext  = format === 'esm' ? '.js' : '.cjs';
      const out  = resolve(ROOT, `dist/${entry.name}${ext}`);
      const code = minify(buildBundle(entry, format));
      writeFileSync(out, code, 'utf8');

      const rawKb  = (statSync(out).size / 1024).toFixed(2);
      const gzBytes = await gzipSize(out);
      const gzKb   = (gzBytes / 1024).toFixed(2);

      rows.push({ file: `dist/${entry.name}${ext}`, rawKb, gzKb });
      console.log(`✓  dist/${entry.name}${ext}`);
    }
  }

  // Print size table
  console.log('\n┌──────────────────────────┬──────────┬────────────┐');
  console.log('│ File                     │  Raw     │  Gzip      │');
  console.log('├──────────────────────────┼──────────┼────────────┤');
  for (const r of rows) {
    const f = r.file.padEnd(24);
    const raw = (r.rawKb + ' KB').padStart(8);
    const gz  = (r.gzKb  + ' KB').padStart(10);
    console.log(`│ ${f} │ ${raw} │ ${gz} │`);
  }
  console.log('└──────────────────────────┴──────────┴────────────┘\n');
}

main().catch(e => { console.error(e); process.exit(1); });
