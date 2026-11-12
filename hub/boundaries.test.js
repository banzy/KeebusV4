'use strict';

// Import rules that keep the hub separate:
//  - nothing in hub/ may require Keebus code (src/, intelligence/, server.js, ...)
//  - a feature may require only its own folder, hub/core and hub/testing,
//    never another feature
// Packages from node_modules are always fine.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const HUB = __dirname;
const problems = [];

function files(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files(full, acc);
    else if (entry.name.endsWith('.js')) acc.push(full);
  }
  return acc;
}

const inside = (child, parent) => child === parent || child.startsWith(parent + path.sep);

for (const file of files(HUB)) {
  const source = fs.readFileSync(file, 'utf8');
  const featureMatch = path.relative(path.join(HUB, 'features'), file).split(path.sep);
  const ownFeature = file.startsWith(path.join(HUB, 'features') + path.sep) ? featureMatch[0] : null;

  for (const [, request] of source.matchAll(/require\(\s*['"](\.[^'"]*)['"]\s*\)/g)) {
    const target = path.resolve(path.dirname(file), request);
    const rel = path.relative(path.dirname(HUB), file);
    if (!inside(target, HUB)) {
      problems.push(`${rel} requires ${request}, which is outside hub/`);
    } else if (ownFeature) {
      const ok =
        inside(target, path.join(HUB, 'features', ownFeature)) ||
        inside(target, path.join(HUB, 'core')) ||
        inside(target, path.join(HUB, 'testing')) ||
        target === path.join(HUB, 'index'); // tests may build the whole hub
      if (!ok) problems.push(`${rel} requires ${request}, which is another feature or hub internals`);
    }
  }
}

assert.deepStrictEqual(problems, [], `\n${problems.join('\n')}`);
console.log('hub boundary tests passed');
