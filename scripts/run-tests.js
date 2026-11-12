'use strict';

/*
 * Lightweight test runner for the intelligence assert-scripts.
 *
 * These *.test.js files are plain Node scripts that run `assert` checks at
 * module load and print a "... passed" line on success. They are NOT Jest
 * specs (no describe/it), so `jest` cannot execute them. This runner finds
 * every intelligence test file and runs each in its own `node` process,
 * failing the whole run (non-zero exit) if any script throws.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TEST_DIRS = ['intelligence', 'hub'];

function findTests(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      findTests(full, acc);
    } else if (entry.name.endsWith('.test.js')) {
      acc.push(full);
    }
  }
  return acc;
}

const files = TEST_DIRS.flatMap((d) => findTests(path.join(ROOT, d), [])).sort();

let failed = 0;
for (const file of files) {
  const rel = path.relative(ROOT, file);
  try {
    execFileSync(process.execPath, [file], { stdio: 'pipe' });
    console.log(`PASS  ${rel}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL  ${rel}`);
    if (err.stdout) process.stderr.write(err.stdout);
    if (err.stderr) process.stderr.write(err.stderr);
  }
}

console.log(`\n${files.length - failed}/${files.length} test scripts passed`);
process.exit(failed ? 1 : 0);
