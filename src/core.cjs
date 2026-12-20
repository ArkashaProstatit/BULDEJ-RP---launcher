'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const dgram = require('node:dgram');
const net = require('node:net');
const config = require('../server-config.json');

function validateEndpoint(host, port) {
  if (!net.isIPv4(host) || !Number.isInteger(port) || port < 1 || port > 65535 ||
      host === '0.0.0.0' || host === '255.255.255.255' || Number(host.split('.')[0]) >= 224) {
    throw Error('Некорректный адрес сервера.');
  }
  return {host, port};
}
const {host: HOST, port: PORT} = validateEndpoint(config.host, config.port);
const validNick = n => typeof n === 'string' && /^[A-Za-z][A-Za-z0-9]{0,11}_[A-Za-z][A-Za-z0-9]{0,11}$/.test(n) && n.length <= 24;
async function inspect(dir) {
  if (typeof dir !== 'string' || !path.isAbsolute(dir)) return {gta:false, samp:false};
  const has = async f => fs.stat(path.join(dir, f)).then(s => s.isFile()).catch(() => false);
  return {gta:await has('gta_sa.exe'), samp:await has('samp.exe')};
}
function query(host = HOST, port = PORT, timeout = 2200) {
  validateEndpoint(host, port);
  const address = host + ':' + port;
  return new Promise(resolve => {
    const socket = dgram.createSocket('udp4');
    let done = false;
    const finish = result => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { socket.close(); } catch {}
      resolve({address, ...result});
    };
    const packet = Buffer.alloc(11);
    packet.write('SAMP');
    host.split('.').forEach((octet, i) => packet[4+i] = Number(octet));
    packet.writeUInt16LE(port, 8);
    packet[10] = 105;
    const start = Date.now();
    const timer = setTimeout(() => finish({online:false}), timeout);
    socket.on('error', () => finish({online:false}));
    socket.on('message', (b, r) => {
      if (r.address !== host || r.port !== port || b.length < 16 || !b.subarray(0,11).equals(packet)) return;
      const players = b.readUInt16LE(12), max = b.readUInt16LE(14);
      if (players > max) return;
      finish({online:true, players, max, ping:Date.now()-start, password:!!b[11]});
    });
    socket.send(packet, port, host, err => { if (err) finish({online:false}); });
  });
}
module.exports = {HOST, PORT, validNick, inspect, query, validateEndpoint};
