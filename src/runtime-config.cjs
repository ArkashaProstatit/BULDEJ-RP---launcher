'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Electron requires the directory to exist before app.setPath().
function configureUserData(app, io = fs) {
  const directory = path.join(app.getPath('appData'), 'BULDEJ Launcher INTEGRATION PREVIEW');
  io.mkdirSync(directory, { recursive: true });
  app.setPath('userData', directory);
  return directory;
}

function fitWindow(area) {
  const width = Math.min(1440, Math.max(320, Math.floor(area.width) - 24));
  const height = Math.min(810, Math.max(240, Math.floor(area.height) - 24));
  return {
    width, height,
    minWidth: Math.min(1000, width),
    minHeight: Math.min(650, height)
  };
}

module.exports = { configureUserData, fitWindow };
