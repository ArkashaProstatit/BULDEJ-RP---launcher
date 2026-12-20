'use strict';
// Run with Electron, using an isolated temporary profile.
// BULDEJ_SMOKE_APP_ROOT can point to a packaged resources/app.asar.
// The optional lock bypass is for restricted CI environments only.
const { app } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'buldej-electron-smoke-'));
app.setPath('appData', profile);
if (process.env.BULDEJ_SMOKE_SKIP_SINGLE_INSTANCE === '1') {
  app.requestSingleInstanceLock = () => true;
}
const root = process.env.BULDEJ_SMOKE_APP_ROOT || path.resolve(__dirname, '..');
const timeout = setTimeout(() => {
  console.error('Electron smoke timed out');
  app.exit(1);
}, 20000);
app.on('browser-window-created', (_, window) => {
  window.webContents.once('did-fail-load', (_, code, description) => {
    console.error('Page load failed', code, description);
    clearTimeout(timeout);
    app.exit(1);
  });
  window.webContents.once('did-finish-load', async () => {
    try {
      const result = await window.webContents.executeJavaScript(`(async () => {
        const api = window.buldejPlayer;
        if (!api) throw Error('Preload unavailable');
        await api.saveSettings('high');
        const saved = await api.loadSettings();
        let rejected = false;
        try { await api.saveSettings('invalid'); } catch { rejected = true; }
        const verified = await api.verify();
        document.getElementById('settings-button').click();
        const settingsVisible = !document.getElementById('settings').hidden;
        return { profile: saved.profile, rejected, verified, settingsVisible, title: document.title };
      })()`);
      if (result.profile !== 'high' || !result.rejected ||
          !['unconfigured', 'missing', 'installed', 'verified'].includes(result.verified) ||
          !result.settingsVisible || result.title !== 'BULDEJ ROLE PLAY') {
        throw Error('Unexpected result ' + JSON.stringify(result));
      }
      console.log('Electron smoke PASS', JSON.stringify(result));
      clearTimeout(timeout);
      app.exit(0);
    } catch (error) {
      console.error(error);
      clearTimeout(timeout);
      app.exit(1);
    }
  });
});
app.on('will-quit', () => {
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch {}
});
require(path.join(root, 'src/main.cjs'));
