# Production data

`public-data.json` is the public dataset the site reads. It uses the same JSON shape as the `ai-plans-index` export.

This file is the published production export copied into this repository. The static build reads the committed file. It does not fetch a live URL at build time.

Test fixtures live in `fixtures/` and must stay out of this directory.

Evidence currently published with `tier_scope: "unknown"` and no `plan_version` stays unknown on the page. Unknown scope does not match every plan.
