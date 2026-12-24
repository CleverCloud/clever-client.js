---
'@clevercloud/client': patch
---

`Application.createdAt` and `Addon.createdAt` are now the `createdAt` the API sends

An application whose creation date is unknown no longer reports `1970-01-01T00:00:00.000Z`: its `createdAt` is `undefined`.
