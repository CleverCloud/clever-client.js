---
'@clevercloud/client': patch
---

`client.stream()` now rejects when the command cannot build its request, instead of returning a stream that retries it on every attempt

A malformed path, like an empty value, rejects with the same `INVALID_PATH_SEGMENT` error as `client.send()`.
`toRequestParams()` of a stream command is now called once, by `client.stream()`, and no longer before each attempt.
A custom stream command that changes its request from one attempt to the next has to do it in its stream, by overriding `_adjustRequestParams()`.
