---
'@clevercloud/client': patch
---

Streams opened from the same logs stream command no longer share their count of delivered logs

A reconnection lowers its `limit` by the logs already delivered, and that count was kept on the command, so each new stream reset it for the others.
