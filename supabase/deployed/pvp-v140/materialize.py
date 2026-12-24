#!/usr/bin/env python3
"""Reconstruct exact v140 from verified v139 and the narrow public-read patch."""
import hashlib,json,pathlib,subprocess,sys
here=pathlib.Path(__file__).resolve().parent
if len(sys.argv)!=3:raise SystemExit('Usage: materialize.py VERIFIED_V139/pvp NEW_EMPTY_OUTPUT/pvp')
src=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2])
if out.exists():raise SystemExit('Destination must not exist.')
base=json.loads((here/'base-sha256.json').read_text());new=json.loads((here/'source-sha256.json').read_text())
if set(base)!=set(new) or len(base)!=35:raise SystemExit('Unexpected file set.')
files={}
for name,h in base.items():
 raw=(src/name).read_bytes()
 if hashlib.sha256(raw).hexdigest()!=h:raise SystemExit('Unverified v139 source: '+name)
 files[name]=raw
out.mkdir(parents=True)
for name,raw in files.items():(out/name).write_bytes(raw)
subprocess.run(['patch','--batch','--fuzz=0','-p2','-i',str(here/'v139-to-v140.patch')],cwd=out,check=True)
for name,h in new.items():
 if hashlib.sha256((out/name).read_bytes()).hexdigest()!=h:raise SystemExit('Invalid v140 source: '+name)
print('35/35 exact v140 source streams verified; no deployment performed.')
