---
'@clevercloud/client': patch
---

Rely on the browser features that are Baseline widely available

The streams and the polling helpers now use `Promise.withResolvers()`.
The environment variables helpers use `Array.prototype.toSorted()`, those of the legacy `esm/` client included.
A browser lacking them needs a polyfill, or an upgrade.
The README now states this support policy, for the whole package.
