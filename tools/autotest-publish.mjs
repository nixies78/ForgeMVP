/** Rewrite public/data/test-runs.json (the read-only results the hosted admin shows) from .local/test-runs. */
import { publishRuns } from '../server/test-runs.mjs';
const out = publishRuns();
console.log(`published ${out.runs.length} runs to public/data/test-runs.json`);
