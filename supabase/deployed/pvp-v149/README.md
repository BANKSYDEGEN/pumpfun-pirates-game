# pvp Edge v149 — direct island objective receipts

Exact deployed bundle: `20cb86e3b34e1cdc8910b0c416cddcb856f0f1c1658c848706f247e0533286d1`. Source readback matched all 38 runtime files. Existing v148 custom authentication and verify_jwt=false unchanged. Only the additive direct receipt state/route dispatch and objectiveDirect.ts changed; ordinary logged-in account payout paths, other actions and rates are unchanged.

Migration `20261228062052_island_objective_direct_v1_receipts.sql` applied default OFF, with service-only function/table access and RLS; existing crate and Horde RPCs unchanged. Activate only after the compatible v1305 client officially deploys. Pause by setting the flag OFF; never delete paid receipts or disable existing receipt-only recovery. No synthetic production reward was issued.

Qualified on native PostgreSQL and actual request handler including exact existing daily caps, order/cooldown, identity contention, same-operation replay, four direct save identity types, lost response and reload. Local native Chromium desktop guest/wallet/owner crate and mobile guest Horde completed with exact single credits and persisted progress; not a physical-device or hosted gameplay certificate.
