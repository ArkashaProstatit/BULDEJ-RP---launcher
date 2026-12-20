'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('../package.json');

test('Windows release loads only the integrity-checked ASAR', () => {
  assert.equal(build.electronFuses.enableEmbeddedAsarIntegrityValidation, true);
  assert.equal(build.electronFuses.onlyLoadAppFromAsar, true);
  assert.equal(build.electronFuses.runAsNode, false);
  assert.equal(build.electronFuses.enableNodeOptionsEnvironmentVariable, false);
  assert.equal(build.electronFuses.enableNodeCliInspectArguments, false);
});
