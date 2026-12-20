'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { configureUserData, fitWindow } = require('./runtime-config.cjs');

test('creates the existing settings directory before setting userData', () => {
  const calls = [];
  const app = {
    getPath: name => { assert.equal(name, 'appData'); return '/profile'; },
    setPath: (name, value) => calls.push(['set', name, value])
  };
  const io = { mkdirSync: (value, options) => calls.push(['mkdir', value, options]) };
  const directory = path.join('/profile', 'BULDEJ Launcher INTEGRATION PREVIEW');
  assert.equal(configureUserData(app, io), directory);
  assert.deepEqual(calls, [['mkdir', directory, { recursive: true }], ['set', 'userData', directory]]);
});
test('directory failure prevents setting an invalid path', () => {
  let set = false;
  assert.throws(() => configureUserData({ getPath: () => '/profile', setPath: () => { set = true; } },
    { mkdirSync: () => { throw Error('denied'); } }));
  assert.equal(set, false);
});
test('window fits common work areas and preserves maximum size', () => {
  assert.deepEqual(fitWindow({ width: 1920, height: 1040 }), { width: 1440, height: 810, minWidth: 1000, minHeight: 650 });
  assert.deepEqual(fitWindow({ width: 1366, height: 728 }), { width: 1342, height: 704, minWidth: 1000, minHeight: 650 });
  const small = fitWindow({ width: 800, height: 560 });
  assert.equal(small.width, 776); assert.equal(small.minWidth, 776);
  assert.equal(small.height, 536); assert.equal(small.minHeight, 536);
});
