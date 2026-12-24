# pvp Edge v140 — deployed 2026-12-24

User approved the additive read-only migration and matching Edge update. Official Supabase migration `20261224084845_world_state_read_projection.sql` was applied and verified. Existing pvp Edge ACTIVE v140, unchanged JWT configuration, 35/35 deployed source files exactly matched. Supabase deployment SHA-256 `07c17ba1e9547fac67f4a3c5239d4e1eb56aebe24d7836e9ace7378ac2bddd88`.

The migration creates one STABLE SECURITY INVOKER server-only read function. It projects keys beginning with ! in original JSONB order and returns the same-row timestamp, leaving the existing JavaScript worldOf allowlist authoritative. The current public world route uses it, falling back to the old full read solely for a missing-function PGRST202. All writers, existing player and terrain data, access policies, authorization, and owner CAS remain unchanged. No additional requests or caches.

## Source reconstruction

1. Materialize exact v139 via `../pvp-v139/materialize.py` and its pinned v138 base.
2. Run `python supabase/deployed/pvp-v140/materialize.py VERIFIED_V139/pvp NEW_EMPTY_OUTPUT/pvp`. All 35 input and output streams are hash checked. The materializer applies only the narrow public-read patch to the verified v139 source; it does not duplicate the full admin implementation in this archive or deploy.
3. Exact applied SQL appears in `supabase/migrations/20261224084845_world_state_read_projection.sql`. For code rollback, restore exact v139 first (it ignores the additive function); do not remove the live function while any v140 code may still call it.

## Verified evidence

- Nine native test groups passed: 11 identity forms, 16 other action gates, service-only RPC, same snapshot and timestamp, deterministic collider order, concurrent CAS, missing/malformed rows, exact compatibility fallback and all unrelated authorization.
- Hosted catalog: STABLE, non-definer, fixed empty search_path, service_role execute true, public/anon/authenticated execute false. One actual island projection row, its values and updated_at match exact prior source. Actual logical DB→Edge bytes 19,411→248 (98.72% less on this row). Internal payload only, not billed egress or Edge invocation savings.
- Hosted anonymous/dummy invalid-token reads HTTP200; two PostgREST RPC calls observed in aggregate pg_stat_statements, so the projected route was actually used. No player/terrain records changed.
- Synthetic 455-key and 600-collider benchmarks retained in the verified test evidence. The worst-case projection adds serialization CPU/wall time; no blanket production latency/CPU claim.
