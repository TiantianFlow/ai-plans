# Updating this site repository

This repository is the static site. It stores public JSON and renders HTML. It does not collect sources, run Magpie, or search the live web at build time.

Collection scripts and later service code belong in [TiantianFlow/ai-plans-index](https://github.com/TiantianFlow/ai-plans-index). After those scripts export JSON, a maintainer reviews the diff and commits it here.

## Where data lives

- Production dataset: `data/public-data.json`
- Test fixtures: `fixtures/` (never copy fixture rows into `data/`)
- Format: JSON, same shape as the index export, documented in `README.md`

`data/public-data.json` is the published production export copied from `ai-plans-index`. The default build reads that committed file. Do not invent plan tiers. When a published row has no `plan_version` and `tier_scope` is `"unknown"`, keep that unknown state. Do not invent quota amounts. When a plan has no quota record, leave that allowance unrecorded.

## How to append a record

1. Reuse existing product, channel, model, plan-version, and feature IDs. Add a new plan version when the generation or entitlements change. Same-price old and new plans keep different IDs.
2. Keep model access and independent features as separate evidence rows.
3. Append evidence. Do not overwrite an older conclusion. Point `corrects` at the earlier evidence ID when a later record replaces it.
4. Record `source_type`, `result`, `checked_on`, and a source for every confirmed result. Keep date-only values as dates. Precise times need a timezone.
5. Leave unknown fields unknown. Set `tier_scope` to `"unknown"` rather than matching every plan. Use `tier_scope: "all"` only when a source says the claim applies to every tier.

## Conflicts

If two sources disagree, keep both evidence rows. Do not merge them into one result. A catalog listing is not proof of successful use. One account failure is not a whole-tier result.

## Verify an update

```bash
npm ci
npm run validate
npm test
npm run build
npm run preview
```

`npm run validate` must pass. Errors name the file. Confirmed records with no source, duplicate IDs, and broken references are rejected.

Then preview the page and check that each changed row still shows its source and checked date.

## What this repo must not contain

- Offline collection agents or scraping scripts
- Raw logs, API keys, cookies, account IDs, or session IDs
- Fixture rows presented as verified production facts
