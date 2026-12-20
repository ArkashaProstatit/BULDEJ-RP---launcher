'use strict';
// The unsigned NSIS uninstaller can be extracted without Wine on Linux.
const fs = require('node:fs');
const path = require('node:path');
if (process.platform === 'linux') {
  const version = require('app-builder-lib/package.json').version;
  if (version !== '26.18.1') throw Error('Unsupported electron-builder version');
  const target = path.join(path.dirname(require.resolve('app-builder-lib/package.json')), 'out/targets/nsis/NsisTarget.js');
  const original = 'await wineVm.exec(installerPath, [], { env: { __COMPAT_LAYER: "RunAsInvoker" } });';
  const replacement = 'await nsisUtil_1.UninstallerReader.exec(installerPath, uninstallerPath);';
  const source = fs.readFileSync(target, 'utf8');
  if (!source.includes(original) && !source.includes(replacement)) throw Error('Unexpected NSIS implementation');
  if (source.includes(original)) {
    if (source.split(original).length !== 2) throw Error('Unexpected NSIS implementation');
    fs.writeFileSync(target, source.replace(original, replacement));
  }
}
