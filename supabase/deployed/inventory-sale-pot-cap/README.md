# Inventory sale and positive marketplace proceeds capacity guard

Applied migration `20261228065441_inventory_sale_and_pot_full_credit_guard.sql` to production; readback matched exact native-tested definitions. No Edge change, account enrollment, prices, grants, or production test payments. Sale returns `balance cap` rather than losing the item or map; `save unavailable` also rolls back the whole sale. Positive ordinary pot pays only the portion that fits and preserves remaining proceeds for future collection. Negative admin adjustments and the owner's existing lane are unchanged.

Existing ordinary account and wallet success receipts retain their shape; the current UI does not show the remaining marketplace pot balance. The v1306 UI adds a truthful sale refusal message. Existing rates and quota are unchanged. Service-only function ACLs and `SECURITY DEFINER` settings remain unchanged.

Readback: sell body `ab95ed498bc91a073013338fd26166c0`, definition `d3e0c0db425fd6152aafe759e41e3858`; pot body `4519a81df89b9a303d17eb985919e77a`, definition `50f3c678ff419cee22d0dccc87faf59a`. Rollback script is guarded against unexpected function versions; restoring the original would restore the known loss condition, so do not use for a routine rollback.
