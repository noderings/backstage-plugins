#!/usr/bin/env node
// Runs publint on each packed tarball given on the command line and fails on errors.
// Two errors are expected and allowed: Backstage's `prepack` writes an `exports`
// entry with a `backstage` condition (used by frontend feature discovery) before
// `types`, which publint reports but which is how every Backstage frontend plugin ships.
import { readFile } from 'node:fs/promises';
import { publint } from 'publint';
import { formatMessage } from 'publint/utils';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: publint.mjs <package.tgz>...');
  process.exit(2);
}

const allowed = (m, pkg) =>
  (m.code === 'EXPORTS_TYPES_SHOULD_BE_FIRST' ||
    m.code === 'EXPORTS_VALUE_INVALID') &&
  m.path[0] === 'exports' &&
  JSON.stringify(pkg.exports?.['.'] ?? {}).includes('"backstage"');

let failed = false;
for (const file of files) {
  const tarball = (await readFile(file)).buffer;
  const { messages, pkg } = await publint({
    pack: { tarball },
    level: 'error',
  });
  const errors = messages.filter(m => m.type === 'error' && !allowed(m, pkg));
  for (const m of messages.filter(x => x.type === 'error')) {
    const tag = errors.includes(m) ? 'ERROR' : 'allowed';
    console.log(`${file}: ${tag}: ${formatMessage(m, pkg)}`);
  }
  if (errors.length) failed = true;
  else console.log(`${file}: ok`);
}
process.exit(failed ? 1 : 0);
