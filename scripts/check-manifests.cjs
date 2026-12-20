'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');
const { version } = require('../package.json');
for (const filename of ['sources.json', 'hidden-sources.json']) {
  const manifest = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (manifest.format !== 'inkget-source-repository-v1' || manifest.version !== 1) throw Error(`${filename}: invalid format`);
  if (manifest.releaseVersion !== version) throw Error(`${filename}: releaseVersion does not match package.json`);
  for (const [file, hash] of Object.entries(manifest.files)) {
    if (!/^sources\/[a-z0-9_-]+\.js$/i.test(file)) throw Error(`${filename}: invalid path ${file}`);
    const actual = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if (actual !== hash) throw Error(`${filename}: stale hash for ${file}`);
  }
  for (const source of manifest.sources) if (!Object.hasOwn(manifest.files, source.module)) throw Error(`${filename}: missing module hash for ${source.id}`);
  console.log(`PASS ${filename}: version, format, module hashes`);
}
