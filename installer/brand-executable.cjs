'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ResEdit = require('resedit');

function resourceSnapshot(entries, type) {
  return entries.filter(entry => entry.type === type)
    .map(entry => [String(entry.id), entry.lang, Buffer.from(entry.bin).toString('hex')])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

function brandExecutable(input, icon, version) {
  const executable = ResEdit.NtExecutable.from(input);
  const resources = ResEdit.NtExecutableResource.from(executable);
  const integrity = JSON.stringify(resourceSnapshot(resources.entries, 'INTEGRITY'));
  if (integrity === '[]') throw new Error('Electron ASAR integrity resource is missing');
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(resources.entries);
  if (!groups.length) throw new Error('Application icon group is missing');
  const icons = ResEdit.Data.IconFile.from(icon).icons.map(item => item.data);
  if (!icons.length) throw new Error('Brand icon is empty');
  for (const group of groups) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group.id, group.lang, icons);
  }
  const versions = ResEdit.Resource.VersionInfo.fromEntries(resources.entries);
  const [major, minor, patch] = version.split('.').map(Number);
  for (const info of versions) {
    const languages = info.getAllLanguagesForStringValues();
    for (const language of languages) {
      info.setFileVersion(major, minor, patch, 0, language.lang);
      info.setProductVersion(major, minor, patch, 0, language.lang);
      info.setStringValues(language, {
        FileDescription: 'BULDEJ ROLE PLAY',
        ProductName: 'BULDEJ ROLE PLAY',
        CompanyName: 'BULDEJ ROLE PLAY',
        OriginalFilename: 'BULDEJ ROLE PLAY.exe'
      });
    }
    info.outputToResourceEntries(resources.entries);
  }
  resources.outputResource(executable);
  const result = Buffer.from(executable.generate());
  const verified = ResEdit.NtExecutableResource.from(ResEdit.NtExecutable.from(result));
  if (JSON.stringify(resourceSnapshot(verified.entries, 'INTEGRITY')) !== integrity) {
    throw new Error('Electron ASAR integrity resource changed');
  }
  return result;
}

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const executablePath = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.exe');
  const iconPath = path.join(context.packager.projectDir, 'assets', 'icon.ico');
  const result = brandExecutable(fs.readFileSync(executablePath), fs.readFileSync(iconPath), context.packager.appInfo.version);
  const temporaryPath = executablePath + '.branded-tmp';
  try {
    fs.writeFileSync(temporaryPath, result);
    fs.renameSync(temporaryPath, executablePath);
  } finally {
    if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
  }
};
module.exports.brandExecutable = brandExecutable;
