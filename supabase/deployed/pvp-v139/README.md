# pvp Edge v139 — deployed 2026-12-24

The official existing Supabase pvp function is ACTIVE v139 with unchanged JWT configuration and 35/35 exact files verified against the deployed service. Deployment bundle SHA-256 reported by Supabase: `b59431c7965ddf8e34235bbde8e6d27f666541eab8b790a64d2ac79cdff9d4ef`. No database migrations or profile writes were performed.

Only `admin.ts` changed: the already-public, uncached `admin_world_get` handles the world read before resolving caller identity. All other actions use the original identity and owner gates. The public output and freshness, error behavior and terrain CAS write paths are unchanged.

## Source reconstruction

1. Materialize exact v138 using `../pvp-v138/materialize.py` and its documented pinned base checkout. Validate the 35 SHA-256 fingerprints.
2. Run `python supabase/deployed/pvp-v139/materialize.py PATH_TO_VERIFIED_V138/pvp NEW_EMPTY_OUTPUT/pvp`.
3. The script verifies all v138 inputs and all v139 output files. It does not deploy, authenticate, or modify a database. The patch is also included for review. Restore v138 code using the v138 materializer if a code-only rollback is needed; keep its existing migrations and receipts.

Exact original admin.ts SHA-256: `012545909f5f387cf108133607d80f9906fba335b4283d65f18a32682bc7ae6b`. New SHA-256: `8b344c9fec879c4bf7e5866f7f114cdc4364b51763085109f521aff80c0c6cc6`.

## Verified evidence

- Actual native PostgreSQL and exact Edge handler tests: 11 identity forms, transient auth/error and missing row cases, all 16 other admin actions and 14 owner gates, actual signed-owner density write and concurrent terrain CAS, five grouped checks all passing.
- 140 local device polls: 140 identity RPCs removed; 140 signed-wallet polls: 140 identity RPCs and 140 session reads removed. Terrain reads and Edge invocation count unchanged. Timings are local fixtures, not a production latency guarantee.
- Hosted read-only anonymous and malformed dummy-token public polls both returned HTTP 200, correct capability fields and world object. Deployed file contents retrieved through official API matched all 35 candidate paths.
