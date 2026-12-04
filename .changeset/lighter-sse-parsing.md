---
'@clevercloud/client': patch
---

Streams parse their messages with far fewer allocations, which cuts the garbage collection pauses of busy log streams, most of all in Firefox
