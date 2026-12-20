"""Lab-only end-to-end Python signer -> Python guard -> real Node installer. Fake PE never executes."""
import json,struct,subprocess,sys,tempfile
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
root=Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as t:
 p=Path(t);key=Ed25519PrivateKey.generate();(p/'key.pem').write_bytes(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()));b=bytearray(1024);b[:2]=b'MZ';struct.pack_into('<I',b,60,64);b[64:68]=b'PE\0\0';struct.pack_into('<HH',b,68,0x14c,1);struct.pack_into('<HHH',b,84,224,0x2002,0x10b);struct.pack_into('<II',b,144,8192,512);struct.pack_into('<IIII',b,320,512,4096,512,512);struct.pack_into('<I',b,348,0x60000020);(p/'fixture.dll').write_bytes(b)
 out=p/'package';subprocess.run([sys.executable,str(root/'tools/prepare_core_package.py'),'--core-source',sys.argv[1],'--dll',str(p/'fixture.dll'),'--key',str(p/'key.pem'),'--output',str(out),'--protocol','1','--assets','1','--build','18'],check=True)
 script="const {install}=require(process.argv[1]);const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const root=process.argv[2],policy=JSON.parse(fs.readFileSync(path.join(root,'core-policy.json')));(async()=>{assert.equal(await install(root,policy),'installed');assert.equal(await install(root,policy),'verified');fs.appendFileSync(path.join(root,'incoming-core/core/buldej_bridge.dll'),'tampered');await assert.rejects(install(root,policy));console.log('cross-language signer, installer, repeat and tamper: PASS')})().catch(e=>{console.error(e);process.exitCode=1});"
 subprocess.run(['node','-e',script,str(root/'src/core-install.cjs'),str(out)],check=True)
