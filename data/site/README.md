# Prices, allowances and tracked models

These files are edited by hand from official pages. The site computes everything else from them and from `../public-data.json`.

Leave out what you don't know. The page then shows "No data yet". Never put in a guess or a sample.

## Check a product again

1. Open the pages in `sources` in `products/<product>.json`.
2. If nothing changed, set `checked_on` in the last snapshot to today.
3. If something changed, copy the last snapshot to the end of `snapshots`, set `first_seen` and `checked_on` in the copy to today, and edit the copy. Leave the older one alone, because the weekly chart reads it.
4. Run `npm run validate`, `npm test` and `npm run build`.

## Product files

| Field | Meaning |
| --- | --- |
| `maker` | Set when the seller makes models itself. A model with the same `maker` is first party there. Otherwise `null` |
| `index_product` | The same product's ID in `public-data.json`, or `null` |
| `first_seen`, `checked_on` | First and last day the page showed these numbers |
| `stored_copy` | `true` when the numbers came from a saved copy of the page. The source line then says so. Remove it once someone has checked the page itself |
| `plans` | In order from lowest to highest tier. The order gives "Plus and up" |
| `plans[].price_usd` | Monthly price in US dollars, before tax, without first-month or yearly discounts |
| `plans[].legacy` | `true` for a plan no longer sold. It needs no price and gets no page |
| `models[].plans` | Tiers that include the model. A tier left out reads as "Not included" |

State a model's monthly allowance in at most one way:

| Field | Use when | Dollars a month |
| --- | --- | --- |
| `monthly_usd` | The page gives dollars for each model and tier | That number |
| `pool_multiplier` | The model draws on the plan's `pool_usd` at a multiplier | `pool_usd / pool_multiplier + credit_usd` |
| `credit_only` | The model only draws on `credit_usd` | `credit_usd` |
| `estimate` | We measured it. Give `usd` and `error_pct` for each tier | That number, shown with ± |
| none of them | The page states no dollars | Unknown |

`free` lists days when the model costs nothing on that product, as `{ "from": "...", "to": "..." }`.

## models.json

Add a model to give it pages. `index_names` lists every spelling of it in `public-data.json`, written the way the evidence page shows it, such as `kimi-k3.2-flash` and `k3.2-flash`. `launched_on` needs a `launch_source`. Leave both out if the date is not known.

## price-ranges.json

`limits_usd` is the only place price ranges are set. The ranking, the plan pages and the plan list all read it. A price on a limit belongs to the higher range. The limits sit in gaps between real prices, because plans with exactly the same price are rare.

`whole_plan_max_times` is how many times this plan's price another plan may cost and still be compared in the whole plan view. It is 2, because a far more expensive plan nearly always holds more, so that multiple says nothing. A $10 plan next to a $1,000 one read as 0.0×.

## speed.json

One entry per product, model and week: `product`, `model`, `week_ending`, `tokens_per_second`, and `first_token_seconds` with ping taken off.

## Open points in the current numbers

- OpenDesign's price page gives DeepSeek V4.1 Flash 1214 a multiplier of 0.42, and its help page gave 0.5. The file uses the price page.
- Kimi's page names tiers for K3.1 Pro but not for K3.2 Flash, so that tier stays unknown.
- ChatGPT's numbers come from a stored copy of its page, not the page itself.
- Kimi, MiniMax and ChatGPT state usage limits but no dollar allowance per model.
