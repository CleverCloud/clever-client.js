---
'@clevercloud/client': patch
---

Add the commands managing Materia TS add-ons:

- `GetMateriaTsInfoCommand` and `UpdateMateriaTsCommand` read the add-on, and change its quotas and its token renewal period
- `GetMateriaTsQuotaBoundsCommand` gives the values these options accept
- `GetMateriaTsUsageCommand` and `GetMateriaTsStatsCommand` give the usage of each quota, and the statistics over time
- `ListMateriaTsTokenCommand`, `GetMateriaTsTokenCommand`, `CreateMateriaTsTokenCommand`, `UpdateMateriaTsTokenCommand` and `DeleteMateriaTsTokenCommand` manage the tokens
- `GetMateriaTsClassLabelsCommand` gives the labels of a class of series
