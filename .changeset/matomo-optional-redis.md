---
'@clevercloud/client': patch
---

**Breaking:** `MatomoInfo.resources.redisId` is now optional

A Matomo add-on can now be deployed without Redis, and the API then sends `null`.
The client used to pass that `null` through: `redisId`, like `kvId`, is now `undefined` instead.
Check for `undefined` before using it:

```diff
-const redisId: string = matomo.resources.redisId;
+const redisId: string | undefined = matomo.resources.redisId;
+if (redisId != null) {
+  // link to the Redis add-on
+}
```
