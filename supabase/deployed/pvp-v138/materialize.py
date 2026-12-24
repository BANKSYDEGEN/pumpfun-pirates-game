#!/usr/bin/env python3
"""Reconstruct exact v138 pvp deploy SOURCE only; no network, no deployment."""
import hashlib,json,pathlib,sys
base=pathlib.Path(__file__).resolve().parent
if len(sys.argv)!=3: raise SystemExit("Usage: materialize.py PINNED_CHECKOUT/supabase/functions/pvp NEW_EMPTY_OUTPUT/pvp")
src=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2])
if out.exists():raise SystemExit("Destination must not exist; no overwrite allowed.")
manifest=json.loads((base/'source-sha256.json').read_text())
assert len(manifest)==35
files={}
for name,h in manifest.items():
    override=base/'overrides'/name
    f=override if override.exists() else src/name
    if not f.is_file():raise SystemExit(f"Missing pinned source: {name}")
    blob=f.read_bytes()
    if hashlib.sha256(blob).hexdigest()!=h:raise SystemExit(f"Source hash mismatch: {name}, need verified v138 base.")
    files[name]=blob
out.mkdir(parents=True)
for name,blob in files.items():(out/name).write_bytes(blob)
print("35/35 exact v138 source streams verified; source-only materialized. No deployment performed.")
