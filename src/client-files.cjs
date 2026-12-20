'use strict';
const fs = require('node:fs/promises');
const {createReadStream, createWriteStream, constants} = require('node:fs');
const path = require('node:path'), crypto = require('node:crypto');
const {Readable, Transform} = require('node:stream');
const {pipeline} = require('node:stream/promises');
const config = require('../server-config.json');
const MAX = 1024 * 1024 * 1024;
function validate(m) {
  if (!m || m.schema !== 1 || typeof m.version !== 'string' || !Array.isArray(m.files) ||
      !m.files.length || m.files.length > 2000) throw Error('Некорректный манифест ресурсов.');
  const seen = new Set();
  let total = 0;
  for (const f of m.files) {
    if (!f || typeof f.path !== 'string' || f.path.length > 220 ||
        !f.path.toLowerCase().startsWith('buldej/') ||
        !f.path.split('/').every(p => /^[a-zA-Z0-9_. -]+$/.test(p) && !p.startsWith('.') &&
          !/[. ]$/.test(p) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)) ||
        typeof f.asset !== 'string' || !/^[-a-zA-Z0-9_][-.a-zA-Z0-9_]*$/.test(f.asset) ||
        !Number.isSafeInteger(f.size) || f.size < 0 || f.size > MAX ||
        typeof f.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(f.sha256) || seen.has(f.path.toLowerCase())) {
      throw Error('Недопустимая запись манифеста.');
    }
    seen.add(f.path.toLowerCase()); total += f.size;
    if (total > 4 * MAX) throw Error('Слишком большой пакет.');
  }
  return m;
}
function source(base, key) {
  if (!base || !key) throw Error('Источник подписанных ресурсов BULDEJ ещё не настроен.');
  const url = new URL(base);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !url.pathname.endsWith('/'))
    throw Error('Источник ресурсов должен быть HTTPS-каталогом.');
  const publicKey = crypto.createPublicKey(key);
  if (publicKey.asymmetricKeyType !== 'ed25519') throw Error('Требуется открытый ключ Ed25519.');
  return {base:url.href, key:publicKey};
}
async function readLimited(response, limit) {
  if (!response.ok || !response.body) throw Error('Не удалось загрузить манифест ресурсов.');
  const chunks = []; let length = 0;
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > limit) throw Error('Превышен размер манифеста.');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
async function manifest(get = fetch, settings = config) {
  const {base, key} = source(settings.clientBaseUrl, settings.clientPublicKey);
  const options = {signal:AbortSignal.timeout(30000), redirect:'error'};
  const bytes = await readLimited(await get(base+'client-manifest.json',options),1024*1024);
  const signature = await readLimited(await get(base+'client-manifest.sig',options),128);
  if (!crypto.verify(null,bytes,key,signature)) throw Error('Подпись манифеста не совпадает.');
  return validate(JSON.parse(bytes.toString('utf8')));
}
async function target(root, rel) {
  let current = root;
  for (const part of rel.split('/')) {
    current = path.join(current,part);
    try { if ((await fs.lstat(current)).isSymbolicLink()) throw Error('Ссылки в папке ресурсов запрещены.'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return current;
}
async function matches(file, item) {
  try {
    const stat = await fs.stat(file);
    if (!stat.isFile() || stat.size !== item.size) return false;
    const hash = crypto.createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest('hex') === item.sha256;
  } catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
async function sync(root, m, repair, report = () => {}, get = fetch, settings = config) {
  validate(m);
  root = await fs.realpath(root);
  const missing = [];
  for (const item of m.files) if (!await matches(await target(root,item.path),item)) missing.push(item);
  const total = missing.reduce((sum,item) => sum+item.size,0);
  let done = 0;
  report({phase:'checked',total,done,count:missing.length});
  if (repair && missing.length) {
    const {base} = source(settings.clientBaseUrl,settings.clientPublicKey);
    for (const item of missing) {
      const dest = await target(root,item.path);
      await fs.mkdir(path.dirname(dest),{recursive:true});
      await target(root,item.path);
      const tmp = dest+'.buldej-'+crypto.randomUUID()+'.tmp';
      const hash = crypto.createHash('sha256'); let length = 0;
      try {
        const response = await get(base+encodeURIComponent(item.asset),{signal:AbortSignal.timeout(600000)});
        if (!response.ok || !response.body || (response.url && !response.url.startsWith('https://')))
          throw Error('Ошибка загрузки ресурсов.');
        await pipeline(Readable.fromWeb(response.body),new Transform({
          transform(chunk,_,callback) {
            length += chunk.length;
            if (length > item.size) return callback(Error('Размер файла превышен.'));
            hash.update(chunk); report({phase:'downloading',total,done:done+length,file:item.path});
            callback(null,chunk);
          }
        }),createWriteStream(tmp,{flags:'wx'}));
        if (length !== item.size || hash.digest('hex') !== item.sha256) throw Error('Контрольная сумма не совпадает.');
        await target(root,item.path);
        try {
          if (!(await fs.lstat(dest)).isFile()) throw Error('Целевой путь не является файлом.');
          await fs.copyFile(dest,dest+'.buldej-'+crypto.randomUUID()+'.bak',constants.COPYFILE_EXCL);
        } catch (error) { if (error.code !== 'ENOENT') throw error; }
        await fs.rename(tmp,dest); done += length;
      } finally { await fs.rm(tmp,{force:true}); }
    }
  }
  return {version:m.version,missing:repair?0:missing.length,total,done};
}
module.exports = {validate, source, manifest, sync};
