# AI Plans

Static site that shows which AI coding plan has which model, how much of each model a plan gives, and how that changes. English is at the root and Simplified Chinese is under `/zh/`.

This repository holds the Pages site and the committed structured data. Collection scripts and later service code live in [TiantianFlow/ai-plans-index](https://github.com/TiantianFlow/ai-plans-index).

The site only reads public JSON committed here. Builds do not fetch a live URL, use an online account, run Magpie, or search the live web.

## Pages

| Address | What it shows |
| --- | --- |
| `/` | The models we follow |
| `/models/<model>/` | Who has the model, by tier and by first or third party. Failed calls are not shown here |
| `/models/<model>/value/` | Plans ranked by how much of that model $1 buys, inside one price range |
| `/models/<model>/first-14-days/` | A punched card of the model's first 14 days |
| `/plans/` and `/plans/<plan>/` | A plan's models next to the best other plan at a similar price. A model with nothing to compare shows how much of it $1 buys. The other tiers of the same product are listed at the top, in the order of its file in `data/site/products/` |
| `/plans/<plan>/whole/` | The same, next to the other plan that holds the most among plans up to twice the price, with that plan's price |
| `/launches/` | Punched cards for recent launches |
| `/evidence/` | Every record in `public-data.json`, in English. This was the home page before, so old links to `/` with its filters (`q`, `product`, `result`, `entry`) are sent on here |

## Updating the data

Edit data files only. No page holds a sentence that says which plan is good, and nobody has to remember to change one. Rankings, multiples, changes, counts, late days and "Data updated" are all worked out when the site is built (`src/lib/site/compute.ts`).

The reason: data changes often, and a hand-written conclusion goes stale without anyone noticing. If a sentence that depends on data ever has to be written by hand, add updating it as a step in the `ai-plans-index` skill.

| To change | Edit |
| --- | --- |
| Test records | Replace `data/public-data.json` with a new `ai-plans-index` export |
| Prices, allowances, or which tier has a model | `data/site/products/<product>.json` |
| Which models have pages, their launch dates and spellings | `data/site/models.json` |
| Price range limits, and how expensive a plan the whole plan view compares with | `data/site/price-ranges.json` |
| Weekly speed readings | `data/site/speed.json` |

Prices and allowances live in `data/site/` because an export replaces `public-data.json` whole, and would delete them. [`data/site/README.md`](data/site/README.md) has the steps and every field.

After an edit, run `npm run validate`, `npm test` and `npm run build`.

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
  "evidence": [],
  "quotas": []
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
| `quotas` | Optional. Published or observed allowance for one plan version: amount, unit, window, source, and observed time |

IDs are lowercase slugs and must be unique across the document, including channel IDs. Price is only an attribute. Same-price plans from different generations need different IDs.

Evidence plan targeting is one of:

- `plan_version`: a specific plan version ID
- `tier_scope`: `"all"` when the source applies to every known tier
- `tier_scope`: `"unknown"` when the tier is not known

`tier_scope: "unknown"` matches no plan. Unknown is not the same as all tiers.

Evidence `checked_on` is `YYYY-MM-DD` or an RFC 3339 timestamp with a timezone. A confirmed result is any result other than `untested`, `unconfirmed`, and `unknown`. Confirmed records need `source_url` or `source_record_id`.

Production data lives in `data/public-data.json`. That file is the published export copied from `ai-plans-index`. The default validate, build, and preview all read this committed file, and `data/site/` beside it. The evidence page lists model, product or plan, tier or unknown, entry, result, source, and checked date. Model names use one canonical spelling: lowercase, hyphen-separated, version with a dot, family before version, for example `claude-sonnet-5.5`. Spelling variants of the same model share that name. Effort, size, and other distinct model names stay separate. Choose a model from the combo box, which lists canonical names and filters as you type. A choice also matches evidence that originally used an alias of that model. Filter by product, result, and entry.

The evidence page also lists plan quota from the committed JSON. When a plan has a quota record, the page shows the amount, unit, window, source, and observed time. When a plan has no quota record, the page says the allowance is not recorded. An omitted amount is shown as unknown, never as zero.

Test fixtures live in `fixtures/`. They are **test data**, not production records. Build the demo fixture with:

```bash
AI_PLANS_DATA=fixtures/demo npm run build
```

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
npm run validate -- fixtures/demo
```

This checks the export and the `site` folder beside it. Validation fails on duplicate IDs, broken references, unreadable times, sensitive fields, and confirmed records with no source. The error names the file.

## Test

```bash
npm test
```

## Build

```bash
npm run build
```

This validates the committed production dataset, then writes static HTML to `dist/`. The build reads `data/public-data.json`. It does not download the published JSON.

## Preview

```bash
npm run preview
```

Then open the printed local URL. Preview serves the last build. On `/evidence/`, use the model combo box and the product, result, and entry filters to look up evidence. The plan quota section lists each plan version. Filter choices are kept in the page URL.

For a GitHub Pages project subpath, set `BASE_PATH` before build, for example `BASE_PATH=/ai-plans/`.

## Deploy

The build output in `dist/` is static and can be published to GitHub Pages or any static host. `.github/workflows/pages.yml` builds and deploys every push to `main`.

## Fonts

Barlow, Barlow Semi Condensed and Noto Sans SC are served from `public/fonts/`, so readers make no request to another site. All three are under the SIL Open Font License, and the license texts are in the same folder. Noto Sans SC is split by character range: a browser only fetches the ranges a page uses, and new Chinese text needs no font change.
