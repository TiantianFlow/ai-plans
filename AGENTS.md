# Updating this site repository

This repository is the static site. It stores public JSON and renders HTML. It does not collect sources, run Magpie, or search the live web at build time.

Collection scripts and later service code belong in [TiantianFlow/ai-plans-index](https://github.com/TiantianFlow/ai-plans-index). After those scripts export JSON, a maintainer reviews the diff and commits it here.

## Where data lives

- Production dataset: `data/public-data.json`
- Prices, allowances, tiers, tracked models, price ranges and speed: `data/site/`, edited by hand from official pages. See `data/site/README.md`
- Test fixtures: `fixtures/` (never copy fixture rows into `data/`)
- Format: JSON, same shape as the index export, documented in `README.md`

`data/public-data.json` is the published production export copied from `ai-plans-index`. The default build reads that committed file. Do not invent plan tiers. When a published row has no `plan_version` and `tier_scope` is `"unknown"`, keep that unknown state. Do not invent quota amounts. When a plan has no quota record, leave that allowance unrecorded.

## No hand-written conclusions

Pages never say in fixed text which plan is good value, how many plans have a model, or how something changed. `src/lib/site/compute.ts` works all of that out at build time. The reason: data changes, and a hand-written sentence gets forgotten and misleads readers. Text on a page may explain how a number is worked out or read. If a sentence that depends on data must be written by hand, updating it becomes a step in the `ai-plans-index` skill.

Where a value is not published or recorded, leave it out of the data. The page then says there is no data yet. Never fill in a sample.

Marks for a single day come only from scheduled tests (`source_record_id` starting `probe-`). Other calls only give a "by" date.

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
