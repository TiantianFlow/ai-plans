# Production data

`site/` holds what official pages say: prices, allowances, tiers and tracked models. It is edited by hand and kept apart because an export replaces `public-data.json` whole. See [`site/README.md`](site/README.md).

`public-data.json` is the public dataset the site reads. It uses the same JSON shape as the `ai-plans-index` export.

This file is the published production export copied into this repository. The static build reads the committed file. It does not fetch a live URL at build time.

Test fixtures live in `fixtures/` and must stay out of this directory.

Evidence currently published with `tier_scope: "unknown"` and no `plan_version` stays unknown on the page. Unknown scope does not match every plan.

Model `display_name` values use the canonical spelling shown on the page. Original spellings stay in `aliases` so evidence that named an older spelling still resolves to the same model ID.

Quota records, when present, live in the optional `quotas` array. Each record names one `plan_version` and carries amount, unit, window, source, and `observed_on`. Omit `amount` when it is unknown. Current production data has no collected quota, so the lookup page says the allowance is not recorded.
