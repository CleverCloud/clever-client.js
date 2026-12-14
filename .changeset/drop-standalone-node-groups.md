---
'@clevercloud/client': patch
---

Remove `KubernetesCluster.standaloneNodeGroups` and the `KubernetesClusterStandaloneNodeGroupSummary` type

The Kubernetes API no longer has standalone nodes and no longer returns the field.
Nothing replaces it: every worker node of a cluster belongs to one of its `nodeGroups`.

```diff
-const groups = [...cluster.nodeGroups, ...cluster.standaloneNodeGroups];
+const groups = cluster.nodeGroups;
```

```diff
-import type { KubernetesClusterStandaloneNodeGroupSummary } from '@clevercloud/client/cc-api-commands/kubernetes/kubernetes.types.js';
```
