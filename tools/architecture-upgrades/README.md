# Architecture model upgrades

Each script turns `public/data/architecture/core.json` from one draft version into the next: `to-v03.mjs` from v0.2 to v0.3, and so on up to `to-v11.mjs`, which takes v1.0 to v1.1. They are kept as the record of what changed between versions. The reasons for each change are in `support/architecture-review/NEXT-STEPS.md` and in each round's `vX-results/summary.json`.

- `core.json` already holds the latest version. Running v0.3 to v0.7 again is not safe, because those scripts say "run once".
- v0.8 and later are written to be safe to re-run.
- To rebuild a version, start from that round's archived model, `support/architecture-review/vX-results/core-vX.json`, copy it over `core.json`, then run the scripts in order from there.

```powershell
node tools/architecture-upgrades/to-v11.mjs
```
