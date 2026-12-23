# Test fixtures

These JSON files are **test data**. They are fictional and are not verified production facts.

They use the same public export shape as `data/public-data.json`.

- `demo/public-data.json` is a marked fixture for local tests. Build it with `AI_PLANS_DATA=fixtures/demo`.
- `invalid-missing-source/public-data.json` is a confirmed evidence record with no source. Validation must reject it and name the file.
