/**
 * Try the dashboard locally on a throwaway in-memory store full of made-up runs (nothing is read from or written to any real service).
 *   DASHBOARD_PIN=<digits> node tools/dev-sample.mjs [port]      then open http://127.0.0.1:<port>/
 * The PIN is whatever you put in the environment; it is not stored anywhere.
 */
import http from 'node:http';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { seedSample } from '../src/sample-data.mjs';

const store = createMemoryStore();
console.log('Made up:', JSON.stringify(await seedSample(store, { now: new Date() })));
const app = createApp({ store, teamCodes: ['sample-team-code-only'], dashboardPin: process.env.DASHBOARD_PIN || '' });
const port = Number(process.argv[2]) || 8937;
http.createServer((req, res) => app.handle(req, res)).listen(port, '127.0.0.1', () => console.log(`Sample dashboard on http://127.0.0.1:${port}/ (sample data, in memory)`));
