#!/usr/bin/env python3
"""Reconstruct exact v139 pvp deploy source from a verified v138 materialization; never deploy."""
import hashlib,json,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
if len(sys.argv)!=3: raise SystemExit('Usage: materialize.py VERIFIED_V138/pvp NEW_EMPTY_OUTPUT/pvp')
src=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2])
if out.exists():raise SystemExit('Destination must not exist.')
base=json.loads((here/'base-sha256.json').read_text());new=json.loads((here/'source-sha256.json').read_text())
if set(base)!=set(new) or len(base)!=35:raise SystemExit('Unexpected file set.')
files={}
for name,h in base.items():
 raw=(src/name).read_bytes()
 if hashlib.sha256(raw).hexdigest()!=h:raise SystemExit('Unverified v138 source: '+name)
 override=here/'overrides'/name
 raw=override.read_bytes() if override.exists() else raw
 if hashlib.sha256(raw).hexdigest()!=new[name]:raise SystemExit('Invalid v139 source: '+name)
 files[name]=raw
out.mkdir(parents=True)
for name,raw in files.items():(out/name).write_bytes(raw)
print('35/35 exact v139 source streams verified; no deployment performed.')
