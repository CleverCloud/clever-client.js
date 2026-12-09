---
'@clevercloud/client': patch
---

Remove `cache` from the config `CcClient.stream()` accepts

It had no effect: a stream is never served from the cache.
Remove it from your calls.

```diff
-const stream = await client.stream(command, { cache: { ttl: 5000 }, retry: null });
+const stream = await client.stream(command, { retry: null });
```
