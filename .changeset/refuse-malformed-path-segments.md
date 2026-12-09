---
'@clevercloud/client': patch
---

Commands and `safeUrl` now reject a URL whose path would hold a `.`, `..` or empty segment, instead of sending a request to another resource

A path value like a tag named `..` used to be resolved as a dot segment, so removing that tag targeted the application itself.
Such a command, or a `safeUrl` call building such a path, now throws a `CcClientError` with the `INVALID_PATH_SEGMENT` code before sending anything.
An empty value at the end of the path, right after a `/`, throws too, since it would target the parent collection.
`safeUrl` also percent-encodes non-string values now, as it already did for strings.
