# AI Plans

Static site for public AI plan-access evidence. This repository holds the Pages site and the committed structured data. Collection scripts and later service code live in [TiantianFlow/ai-plans-index](https://github.com/TiantianFlow/ai-plans-index).

The site only reads public JSON committed here. Builds do not use an online account, Magpie, or live search.

## Data format

Public data is **JSON**. The site reads the same document shape that `ai-plans-index` exports.

The file is one object:

```json
{
  "format": "ai-plans-index",
  "format_version": 1,
  "fixture": false,
  "products": [],
  "models": [],
  "plan_versions": [],
  "features": [],
  "evidence": []
}
```

When the dataset is a test fixture, `fixture` is `true` and `notice` may mark it as test data.

| Field | Contents |
| --- | --- |
| `products` | Product name and channels: `web`, `member_coding`, or `paid_api` |
| `models` | Stable model ID, vendor, display name, optional aliases and platform model ID |
| `plan_versions` | Plan generation, tier, availability, optional price |
| `features` | Capabilities kept separate from model access |
| `evidence` | Source type, result, checked time, source, plan target |

IDs are lowercase slugs and must be unique across the document, including channel IDs. Price is only an attribute. Same-price plans from different generations need different IDs.

Evidence plan targeting is one of:

- `plan_version`: a specific plan version ID
- `tier_scope`: `"all"` when the source applies to every known tier
- `tier_scope`: `"unknown"` when the tier is not known

`tier_scope: "unknown"` matches no plan. Unknown is not the same as all tiers.

Evidence `checked_on` is `YYYY-MM-DD` or an RFC 3339 timestamp with a timezone. A confirmed result is any result other than `untested`, `unconfirmed`, and `unknown`. Confirmed records need `source_url` or `source_record_id`.

Production data lives in `data/public-data.json`. Until verified production records are added, that file stays empty and the default build reads `fixtures/demo/public-data.json`. Those fixture records are **test data**, not verified Kimi facts.

Invalid example used by validation:

```bash
npm run validate -- fixtures/invalid-missing-source
```

## Requirements

- Node.js 20 or newer
- npm

## Install

```bash
npm ci
```

If `package-lock.json` is missing, use `npm install`.

## Validate

```bash
npm run validate
```

Validate a specific file or directory:

```bash
npm run validate -- data
AI_PLANS_DATA=data npm run validate
```

Validation fails on duplicate IDs, broken references, unreadable times, sensitive fields, and confirmed records with no source. The error names the file.

## Test

```bash
npm test
```

## Build

```bash
npm run build
```

This validates the selected dataset, then writes static HTML to `dist/`.

To build the empty production dataset:

```bash
AI_PLANS_DATA=data npm run build
```

## Preview

```bash
npm run preview
```

Then open the printed local URL. Preview serves the last build.

For a GitHub Pages project subpath, set `BASE_PATH` before build, for example `BASE_PATH=/ai-plans/`.

## Deploy

The build output in `dist/` is static and can be published to GitHub Pages or any static host. This task does not turn Pages on.
