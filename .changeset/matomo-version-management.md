---
'@clevercloud/client': patch
---

Add `CheckMatomoVersionCommand` and `UpdateMatomoVersionCommand` to check and change the Matomo version of an add-on

Moving a single-instance add-on to Matomo 6 or later also deletes its Redis add-on: the output of `UpdateMatomoVersionCommand` then has no `resources.redisId`.
