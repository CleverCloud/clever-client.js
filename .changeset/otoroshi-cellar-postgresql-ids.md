---
'@clevercloud/client': patch
---

Expose `resources.cellarId` and `resources.postgresqlId` on the output of `GetOtoroshiInfoCommand`, `UpdateOtoroshiVersionCommand` and `CreateOtoroshiNetworkGroupCommand`

Both are `undefined` when the instance has no Cellar or no PostgreSQL exporter.
