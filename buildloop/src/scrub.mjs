/**
 * scrub.mjs - takes private things out of the problems and assets a program sends with a ForgeBench key (2026-12-29), before they are kept:
 * keys and tokens, email addresses, and the user's name in a folder path. The senders do this too; this is the second lock.
 */
const RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[key removed]'],
  [/\b(?:sk|pk|rk|fr1|ghp|gho|ghs|github_pat|xox[abprs]|AKIA|AIza|ya29|glpat|hf|eyJ)[-_.A-Za-z0-9]{12,}/g, '[key removed]'],
  [/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi, '$1 [key removed]'],
  [/([\w-]*(?:api[-_ ]?key|token|secret|password|passwd|pwd|authorization|connection[-_ ]?string)["']?\s*[:=]\s*)(?!\s*(?:bearer|basic)\b)("[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1[key removed]'],
  [/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi, '$1[key removed]@'],
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g, '[email removed]'],
  [/([\\/]+(?:users|home|documents and settings)[\\/]+)[^\\/\r\n"'<>|:*?]+(?=[\\/])/gi, '$1[name]'],
  [/([\\/]+(?:users|home)[\\/]+)[^\\/\s"'<>|:*?\[]+/gi, '$1[name]']
];
export const scrub = (v) => (typeof v === 'string' ? RULES.reduce((t, [re, to]) => t.replace(re, to), v) : v);
/** The same for everything inside a plain value. */
export const scrubAll = (v) => (Array.isArray(v) ? v.map(scrubAll) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrubAll(x)])) : scrub(v));
