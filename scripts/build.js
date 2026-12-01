'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const files = [];

function collectJavaScript(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJavaScript(fullPath);
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(fullPath);
  }
}

for (const dir of ['src', 'scripts', 'migrations']) {
  const fullPath = path.join(root, dir);
  if (fs.existsSync(fullPath)) collectJavaScript(fullPath);
}
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status || 1);
}

const schemaPath = path.join(root, 'migrations', 'postgres_schema.sql');
if (!fs.existsSync(schemaPath)) {
  console.error('Build failed: migrations/postgres_schema.sql is missing.');
  process.exit(1);
}

console.log(`Build check passed: ${files.length} JavaScript files and the Postgres schema are present.`);
