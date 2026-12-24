#!/usr/bin/env python3
"""Source-only verifier: use a pinned local checkout; never deploy."""
import pathlib,tempfile,subprocess,sys,hashlib,json,shutil
base=pathlib.Path(__file__).resolve().parent
source=pathlib.Path(sys.argv[1])
def verify(src,out,ok=True):
 r=subprocess.run([sys.executable,str(base/'materialize.py'),str(src),str(out)],capture_output=True,text=True)
 assert (r.returncode==0)==ok,r.stdout+r.stderr
manifest=json.loads((base/'source-sha256.json').read_text())
with tempfile.TemporaryDirectory(prefix='pfp-mat-test-') as tmp:
 d=pathlib.Path(tmp);dest=d/'exact'
 verify(source,dest)
 assert set(f.name for f in dest.iterdir())==set(manifest)
 for n,h in manifest.items():assert hashlib.sha256((dest/n).read_bytes()).hexdigest()==h
 print('PASS exact 35 streams and no draft modules')
 verify(source,dest,False)
 print('PASS existing output refused')
 src=d/'bad';src.mkdir()
 for n in manifest:
  if not (base/'overrides'/n).exists():shutil.copyfile(source/n,src/n)
 key=next(n for n in manifest if not (base/'overrides'/n).exists())
 (src/key).write_bytes((src/key).read_bytes()+b'\n')
 verify(src,d/'wrong',False);assert not (d/'wrong').exists()
 print('PASS changed base fails before writing')
 (src/key).unlink();verify(src,d/'missing',False);assert not (d/'missing').exists()
 print('PASS missing base fails before writing')
