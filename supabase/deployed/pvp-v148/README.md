# pvp Edge v148 — Gunsmith Parts v2
The 37 named runtime sources in `supabase/functions/pvp/` match this manifest, preserving the verified v147 starter mission and wardrobe/chest routes. The installed migration 20261228051602 creates a dormant three-mode contract; do not rerun it on the already migrated project.

The server validates current canonical identity, exact musket UUID/order and parts cost. The same committed order can be recovered without a second debit after network failure or pause. Legacy paid purchases stay in place while OFF and are refused only when the new contract is active or paused. Existing guns, attachments, equipped slot and provenance are preserved; ambiguous mixed-source stacks require reconciliation, never arbitrary re-assignment.

Enable only after the exact compatible Edge and Pages deployments are confirmed. To pause, use the mode update without deleting receipts or changing existing inventory. Prices are parts-only, with promotion and fitting costs distinct from basic level increments. No real player accounts were used by the test fixtures.

Official Supabase Edge148 bundle SHA-256: `02f49a0066f4e2dd8b7767e6eeed40bf955cba1607ccd6cf9ce6605dac0888b7`; 37/37 deployed sources read back byte-exact, custom identity/JWT setting unchanged.
