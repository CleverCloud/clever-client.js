---
'@clevercloud/client': major
---

Require Node.js 24 or later

The package now declares `"engines": { "node": ">=24" }`.
On Node.js 22, package managers enforcing `engines` refuse to install it.
Upgrade the Node.js runtime of your application to 24 or later before upgrading `@clevercloud/client`.
This entry is about Node.js only: browser support follows Baseline widely available, see the README.
