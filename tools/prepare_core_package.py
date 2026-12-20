"""Offline internal release preparation. Requires cryptography + supplied CORE 0.5.7 source.
No private key is shipped. Run on an isolated, trusted signing machine, after Win32 native smoke.
PE sanity checks do NOT substitute for the Win32 native smoke or GTA acceptance.
"""
import argparse,hashlib,json,sys
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

def canonical(obj):return json.dumps(obj,separators=(',',':'),ensure_ascii=False).encode('utf-8')
def digest(b):return hashlib.sha256(b).hexdigest()
def main():
 p=argparse.ArgumentParser();p.add_argument('--core-source',type=Path,required=True);p.add_argument('--dll',type=Path,required=True);p.add_argument('--key',type=Path,required=True,help='External Ed25519 PEM, never distribute');p.add_argument('--output',type=Path,required=True);p.add_argument('--protocol',type=int,required=True);p.add_argument('--assets',type=int,required=True);p.add_argument('--build',type=int,required=True);p.add_argument('--channel',choices=['internal','test'],default='internal');a=p.parse_args()
 if not all(1<=x<=0xffffffff for x in (a.protocol,a.assets,a.build)):p.error('versions must be positive uint32')
 sys.path.insert(0,str((a.core_source/'launcher').resolve()));from bridge_preflight import preflight,check_pe32_dll
 check_pe32_dll(a.dll);dll=a.dll.read_bytes()
 if not 0<len(dll)<=32*1024*1024:raise ValueError('DLL size')
 key=serialization.load_pem_private_key(a.key.read_bytes(),password=None)
 if not isinstance(key,Ed25519PrivateKey):raise ValueError('expected Ed25519 key')
 pub=key.public_key().public_bytes(serialization.Encoding.Raw,serialization.PublicFormat.Raw)
 meta=canonical(dict(abi=1,core_api=3,bridge_build=507,release_build=a.build,arch='win-x86'))
 content={'core/bridge.json':meta,'core/buldej_bridge.dll':dll};raw=canonical(dict(schema=1,build=a.build,protocol=a.protocol,assets=a.assets,channel=a.channel,files=[dict(path=n,bytes=len(b),sha256=digest(b)) for n,b in content.items()]));sig=key.sign(raw)
 a.output.mkdir(mode=0o700,parents=False,exist_ok=False);stage=a.output/'incoming-core';(stage/'core').mkdir(parents=True)
 for n,b in content.items():(stage/n).write_bytes(b)
 preflight(stage,raw,sig,pub,protocol=a.protocol,assets=a.assets,min_build=a.build,max_build=a.build,channel=a.channel)
 (stage/'manifest.json').write_bytes(raw);(stage/'manifest.sig').write_bytes(sig)
 (a.output/'core-policy.json').write_bytes(canonical(dict(enabled=True,publicKeyHex=pub.hex(),protocol=a.protocol,assets=a.assets,releaseBuild=a.build,channel=a.channel)))
 print('Internal signed package and public policy created; no execution or deployment.')
if __name__=='__main__':main()
