# Clever Client changelog

## 13.0.1

### Patch Changes

- [#279](https://github.com/CleverCloud/clever-client.js/pull/279) [`3798705`](https://github.com/CleverCloud/clever-client.js/commit/379870564c7822991f25e87863a4d72d2ad1f3cb) - Add the commands managing Materia TS add-ons:
  
  - `GetMateriaTsInfoCommand` and `UpdateMateriaTsCommand` read the add-on, and change its quotas and its token renewal period
  - `GetMateriaTsQuotaBoundsCommand` gives the values these options accept
  - `GetMateriaTsUsageCommand` and `GetMateriaTsStatsCommand` give the usage of each quota, and the statistics over time
  - `ListMateriaTsTokenCommand`, `GetMateriaTsTokenCommand`, `CreateMateriaTsTokenCommand`, `UpdateMateriaTsTokenCommand` and `DeleteMateriaTsTokenCommand` manage the tokens
  - `GetMateriaTsClassLabelsCommand` gives the labels of a class of series

- [#277](https://github.com/CleverCloud/clever-client.js/pull/277) [`a337f0f`](https://github.com/CleverCloud/clever-client.js/commit/a337f0f511421382966557e1f54c9bef5b57effb) - Remove `KubernetesCluster.standaloneNodeGroups` and the `KubernetesClusterStandaloneNodeGroupSummary` type
  
  The Kubernetes API no longer has standalone nodes and no longer returns the field.
  Nothing replaces it: every worker node of a cluster belongs to one of its `nodeGroups`.
  
  ```diff
  -const groups = [...cluster.nodeGroups, ...cluster.standaloneNodeGroups];
  +const groups = cluster.nodeGroups;
  ```
  
  ```diff
  -import type { KubernetesClusterStandaloneNodeGroupSummary } from '@clevercloud/client/cc-api-commands/kubernetes/kubernetes.types.js';
  ```

## 13.0.0

### Major Changes

- [#273](https://github.com/CleverCloud/clever-client.js/pull/273) [`1568499`](https://github.com/CleverCloud/clever-client.js/commit/1568499dfc28c34e1de1dda72aaddecff1d86f64) - Require Node.js 24 or later
  
  The package now declares `"engines": { "node": ">=24" }`.
  On Node.js 22, package managers enforcing `engines` refuse to install it.
  Upgrade the Node.js runtime of your application to 24 or later before upgrading `@clevercloud/client`.
  This entry is about Node.js only: browser support follows Baseline widely available, see the README.

### Patch Changes

- [#274](https://github.com/CleverCloud/clever-client.js/pull/274) [`1f2dbe9`](https://github.com/CleverCloud/clever-client.js/commit/1f2dbe9b959230c49388167fd0b5c9fcd232f914) - Rely on the browser features that are Baseline widely available
  
  The streams and the polling helpers now use `Promise.withResolvers()`.
  The environment variables helpers use `Array.prototype.toSorted()`, those of the legacy `esm/` client included.
  A browser lacking them needs a polyfill, or an upgrade.
  The README now states this support policy, for the whole package.

- [#272](https://github.com/CleverCloud/clever-client.js/pull/272) [`a4cc2f0`](https://github.com/CleverCloud/clever-client.js/commit/a4cc2f03177ac481d0cf2be0bef1f3f54f74d380) - Keep the streams out of the browser HTTP cache, so that Chromium no longer sends a reconnection twice

- [#272](https://github.com/CleverCloud/clever-client.js/pull/272) [`0e7d240`](https://github.com/CleverCloud/clever-client.js/commit/0e7d2408def25d4e806c5b94687a5f9acccfd2bf) - Remove `cache` from the config `CcClient.stream()` accepts
  
  It had no effect: a stream is never served from the cache.
  Remove it from your calls.
  
  ```diff
  -const stream = await client.stream(command, { cache: { ttl: 5000 }, retry: null });
  +const stream = await client.stream(command, { retry: null });
  ```

## 12.6.15

### Patch Changes

- [#270](https://github.com/CleverCloud/clever-client.js/pull/270) [`9ea1942`](https://github.com/CleverCloud/clever-client.js/commit/9ea194263d7481d7cdff8cd8ad9852aaea96be82) - Streams opened from the same logs stream command no longer share their count of delivered logs
  
  A reconnection lowers its `limit` by the logs already delivered, and that count was kept on the command, so each new stream reset it for the others.

- [#270](https://github.com/CleverCloud/clever-client.js/pull/270) [`3925136`](https://github.com/CleverCloud/clever-client.js/commit/3925136d1d4f8f5779a8819a21686bdbffa902ec) - Commands and `safeUrl` now reject a URL whose path would hold a `.`, `..` or empty segment, instead of sending a request to another resource
  
  A path value like a tag named `..` used to be resolved as a dot segment, so removing that tag targeted the application itself.
  Such a command, or a `safeUrl` call building such a path, now throws a `CcClientError` with the `INVALID_PATH_SEGMENT` code before sending anything.
  An empty value at the end of the path, right after a `/`, throws too, since it would target the parent collection.
  `safeUrl` also percent-encodes non-string values now, as it already did for strings.

- [#270](https://github.com/CleverCloud/clever-client.js/pull/270) [`7130f51`](https://github.com/CleverCloud/clever-client.js/commit/7130f515813c62a4ff480318e2c4676b1e2d75d5) - `client.stream()` now rejects when the command cannot build its request, instead of returning a stream that retries it on every attempt
  
  A malformed path, like an empty value, rejects with the same `INVALID_PATH_SEGMENT` error as `client.send()`.
  `toRequestParams()` of a stream command is now called once, by `client.stream()`, and no longer before each attempt.
  A custom stream command that changes its request from one attempt to the next has to do it in its stream, by overriding `_adjustRequestParams()`.

## 12.6.14

### Patch Changes

- [#267](https://github.com/CleverCloud/clever-client.js/pull/267) [`613dea1`](https://github.com/CleverCloud/clever-client.js/commit/613dea19ac520c2c1ef46476da7785300f7198ae) - Streams no longer build debug data for every message when debug is off

- [#267](https://github.com/CleverCloud/clever-client.js/pull/267) [`b1005e5`](https://github.com/CleverCloud/clever-client.js/commit/b1005e54faeb00f823027e441c681bb01148a044) - Streams parse their messages with far fewer allocations, which cuts the garbage collection pauses of busy log streams, most of all in Firefox

## 12.6.13

### Patch Changes

- [#263](https://github.com/CleverCloud/clever-client.js/pull/263) [`b23af5e`](https://github.com/CleverCloud/clever-client.js/commit/b23af5edb08a78d9a03ecb5528bd0e12a5a029cd) - Add `GetMysqlInfoCommand` to read the details of a MySQL add-on

- [#263](https://github.com/CleverCloud/clever-client.js/pull/263) [`aff1b87`](https://github.com/CleverCloud/clever-client.js/commit/aff1b87a96fbbd6656d96d1acb7364ded2dcc522) - Add `GetPostgresqlInfoCommand` to read the details of a PostgreSQL add-on

- [#263](https://github.com/CleverCloud/clever-client.js/pull/263) [`cd739a2`](https://github.com/CleverCloud/clever-client.js/commit/cd739a24322a7f4c196a402944c08b5663d2b268) - Add `GetRedisInfoCommand` to read the details of a Redis add-on

- [#261](https://github.com/CleverCloud/clever-client.js/pull/261) [`21678a4`](https://github.com/CleverCloud/clever-client.js/commit/21678a452690ce44cb6f4d7b8c06b0d4f9038ab7) - The type declarations now require TypeScript 5.0 or later
  
  They import each other with the `.ts` extension, which TypeScript resolves to the `.d.ts` files since 5.0.
  With an older TypeScript, the imports of `@clevercloud/client` fail to resolve with `TS2691`, or lose their types with `skipLibCheck`.

- [#264](https://github.com/CleverCloud/clever-client.js/pull/264) [`3097a4b`](https://github.com/CleverCloud/clever-client.js/commit/3097a4b304318f68feaff13e91beb54e91dd6b04) - Expose `monthlyActiveUsers` on the output of `GetKeycloakInfoCommand`, `UpdateKeycloakVersionCommand` and `CreateKeycloakNetworkGroupCommand`
  
  It counts the distinct users active since midnight UTC on the first day of the current month, and is `undefined` when the API cannot read it.

- [#266](https://github.com/CleverCloud/clever-client.js/pull/266) [`c5819e6`](https://github.com/CleverCloud/clever-client.js/commit/c5819e649289ef5543837d7c2ba5739da39c5661) - **Breaking:** `MatomoInfo.resources.redisId` is now optional
  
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

- [#266](https://github.com/CleverCloud/clever-client.js/pull/266) [`55c43d3`](https://github.com/CleverCloud/clever-client.js/commit/55c43d3240e92b7b57543da5dd131a458097db86) - Add `CheckMatomoVersionCommand` and `UpdateMatomoVersionCommand` to check and change the Matomo version of an add-on
  
  Moving a single-instance add-on to Matomo 6 or later also deletes its Redis add-on: the output of `UpdateMatomoVersionCommand` then has no `resources.redisId`.

- [#265](https://github.com/CleverCloud/clever-client.js/pull/265) [`6afbe3a`](https://github.com/CleverCloud/clever-client.js/commit/6afbe3aecd61fbc01e7324d3a0e60bb1ed2b69cb) - Expose `resources.cellarId` and `resources.postgresqlId` on the output of `GetOtoroshiInfoCommand`, `UpdateOtoroshiVersionCommand` and `CreateOtoroshiNetworkGroupCommand`
  
  Both are `undefined` when the instance has no Cellar or no PostgreSQL exporter.

- [#261](https://github.com/CleverCloud/clever-client.js/pull/261) [`086cb93`](https://github.com/CleverCloud/clever-client.js/commit/086cb93463de68f7be53098519351ad122675091) - Private state of the classes is now held in `_`-prefixed properties instead of native `#` private fields
  
  Instances of the clients, commands, streams and errors now show these properties when inspected, listed with `Object.keys()` or serialized with `JSON.stringify()`.
  They are not part of the public API: read the public getters instead.

## 12.6.12

### Patch Changes

- [#259](https://github.com/CleverCloud/clever-client.js/pull/259) [`ad8e241`](https://github.com/CleverCloud/clever-client.js/commit/ad8e2418b6e0cef2162f0e8c52760d872c496447) - Remove the `protected` `_`-prefixed methods from `CcApiClient`, `CcApiBridgeClient` and `RedisHttpClient`

  `_send`, `_compose`, `_transformCommandParams`, `_transformStreamParams`, `_getCommandRequestParams`, `_prepareRequest`, `_handleResponse` and `_getRequestSignal` were internals exposed to subclasses. They are gone, with no replacement: a subclass overriding or calling one of them must stop doing so. Use the `onRequest` and `onResponse` hooks to act on requests and responses.

- [#258](https://github.com/CleverCloud/clever-client.js/pull/258) [`2cbe966`](https://github.com/CleverCloud/clever-client.js/commit/2cbe9662ce202a654407080359f084b2b137a96a) - Publish `@clevercloud/client/cc-client.js`, to write a client of your own for another HTTP API

  It exports `CcClient` and the base command classes `SimpleCommand`, `CompositeCommand` and
  `StreamCommand`, see [Writing Your Own Client](https://github.com/CleverCloud/clever-client.js/blob/master/NEW_CLIENT.md#writing-your-own-client).

- [#258](https://github.com/CleverCloud/clever-client.js/pull/258) [`5e64d5c`](https://github.com/CleverCloud/clever-client.js/commit/5e64d5c4d9844f69a5fa25466c8e2f8bf7634d13) - Declare the package free of side effects, so that bundlers drop the modules an application imports but does not use

- [#258](https://github.com/CleverCloud/clever-client.js/pull/258) [`4852f17`](https://github.com/CleverCloud/clever-client.js/commit/4852f170d363f9271382231ec69e44605ba5d917) - An application that sends commands without opening streams no longer bundles `fetch-event-stream`

## 12.6.11

### Patch Changes

- [#249](https://github.com/CleverCloud/clever-client.js/pull/249) [`4d268be`](https://github.com/CleverCloud/clever-client.js/commit/4d268bead64086ed03eb37f488848933a4a18222) - Add the commands reading the notices the console shows on its pages

  `ListHomeNoticeCommand`, `ListOrganisationNoticeCommand`, `ListApplicationNoticeCommand`, `ListAddonNoticeCommand`, `ListAddonCreationListNoticeCommand` (add-on provider list) and `ListAddonCreationConfigurationNoticeCommand` (once a provider is chosen), under `@clevercloud/client/cc-api-commands/notice/`. Each returns the notices already in the user's language, oldest first, and an empty array when there is nothing to show.

## 12.6.10

### Patch Changes

- [#255](https://github.com/CleverCloud/clever-client.js/pull/255) [`22681e8`](https://github.com/CleverCloud/clever-client.js/commit/22681e892a7a0979bb50da751ed560eae163ec20) - Document that replaying `ConfirmAuthMfaCommand` rejects with `clever.auth.mfa-enrolment-not-found`

  The factor is on by then, but the backup codes are lost with the first response: check `GetAuthMfaCommand`, then
  get a new set with `ResetAuthMfaBackupCodesCommand`.

- [#255](https://github.com/CleverCloud/clever-client.js/pull/255) [`319ec69`](https://github.com/CleverCloud/clever-client.js/commit/319ec6930825f76f33ba5642bfdfc820d4e66ea4) - `UpdateAuthPasswordCommand` rejects with `clever.auth.password-not-set` for an account that has no password yet

  Such an account, signed up through an OAuth provider, used to get `clever.auth.invalid-password`, which read as a
  wrong current password. Its first password is set through `RequestAuthPasswordResetCommand`. The code is in
  `UPDATE_AUTH_PASSWORD_ERROR_CODES`.

## 12.6.9

### Patch Changes

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`405c84b`](https://github.com/CleverCloud/clever-client.js/commit/405c84b2396f9abddb9d80e8bc661c6a18c6b8b4) - `ConfirmAuthMfaCommand` resolves the backup codes of the factor it turns on, instead of `undefined`

  The API shows them only in this response: save them or show them to the user right away. With
  `shouldResolveRefusedCredential: true`, the `confirmed` result carries them too.

  ```diff
  -await client.send(new ConfirmAuthMfaCommand({ kind: 'TOTP', code, password }));
  +const { backupCodes } = await client.send(new ConfirmAuthMfaCommand({ kind: 'TOTP', code, password }));
  ```

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`0024541`](https://github.com/CleverCloud/clever-client.js/commit/00245419285fcaefe642b580b2639e896af21ec1) - `ConfirmAuthMfaCommand` rejects with named error codes, and can resolve a wrong password or code instead

  It used to reject with the raw cc-api ids. It now rejects with the codes of `CONFIRM_AUTH_MFA_ERROR_CODES`:

  | Before | After                                 |
  | ------ | ------------------------------------- |
  | `3029` | `clever.auth.invalid-password`        |
  | `3103` | `clever.auth.invalid-mfa-code`        |
  | `3102` | `clever.auth.mfa-already-enabled`     |
  | `3101` | `clever.auth.mfa-enrolment-not-found` |
  | `7301` | `clever.auth.almighty-token-required` |

  Set `shouldResolveRefusedCredential: true` to get a wrong password or a wrong code from the authenticator app as
  a result instead of an error reported to `hooks.onError`: the command then resolves `{ type: 'confirmed' }`,
  `{ type: 'invalid-password' }` or `{ type: 'invalid-mfa-code' }`. Every other failure still rejects.

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`3395ab1`](https://github.com/CleverCloud/clever-client.js/commit/3395ab17e7025d7d320e28a0a28eb6c52432f500) - A command can now read the parsed response body in `transformErrorCode()`, as `body` on `ApiErrorInfo`

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`6b7a4ba`](https://github.com/CleverCloud/clever-client.js/commit/6b7a4bae67fceae1789eccabaea8fab41e1181ac) - `CreateAuthMfaCommand` rejects with named error codes, and can resolve a wrong password instead

  It used to reject with the raw cc-api ids. It now rejects with the codes of `CREATE_AUTH_MFA_ERROR_CODES`:

  | Before | After                                 |
  | ------ | ------------------------------------- |
  | `3029` | `clever.auth.invalid-password`        |
  | `8502` | `clever.auth.email-not-validated`     |
  | `3102` | `clever.auth.mfa-already-enabled`     |
  | `7301` | `clever.auth.almighty-token-required` |

  A wrong password rejects with a 401, which reaches the `hooks.onError` callback of `CcApiClient` and can read
  as an expired session. Set `shouldResolveRefusedCredential: true` to get it as a result instead, never reported:
  the command then resolves `{ type: 'created', url }` or `{ type: 'invalid-password' }`. Every other failure
  still rejects. Without the option, nothing changes at runtime.

  `CreateAuthMfaCommandOutput` now names the output depending on the option. The default output is renamed
  `CreateAuthMfaCommandResponse`.

  ```js
  const result = await client.send(
    new CreateAuthMfaCommand({ kind: 'TOTP', password, shouldResolveRefusedCredential: true }),
  );
  if (result.type === 'invalid-password') {
    askForThePasswordAgain();
  }
  ```

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`1a67ce3`](https://github.com/CleverCloud/clever-client.js/commit/1a67ce37f60df53a1fc1400ccde90c9ac47c25bf) - `DeleteAuthMfaCommand` rejects with named error codes, and can resolve a wrong password instead

  It used to reject with the raw cc-api ids. It now rejects with the codes of `DELETE_AUTH_MFA_ERROR_CODES`:

  | Before | After                                 |
  | ------ | ------------------------------------- |
  | `3029` | `clever.auth.invalid-password`        |
  | `3101` | `clever.auth.mfa-not-found`           |
  | `7301` | `clever.auth.almighty-token-required` |

  Set `shouldResolveRefusedCredential: true` to get a wrong password as a result instead of a 401 reported to
  `hooks.onError`: the command then resolves `{ type: 'deleted' }` or `{ type: 'invalid-password' }`. Every
  other failure still rejects.

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`7dc5ade`](https://github.com/CleverCloud/clever-client.js/commit/7dc5ade3119c1ea243978f7019dbfe1158cb5051) - Add `GetAuthMfaCommand`, telling whether a second factor is turned on and how many of its backup codes are left

  It needs no password. It rejects with `clever.auth.almighty-token-required` (`GET_AUTH_MFA_ERROR_CODES`) when the
  client authenticates with a token not allowed to read the account security settings.
  `backupCodesState.generatedAt` is not the real generation date for a set of codes generated before the API
  recorded it: avoid showing it as such.

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`7726127`](https://github.com/CleverCloud/clever-client.js/commit/7726127fe3cc5dd3def83b125242d483a50eef20) - Remove `GetAuthMfaBackupCodesCommand`: the API no longer shows backup codes after they are issued

  They are now returned once, by `ConfirmAuthMfaCommand` when the factor is turned on and by
  `ResetAuthMfaBackupCodesCommand`, which replaces them with a new set. To show how many are left, use
  `GetAuthMfaCommand`. `GET_AUTH_MFA_BACKUP_CODES_ERROR_CODES` and the `GetAuthMfaBackupCodes*` types are gone too.

  ```diff
  -import { GetAuthMfaBackupCodesCommand } from '@clevercloud/client/cc-api-commands/auth/get-auth-mfa-backup-codes-command.js';
  -const backupCodes = await client.send(new GetAuthMfaBackupCodesCommand({ kind: 'TOTP', password }));
  +import { ResetAuthMfaBackupCodesCommand } from '@clevercloud/client/cc-api-commands/auth/reset-auth-mfa-backup-codes-command.js';
  +const { backupCodes } = await client.send(new ResetAuthMfaBackupCodesCommand({ kind: 'TOTP', password }));
  ```

  The replacement invalidates the previous codes: call it only when the user asks for a new set.

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`3b90a6c`](https://github.com/CleverCloud/clever-client.js/commit/3b90a6c16954e966ae404c823d74e5a01c292311) - `RequestAuthPasswordResetCommand` rejects with `clever.auth.password-reset-email-failed` instead of `2401` when the reset email cannot be sent

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`22e837d`](https://github.com/CleverCloud/clever-client.js/commit/22e837d1e8faba335bb8edcfbbf6f4ad1461aab9) - Add `ResetAuthMfaBackupCodesCommand`, replacing the backup codes with a new set returned once

  The previous codes stop working. It rejects with the codes of `RESET_AUTH_MFA_BACKUP_CODES_ERROR_CODES`, and
  takes `shouldResolveRefusedCredential` like the other commands asking for the password.

- [#252](https://github.com/CleverCloud/clever-client.js/pull/252) [`2e2f9e0`](https://github.com/CleverCloud/clever-client.js/commit/2e2f9e0760b294b5a45aeb06f6a34b1a6121660f) - `UpdateAuthPasswordCommand` tells a wrong current password from an invalid new one

  A wrong current password (`403`, error id `7301`) now rejects with `clever.auth.invalid-password`, and a new password
  not between 12 and 4096 characters long (`400`, error id `3002`) with `clever.auth.invalid-new-password`, both in
  `UPDATE_AUTH_PASSWORD_ERROR_CODES`. The `504` validation error is told apart the same way, from the fields of its
  body: read the code instead of `error.response.body.fields`.

## 12.6.8

### Patch Changes

- [#251](https://github.com/CleverCloud/clever-client.js/pull/251) [`990de40`](https://github.com/CleverCloud/clever-client.js/commit/990de402696e4df8c9f761984ed2b58b643e7685) - Recognize the commands, query params and errors created by another copy of `@clevercloud/client`

  An application bundling two copies of the client (two versions resolved by its dependencies) no longer fails to send a composite command built with one copy through a client built with the other. `isCcClientError()`, `isCcRequestError()`, `isCcHttpError()`, `isNetworkError()`, `isTimeoutError()`, `isInterruptedError()` and the predicates built on them now match the errors raised by either copy. Both copies must include this release: an older copy brands nothing, so its objects stay unrecognized, and it does not recognize the objects of this copy either.

- [#247](https://github.com/CleverCloud/clever-client.js/pull/247) [`895de05`](https://github.com/CleverCloud/clever-client.js/commit/895de051fd4a8877d064466a9f5f7e8f48a368c6) - Remove `getUrl()` from the clients

  It existed to build authenticated links, putting the credentials in the URL's query string; `GetInvoiceUrl` was its last use. Nothing replaces it: send the matching command with `client.send()`, which authenticates through the `Authorization` header.

- [#247](https://github.com/CleverCloud/clever-client.js/pull/247) [`652885e`](https://github.com/CleverCloud/clever-client.js/commit/652885e49600bd0b986dcd6720cbf318a6e988e8) - Remove `GetInvoiceUrl`

  The URL it built through `client.getUrl()` carried the user's credentials in its query string, where they leak into browser history, server logs and `Referer` headers. Nothing replaces it: fetch the PDF with `GetInvoicePdfCommand`, which authenticates through the `Authorization` header, or serve the document from your own backend and link to that instead.

  ```diff
  -import { GetInvoiceUrl } from '@clevercloud/client/cc-api-commands/invoice/get-invoice-url.js';
  -const url = client.getUrl(new GetInvoiceUrl({ ownerId, invoiceNumber, format: 'pdf' }));
  -link.href = url.toString();
  +import { GetInvoicePdfCommand } from '@clevercloud/client/cc-api-commands/invoice/get-invoice-pdf-command.js';
  +const pdf = await client.send(new GetInvoicePdfCommand({ ownerId, invoiceNumber }));
  +link.href = URL.createObjectURL(pdf);
  ```

  For the HTML rendering (`format: 'html'`), use `GetInvoiceHtmlCommand`, which returns the page as a string.

## 12.6.7

### Patch Changes

- [#244](https://github.com/CleverCloud/clever-client.js/pull/244) [`cc6146a`](https://github.com/CleverCloud/clever-client.js/commit/cc6146a1d0b38ec2704ecc16ecfa32956be597c1) - Make the first reconnection of a stream wait `initRetryTimeout`, not `initRetryTimeout × backoffFactor`

- [#244](https://github.com/CleverCloud/clever-client.js/pull/244) [`5963f54`](https://github.com/CleverCloud/clever-client.js/commit/5963f54fc351d01d598a84e13ca971d4d857adac) - Stop a stream with retries from reconnecting for ever when the response is not an event stream

  It now fails with `SSE_INVALID_CONTENT_TYPE` once its retries are spent, without firing `onOpen()`.

- [#244](https://github.com/CleverCloud/clever-client.js/pull/244) [`4c28e42`](https://github.com/CleverCloud/clever-client.js/commit/4c28e4280dcbccb694919c88b2e87cf09fdd8d1d) - Replace `onError()` and the `error` event of streams with `onRetry()`

  `onError()` was only ever called when the stream was about to reconnect, never for an error ending it, which still only rejects the promise `start()` returns. `onRetry()` is called at the same time with `{ error, retryCount, maxRetryCount, retryAt }`, `retryCount` starting at 1:

  ```diff
  -stream.onError((error) => showReconnecting(error, stream.retryCount + 1));
  -stream.on('error', (event) => showReconnecting(event.data, stream.retryCount + 1));
  +stream.onRetry(({ error, retryCount }) => showReconnecting(error, retryCount));
  ```

- [#244](https://github.com/CleverCloud/clever-client.js/pull/244) [`4c28e42`](https://github.com/CleverCloud/clever-client.js/commit/4c28e4280dcbccb694919c88b2e87cf09fdd8d1d) - `pause()` now works while a stream is connecting or retrying, and cancels the reconnection

  It can also be called from `onOpen()` and `onRetry()` listeners. It still throws on a stream not started yet, already paused or closed.

- [#244](https://github.com/CleverCloud/clever-client.js/pull/244) [`6fc0102`](https://github.com/CleverCloud/clever-client.js/commit/6fc0102e07926921b44077222f547c925f06ab2b) - Keep a stream open when `pause()` and `resume()` are called in quick succession

  It could close instead, usually rejecting the promise `start()` returned with an `AbortError`.

- [#244](https://github.com/CleverCloud/clever-client.js/pull/244) [`4c28e42`](https://github.com/CleverCloud/clever-client.js/commit/4c28e4280dcbccb694919c88b2e87cf09fdd8d1d) - `stream.state` is now `retrying`, not `paused`, while a stream waits to reconnect

  `paused` now only means the consumer paused the stream. Code reading `paused` as "reconnecting" must read `retrying`:

  ```diff
  -if (stream.state === 'paused') showReconnecting();
  +if (stream.state === 'retrying') showReconnecting();
  ```

- [#244](https://github.com/CleverCloud/clever-client.js/pull/244) [`d4b08cd`](https://github.com/CleverCloud/clever-client.js/commit/d4b08cda21a897dee11eb849ed212fef794e3690) - Stop a stream from keeping a listener on the `signal` of its request at each reconnection

## 12.6.6

### Patch Changes

- [#242](https://github.com/CleverCloud/clever-client.js/pull/242) [`418979f`](https://github.com/CleverCloud/clever-client.js/commit/418979ffed79353b8b045cda25e5d9876e8ae6be) - `CreateApiTokenCommand` can resolve a refused credential instead of rejecting

  A wrong password or MFA code rejects with a 401, which reaches the `hooks.onError` callback of
  `CcApiBridgeClient` and can read as an expired session. Set `shouldResolveRefusedCredential: true`
  to get it as a result instead, never reported. The output is then discriminated on `type`:
  - `created`: the token;
  - `invalid-credential`: the email address or the password is wrong;
  - `invalid-mfa-code`: the MFA code is wrong, or missing on an account that has one enrolled.

  Every other failure still rejects. Without the option, nothing changes.

  ```js
  const result = await client.send(new CreateApiTokenCommand({ ...input, shouldResolveRefusedCredential: true }));
  if (result.type === 'created') {
    store(result.apiToken);
  }
  ```

## 12.6.5

### Patch Changes

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`5310b93`](https://github.com/CleverCloud/clever-client.js/commit/5310b934d3bb77ea96f646093e4a9d670f6a78f2) - Reject an aborted request with the reason of its `signal`, and stop reporting it to the `onError` hook

  An aborted `send()` used to reject with a `CcRequestError` carrying the `ABORTED` code. It now rejects with `signal.reason`, as `fetch()` does. That is a `DOMException` named `AbortError`, unless `abort()` was given another reason. `ABORTED` is removed from `CC_REQUEST_ERROR_CODES`.

  A stream whose request `signal` aborts while it connects rejects `start()` the same way, instead of reconnecting when it has a `retry` configuration.

  To detect an abort, check the signal you passed rather than the error:

  ```diff
   try {
     await client.send(command, { signal });
   } catch (error) {
  -  if (isCcRequestErrorWithCode(error, 'ABORTED')) {
  +  if (signal.aborted) {
       return;
     }
     throw error;
   }
  ```

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`fc35d6a`](https://github.com/CleverCloud/clever-client.js/commit/fc35d6a5fe9100cb24f6a1500f2af2a48da60466) - Stop failing event streams opened at the same time on the same URL

  Both streams used to fail before receiving any event, one with `SSE_SERVER_ERROR` and the other with a locked `ReadableStream` error.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`cb1ee89`](https://github.com/CleverCloud/clever-client.js/commit/cb1ee8996895a0abf9035aab1d81f647116a720d) - Stop rejecting a request because an identical request sent at the same time was aborted

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`e6929ae`](https://github.com/CleverCloud/clever-client.js/commit/e6929ae49b037fad64bb739d347199722cf246a4) - Make `CcNetworkError.isWorthRetrying()` answer for the command of each caller when identical requests sent at the same time fail together

  A caller used to get the answer computed for the first one, even when its command declared a different idempotence.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`55c7ccb`](https://github.com/CleverCloud/clever-client.js/commit/55c7ccb444108cc25ee139b703bee457cd8153fd) - Stop setting a `cause` on the errors raised without one

  `CcClientError` and its subclasses used to carry a `cause` set to `undefined`, which `util.inspect()` printed. The `cause` of a `DomainParseError` is no longer enumerable either, so `JSON.stringify()` and the spread operator leave it out, as they do for native errors.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`55c7ccb`](https://github.com/CleverCloud/clever-client.js/commit/55c7ccb444108cc25ee139b703bee457cd8153fd) - Name the errors the client throws after their class

  `CcClientError`, `CcRequestError`, `CcNetworkError`, `CcHttpError`, `DomainParseError`, `PollingInterruptedError` and `PollingTimeoutError` used to report `Error` as their `name`. Their stack traces and `String(error)` started with `Error:` too.

- [#240](https://github.com/CleverCloud/clever-client.js/pull/240) [`ffc6d3b`](https://github.com/CleverCloud/clever-client.js/commit/ffc6d3b0f192e2a8a172187587cc764b9bfa805e) - Streams now reconnect in Firefox when the server cuts the connection mid-response

  Firefox words that failure differently from the other engines, and the client did not recognise it as a
  network failure. A stream hit it on every server restart, failed for good instead of retrying, and
  rejected with a bare `TypeError` instead of a `CcNetworkError`.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`7b2b896`](https://github.com/CleverCloud/clever-client.js/commit/7b2b8963a9eeda3401b7179d939ec13a2b0246c4) - Stop failing a command because another command resolving the same owner or add-on id at the same time was aborted

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`2122126`](https://github.com/CleverCloud/clever-client.js/commit/212212666f675e59a4a4f7f2b1b4458e8c4628e0) - Call the `onError` hook once per failed `send()`, and never for an error a composite command recovers from

  A composite command used to report an inner error twice. It also reported the errors it tolerates itself, such as the 404 `ListDomainCommand` gets for an application without a primary domain, or the 404 responses polled while waiting for a network group or a Kubernetes cluster.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`7d1febc`](https://github.com/CleverCloud/clever-client.js/commit/7d1febc364fb9bbd8e909cfb3c1e42e490e8873b) - Call the `onError` hook once per error, even when it rejects several `send()` calls

  Resolving the owner or add-on id of a command used to report a failure twice. Identical `GET` requests sent at the same time share one request, and used to report a network failure or a timeout once per call. An HTTP error response is still reported once per call.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`815a84a`](https://github.com/CleverCloud/clever-client.js/commit/815a84a0a66f060628bc286daed9b482cb43f89e) - Treat an option set to `undefined` in a request or stream configuration as an absent option

  It now keeps the value it would have without it. `{ signal: controller?.signal }` without a controller used to drop the `signal` of `defaultRequestConfig`, so aborting that signal no longer aborted the request. Likewise, `timeout: undefined` made a request fail at once with `TIMEOUT_EXCEEDED`, and `isCorsEnabled: undefined` overrode the value a command needs.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`7da0732`](https://github.com/CleverCloud/clever-client.js/commit/7da07323ef207b3bcc09c748fb76277d7b2f109f) - Keep a stream from connecting once `close()` was called

  A stream closed right after `start()`, or while it reconnected, could still connect and stay open with no listeners.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`d41c56e`](https://github.com/CleverCloud/clever-client.js/commit/d41c56e86960ac616275b8379469cc3d8b01c6da) - Disable the retries of a stream when its configuration sets `retry` to `null`

  Both `client.stream(command, { retry: null })` and `defaultStreamConfig: { retry: null }` used to keep retrying with the retry configuration they were meant to override.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`2e2b2f0`](https://github.com/CleverCloud/clever-client.js/commit/2e2b2f0dd4486feeaf1ba9e24ce220097408b9bb) - Close a stream when the `signal` of its request aborts, whenever it aborts

  `start()` now rejects with `signal.reason` as soon as the signal aborts: before the stream starts, while it reads events, while it is paused, or while it waits to reconnect. The stream used to ignore a signal aborted before it started. An abort while reading failed with `SSE_SERVER_ERROR`, or reconnected with a `retry` configuration. An abort while paused or waiting to reconnect only closed the stream at the next attempt.

- [#238](https://github.com/CleverCloud/clever-client.js/pull/238) [`7cb3fb2`](https://github.com/CleverCloud/clever-client.js/commit/7cb3fb2adf4c0e34a3a8c7266e7216024da51538) - Keep `resume()` from opening a second connection while a stream waits to reconnect

  Both connections delivered their events, and `close()` left one of them open.

## 12.6.4

### Patch Changes

- [`3ffd16d`](https://github.com/CleverCloud/clever-client.js/commit/3ffd16d458786579ebbad7fb0e1dde43e24369da) - Fix the defects left behind by the command sweep of [#231](https://github.com/CleverCloud/clever-client.js/issues/231)

## 12.6.3

### Patch Changes

- [#231](https://github.com/CleverCloud/clever-client.js/pull/231) [`92cbd7d`](https://github.com/CleverCloud/clever-client.js/commit/92cbd7d9bb6b7fdd4d9f28f568bf130e6ed3760a) - Send one summary request instead of one per command when resolving ids concurrently

  `CcApiClient` fills in the `ownerId` a command needs, and translates between the two add-on id
  formats, from an index it builds from the organisation summary. Sending several commands at once on
  a cold index used to request that summary once per command. They now share a single request.

- [#231](https://github.com/CleverCloud/clever-client.js/pull/231) [`e92394f`](https://github.com/CleverCloud/clever-client.js/commit/e92394f75b940c69e25464b730d87ddb0dab396b) - Add the missing commands to the new client, and align the existing ones on the same conventions

  The commands under `@clevercloud/client/cc-api-commands/` now cover the endpoints that had no command
  yet. The ones that already existed were reviewed as a whole: their names, their inputs, their outputs
  and their error codes follow the same rules across the client. Several of them changed shape in the
  process.

## 12.6.2

### Patch Changes

- [#229](https://github.com/CleverCloud/clever-client.js/pull/229) [`c0b1c21`](https://github.com/CleverCloud/clever-client.js/commit/c0b1c215df8c6037b5e5fa5abd844bcff6c84173) - Release git tags are now prefixed with `v`

  Releases are now published with Changesets instead of release-please. The only user-visible consequence is the git tag format: tags are now named `v12.6.1` instead of `12.6.1`. Anything pinning this package by git tag (submodules, install-from-git URLs, CI checkouts) needs to be updated accordingly. The npm package name and its versioning scheme are unchanged.

## [12.6.1](https://github.com/CleverCloud/clever-client.js/compare/12.6.0...12.6.1) (2026-07-03)

### 🐛 Bug Fixes

- **esm:** never cache a rejected promise in withCache() ([307a9da](https://github.com/CleverCloud/clever-client.js/commit/307a9dabca04b6a0ff5fa74b3f877d295d6de8ff))
- **request:** never cache 5xx responses in requestWithCache ([aeaf807](https://github.com/CleverCloud/clever-client.js/commit/aeaf807c93464fb4ba7a91764768cd894bb0dd4c))

## [12.6.0](https://github.com/CleverCloud/clever-client.js/compare/12.5.1...12.6.0) (2026-06-29)

### 🚀 Features

- **domains:** add domainToUrl helper ([f98df3a](https://github.com/CleverCloud/clever-client.js/commit/f98df3a94cacd9bd37245154a108f566e0a70dc7))

### 🐛 Bug Fixes

- **domains:** require label boundary in isTestDomain ([27f330d](https://github.com/CleverCloud/clever-client.js/commit/27f330d9d81108ef8c4a0053e9ee18a0cb3cd7f5))

## [12.5.1](https://github.com/CleverCloud/clever-client.js/compare/12.5.0...12.5.1) (2026-06-25)

### 🐛 Bug Fixes

- **network-group:** normalize `member.kind` field ([734c2d0](https://github.com/CleverCloud/clever-client.js/commit/734c2d0e5b798dbd180d732bbf55f635c0d205db))

## [12.5.0](https://github.com/CleverCloud/clever-client.js/compare/12.4.0...12.5.0) (2026-06-02)

### 🚀 Features

- **metrics:** add command to fetch HTTP status code distribution ([f640219](https://github.com/CleverCloud/clever-client.js/commit/f640219a18cde4d544d44ede743fec2a272a89a5))
- **metrics:** add command to fetch the requests heat map ([84dc71c](https://github.com/CleverCloud/clever-client.js/commit/84dc71c93d9415148a82f3a2382b133a1a246912))
- **metrics:** add command to stream live requests ([8a27505](https://github.com/CleverCloud/clever-client.js/commit/8a2750585f79b5e5504a4e75808cc5432f4a6501))
- **metrics:** allow converting metric timestamps to milliseconds or microseconds ([966a31d](https://github.com/CleverCloud/clever-client.js/commit/966a31daafce9781afd7b320a8f100b3db8c66ce))
- **metrics:** migrate warp token command to v4 stats API ([25adb84](https://github.com/CleverCloud/clever-client.js/commit/25adb8443c0995e943e97bf67da886d07818e4db))

## [12.4.0](https://github.com/CleverCloud/clever-client.js/compare/12.3.1...12.4.0) (2026-05-21)

### 🚀 Features

- **cc-client:** add `dedupe` feature to request config ([1a5d835](https://github.com/CleverCloud/clever-client.js/commit/1a5d835574501ffb42b1025d0c5e69e62901ba01))

### 🐛 Bug Fixes

- **cc-client:** cache & dedupe query params properly ([7762c5b](https://github.com/CleverCloud/clever-client.js/commit/7762c5b9072389114ebb693b7deb9f7c457561de)), closes [#213](https://github.com/CleverCloud/clever-client.js/issues/213)
- **Otoroshi Commands:** remove `environment` and add `api.swaggerUrl` ([88e3a5c](https://github.com/CleverCloud/clever-client.js/commit/88e3a5c6ef27667a935f46dbc2518931aec5d838))

## [12.3.1](https://github.com/CleverCloud/clever-client.js/compare/12.3.0...12.3.1) (2026-05-13)

### 🐛 Bug Fixes

- **application-commands:** support `ftp` applications ([c43d119](https://github.com/CleverCloud/clever-client.js/commit/c43d119a7aed8383311e7c7b05748424d372de3b)), closes [#209](https://github.com/CleverCloud/clever-client.js/issues/209)
- **cc-api-client:** use deletionDate from payload for instance deletionDate ([d4d5ddd](https://github.com/CleverCloud/clever-client.js/commit/d4d5ddddbcde48a2f32a48ea140f63a4a9fe4b7a))

## [12.3.0](https://github.com/CleverCloud/clever-client.js/compare/12.2.0...12.3.0) (2026-04-27)

### 🚀 Features

- **cc-api-client:** expose resourceIdResolver as a public getter ([7d27bea](https://github.com/CleverCloud/clever-client.js/commit/7d27bea4e4b00fbf9dfbce8fb26691e13ac1e189))

### 🐛 Bug Fixes

- **network-group:** allow using `realId` to add addons as members ([1ddf53a](https://github.com/CleverCloud/clever-client.js/commit/1ddf53a5839768e92e36c174f907bc7558765648)), closes [#204](https://github.com/CleverCloud/clever-client.js/issues/204)

## [12.2.0](https://github.com/CleverCloud/clever-client.js/compare/12.1.0...12.2.0) (2026-04-22)

### 🚀 Features

- **network-groups:** add helpers to filter out unsupported add-ons ([11cda0e](https://github.com/CleverCloud/clever-client.js/commit/11cda0eabbb574148fcf0dde77cf108955629271))

## [12.1.0](https://github.com/CleverCloud/clever-client.js/compare/12.0.0...12.1.0) (2026-04-01)

### 🚀 Features

- **keycloak:** add keycloak commands ([a51a193](https://github.com/CleverCloud/clever-client.js/commit/a51a193bc9fc01f2304f72c6fa615b58289d3768)), closes [#156](https://github.com/CleverCloud/clever-client.js/issues/156)
- **matomo:** add `RebootMatomoCommand` & `RebuildMatomoCommand` ([e27a368](https://github.com/CleverCloud/clever-client.js/commit/e27a3683f4d6cee00882b46bef7934aa9663de6e)), closes [#156](https://github.com/CleverCloud/clever-client.js/issues/156)
- **matomo:** add `resouce.kvId` to `GetMatomoInfoCommand` output ([a48b8d0](https://github.com/CleverCloud/clever-client.js/commit/a48b8d0f577a5204b4944d470d91c75e4a681169))
- **metabase:** add commands ([106437b](https://github.com/CleverCloud/clever-client.js/commit/106437b974dda4eeda596c2ecb60ab6b6e775689)), closes [#156](https://github.com/CleverCloud/clever-client.js/issues/156)
- **otoroshi:** add commands ([bac615d](https://github.com/CleverCloud/clever-client.js/commit/bac615d076c869b7accefc455e241b1a2bc19943)), closes [#156](https://github.com/CleverCloud/clever-client.js/issues/156)

### 🐛 Bug Fixes

- **events:** use ws:// when API host is http:// (dev mode support) ([ced37b3](https://github.com/CleverCloud/clever-client.js/commit/ced37b35f7eaa99697aabaff3fde31da1f457f49))
- **GetMatomoInfoCommand:** stop sorting available versions ([57fbc9e](https://github.com/CleverCloud/clever-client.js/commit/57fbc9e5476a4c8203c2d3face0a86a71bf2e7d2))

## [12.0.0](https://github.com/CleverCloud/clever-client.js/compare/11.5.0...12.0.0) (2026-03-17)

### ⚠ BREAKING CHANGES

- **network-group:** use text/plain Accept header for WireGuard configuration endpoint

### 🐛 Bug Fixes

- **network-group:** use text/plain Accept header for WireGuard configuration endpoint ([9ac9354](https://github.com/CleverCloud/clever-client.js/commit/9ac9354ddd993ac0872c13da04e0fc2023e1453e))

## [11.5.0](https://github.com/CleverCloud/clever-client.js/compare/11.4.1...11.5.0) (2026-03-05)

### 🚀 Features

- **cc-api:** add `GetNetworkGroupWireguardConfigurationUrlCommand` ([22374c9](https://github.com/CleverCloud/clever-client.js/commit/22374c94b183a3880006f5b0f007d8b8a79e06c7))

## [11.4.1](https://github.com/CleverCloud/clever-client.js/compare/11.4.0...11.4.1) (2026-02-18)

### 🐛 Bug Fixes

- **deployment:** deployment commit id can be undefined ([e29eee3](https://github.com/CleverCloud/clever-client.js/commit/e29eee389927ad365791212abf32521be9fb83b0))
- **e2e:** increase timeouts to handle slow API responses ([c52ffd6](https://github.com/CleverCloud/clever-client.js/commit/c52ffd6193712d020298fa3eeb1609f5333814ee))
- **e2e:** use Promise.allSettled in cleanup to prevent early abort ([37c49fb](https://github.com/CleverCloud/clever-client.js/commit/37c49fb29beab7bc4d43cd3034c3ca659320b7dc))

## [11.4.0](https://github.com/CleverCloud/clever-client.js/compare/11.3.0...11.4.0) (2025-12-15)

### 🚀 Features

- **cc-api/commands:** add `GetZoneCommand` ([c16a46b](https://github.com/CleverCloud/clever-client.js/commit/c16a46b5a7f568120d04e83190fcb4b58d9cebd7))
- **esm/api/v4/product:** add optional `ownerId` queryParam to `getZone` ([a0325b6](https://github.com/CleverCloud/clever-client.js/commit/a0325b6a74f999315d565128da4668a17e8922f0))

## [11.3.0](https://github.com/CleverCloud/clever-client.js/compare/11.2.1...11.3.0) (2025-11-14)

### 🚀 Features

- **base-client:** add sse support ([12cd0f3](https://github.com/CleverCloud/clever-client.js/commit/12cd0f320b1effe2994898fa5db869726f38ae16))
- **cc-api-client:** add logs stream commands ([0b9bb35](https://github.com/CleverCloud/clever-client.js/commit/0b9bb35f3d57dbc365b8db69395161f45a41b64b))

## [11.2.1](https://github.com/CleverCloud/clever-client.js/compare/11.2.0...11.2.1) (2025-11-13)

### 🐛 Bug Fixes

- add missing package-lock update ([4808b4b](https://github.com/CleverCloud/clever-client.js/commit/4808b4b004026636cedcd25fbd0b86a43fd81710))
- **sse:** only update lastId for non-empty event IDs ([aa1fab8](https://github.com/CleverCloud/clever-client.js/commit/aa1fab88c020f85122f45cc8a1ffff8c23900393))

## [11.2.0](https://github.com/CleverCloud/clever-client.js/compare/11.1.1...11.2.0) (2025-09-16)

### 🚀 Features

- add publicGitRepositoryUrl support ([c7d5b41](https://github.com/CleverCloud/clever-client.js/commit/c7d5b412409e127c6de13749d12ca786d72c9e4d)), closes [#166](https://github.com/CleverCloud/clever-client.js/issues/166)
- reduce CreateApplicationCommandInput required params ([f178581](https://github.com/CleverCloud/clever-client.js/commit/f178581746e24d16f92ea4ace7d860b83954a829))

### 🐛 Bug Fixes

- correctly rebuild apps ([762e131](https://github.com/CleverCloud/clever-client.js/commit/762e131efb005a797d8695e1469a893c209d0fac))

## [11.1.1](https://github.com/CleverCloud/clever-client.js/compare/11.1.0...11.1.1) (2025-09-11)

### 🐛 Bug Fixes

- set required node version to `&gt;=22` ([4e8c395](https://github.com/CleverCloud/clever-client.js/commit/4e8c3955dc6a5c3c75bc2be63f9a10a408d377e5))

## [11.1.0](https://github.com/CleverCloud/clever-client.js/compare/11.0.1...11.1.0) (2025-09-10)

### 🚀 Features

- implement base client library ([46bde34](https://github.com/CleverCloud/clever-client.js/commit/46bde344e4d25094617834be871e145c2b06f60d))
- implement cc-api client ([dfb9d91](https://github.com/CleverCloud/clever-client.js/commit/dfb9d91c7ad1bbf39e2d19d916b3aa378cc9f96a))
- implement cc-api-bridge client ([7f6342d](https://github.com/CleverCloud/clever-client.js/commit/7f6342ddfc66922e4256d0a9911c2af5d35cddc0))
- implement redis-http client ([f83ebcf](https://github.com/CleverCloud/clever-client.js/commit/f83ebcfecb44f41f440c76cf5fc0e68b40d12c17))

### 🐛 Bug Fixes

- fix some types ([884a1e4](https://github.com/CleverCloud/clever-client.js/commit/884a1e4e31c77be032e89d5bc72f3432cf9ec2d8))
- **legacy:** make the id param optional when handling /self and /organisations/:XXX ([1734ef0](https://github.com/CleverCloud/clever-client.js/commit/1734ef0c263a742cfce656024bb4b138c196391f))

## [11.0.1](https://github.com/CleverCloud/clever-client.js/compare/11.0.0...11.0.1) (2025-06-30)

### 🐛 Bug Fixes

- fix plaintext OAuth for old logs and event API ([1c2c7d3](https://github.com/CleverCloud/clever-client.js/commit/1c2c7d3d004e78a6a1448aade1aec2f9b49b08bb))

## [11.0.0](https://github.com/CleverCloud/clever-client.js/compare/10.1.0...11.0.0) (2025-06-30)

### ⚠ BREAKING CHANGES

- this requires Node.js 21+ if you use the event API You also need to these imports:
  - `@clevercloud/client/esm/streams/events.browser.js`
  - `@clevercloud/client/esm/streams/events.node.js`
    to this:
  - `@clevercloud/client/esm/streams/events.js`

### 🚀 Features

- add API call analysis scripts ([49f01da](https://github.com/CleverCloud/clever-client.js/commit/49f01da276afd1494ee5e7402dc6f0c3550d451f))
- use OAuth plaintext instead of hmac512 and remove `oauth-1.0a` ([e2a6886](https://github.com/CleverCloud/clever-client.js/commit/e2a6886c3029a7536bda4af242e4cf484b926422))

### 🧹 Miscellaneous Chores

- replace `ws` with native WebSocket support for Node.js ([e8dbfe3](https://github.com/CleverCloud/clever-client.js/commit/e8dbfe3dbf3d1190fc74a4c14a9def00f023079c))

## 10.1.0 (2025-04-04)

- feat(zones): add ownerId query param (#141)
- fix: use correct query param name for fetchHeatmapPoints

## 10.0.0 (2025-03-25)

### ⚠ BREAKING CHANGES

- build: remove cjs client generation (#124)
- chore(legacy-client): remove legacy client (#125)
- chore(access-logs-metrics): remove useless functions

### Features

- logs: introduce new `ResourceLogStream` class for new SSE addon logs

### Refactor

- build: add prettier (#121)
- build: upgrade eslint (#122)
- build: add typechecking (#123)

## 9.2.1 (2025-03-04)

- fix: fix grafana management methods

## 9.2.0 (2025-02-26)

- feat: add `stats.fetchHeatmapPoints`
- feat: add `saas.resetGrafanaOrganisation`
- feat: add `saas.deleteGrafanaOrganisation`
- feat: add `saas.createGrafanaOrganisation`
- feat: add `saas.getGrafanaOrganisation`
- feat: add `billing.getPriceSystem`
- feat: add `instance.getAllApplicationInstances`
- feat: add `loadBalancers.getDefaultLoadBalancersDnsInfo`
- feat: add `saas.getHeptapodPricePrevision`
- feat: add `providers.getEsOptionsFlavors`
- feat: add `materia.getMateriaKvInfo`
- feat: add `billing.getOrganisationPriceSystem`
- feat: add `billing.getCreditsSummary`
- chore: include esm/api in sources
- refactor(diag-domain-config.types): remove `private` from `DiagSummary`

## 9.1.0 (2024-10-16)

- feat(esm/utils): add `diagDomainConfig`

## 9.0.0 (2024-09-11)

⚠ BREAKING CHANGES

- refactor(oauth): rely on global crypto instead of using a conditionnal `import('node:crypto')`

## 8.3.0 (2024-06-26)

- feat(streams): new accesslogs API
- feat(sse): flatten reason object and add a mandatory type

## 8.2.0 (2024-02-27)

- feat: allow error handling from legacy client
- feat: support repeatable query params
- fix(sse): fix OAuth signature when a query param is repeated

## 8.1.2 (2024-02-15)

- fix(stream): fix query params with ApplicationLogStream

## 8.1.1 (2024-02-13)

- fix(sse): use query parameters in OAuth signature

## 8.1.0 (2024-02-07)

- fix(stream): consider `ENOTFOUND` (macOS DNS error) as retryable for ApplicationLogStream
- feat(stream): make `retryCount` public on ApplicationLogStream
- fix(stream): prevent uncaught errors on retry with ApplicationLogStream (firefox)
- fix(stream): consider browser network errors as retryable
- feat(stream): add a `connectionTimeout` param on ApplicationLogStream (default: 5s)

## 8.0.3 (2024-01-30)

- chore: make the options param of the on method optional
- fix: always clear timeouts in `stream.abstract` close method (logs SSE and events WS)
- fix: various fixes on ApplicationLogStream (see https://github.com/CleverCloud/clever-client.js/pull/93)
  - introduce new errors `NetworkError`, `HttpError` with `status` property and `ServerError`
  - Clear heartbeat `setInterval` properly
  - Make sure `start.then()` resolves with a `reason` not being an `Error` object
  - Make sure `start.catch()` rejects with an `Error` object
  - Fix the `getBytes` bug
  - Fix the `last-event-id`
  - Remove the double retry caused by inner pause/resume
  - Fix lastContact when no logs are emitted
  - Mark some errors as retryable and some not

### For devs

- test: introduce a test suite for ApplicationLogStream

## 8.0.2 (2023-10-31)

- fix: abort controller behaviour with `sse-parse` used by `ApplicationLogsStream` (Node.js < 18.16)

## 8.0.1 (2023-10-17)

- adjust esm/cjs build to transform dynamic imports into Node.js compatible syntax

## 8.0.0 (2023-10-17)

### ⚠ BREAKING CHANGES

- Update project to Node.js 18.5
- Replace `oauth.browser.js` and `oauth.node.js` with one browser/Node.js compatible file: `oauth.js`
  - You may need to adjust your bundler's settings to assume `crypto` as a global
- Delete `request.superagent.js` and make `request.fetch.js` compatible with Node.js
- Move project from CJS to ESM
  - Files are is still distributed in `esm` and `cjs` directories
  - The `cjs` will be removed in a later major release
  - There are still some Node.js specific files we need to replace with browser/Node.js compatible versions

### Features

- Introduce new `ApplicationLogsStream` class for new SSE logs (v4)

## 7.11.0 (2023-01-09)

- Improve error handling on fetch request
- Generate-client:
  - Handle invalid `delete` function name
  - Handle `requestBody.content` when only described as a `$ref`

## 7.10.0 (2022-03-23)

- Add new utils `getOrgaPaymentMethodsError` and `getAllOrgaPaymentMethodsErrors`

## 7.9.0 (2022-02-24)

- Change OVD `openapi.json` URL

## 7.8.1 (2022-02-15)

- Rollback `cc-client-version` header for all calls

## 7.8.0 (2022-02-15)

- Add support for remote OVD OpenAPI
- Add `cc-client-version` header for all calls
- Add network group routes in `api/v4/network-group.js`

## 7.7.0 (2022-01-05)

- utils/env-var:
  - add a json parser and return valid values
  - add a strict mode validation
  - add a warning error for Java validation

## 7.6.0 (2021-08-03)

- Add Jenkins addon provider v4 endpoint to get available updates
  - Add `GET /v4/addon-providers/jenkins/addons/{addonIdOrRealId} in `api/v4/addon-providers.js`with`
    getJenkinsUpdates()`

## 7.5.0 (2021-06-30)

- Add new addon providers v4 endpoints
  - Add `GET /v4/addon-providers/{addonProviderId}/addons/{addonIdOrRealId} in `api/v4/addon-providers.js`with`
    getAddon()`
  - Add `GET /v4/addon-providers/{addonProviderId}/clusters/{clusterId} in `api/v4/addon-providers.js`with`
    getCluster()`

## 7.4.0 (2021-04-13)

- Add new billing API endpoints
  - Add `GET /organisations/{id}/namespaces` in `api/v4/billing.js` with `getNamespaces()`
  - Add `GET /billing/organisations/{id}/invoices` in `api/v4/billing.js` with `getAllInvoices()`
  - Add `GET /billing/organisations/{id}/invoices/unpaid` in `api/v4/billing.js` with `getAllUnpaidInvoices()`
  - Add `GET /billing/organisations/{id}/invoices/{invoiceNumber}{type}` in `api/v4/billing.js` with `getInvoice()`
  - Add `GET /billing/organisations/{id}/payments/methods` in `api/v4/billing.js` with `getPaymentMethods()`
  - Add `POST /billing/organisations/{id}/payments/methods` in `api/v4/billing.js` with `createPaymentMethod()`
  - Add `PUT /billing/organisations/{id}/payments/methods/default` in `api/v4/billing.js`
    with `setDefaultPaymentMethod()`
  - Add `DELETE /billing/organisations/{id}/payments/methods/{methodId}` in `api/v4/billing.js`
    with `deletePaymentMethod()`
  - Add `POST /billing/organisations/{id}/invoices/{invoiceNumber}/payments/paypal` in `api/v4/billing.js`
    with `initPaypalPayment()`
  - Add `PUT /billing/organisations/{id}/invoices/{invoiceNumber}/payments/paypal/{payerId}` in `api/v4/billing.js`
    with `authorizePaypalPayment()`
  - Add `POST /billing/organisations/{id}/invoices/{invoiceNumber}/payments/stripe` in `api/v4/billing.js`
    with `initStripePayment()`
  - Add `PUT /billing/organisations/{id}/invoices/{invoiceNumber}/payments/stripe/{paymentId}` in `api/v4/billing.js`
    with `authorizeStripePayment()`
  - Add `GET /billing/organisations/{id}/payments/stripe/intent` in `api/v4/billing.js` with `getStripePaymentIntent()`

## 7.3.2 (2021-03-05)

- Update superagent

## 7.3.1 (2021-03-05)

- Update dependencies

## 7.3.0 (2021-03-05)

- Add `execWarpscript()` function for browsers with fetch
- Add new Warp10 requests around access logs
  - `getStatusCodesFromWarp10()`
  - `getRequestsFromWarp10()`
  - `getAccessLogsHeatmapFromWarp10()`
  - `getAccessLogsDotmapFromWarp10()`
- Add `withCache()` helper function
- Add `withOptions()` helper function
- Add timeout support for browser based request (API and Warp10)

## 7.2.0 (2021-01-26)

- Add new addon-providers API `GET /v4/addon-providers/{providerId}` in `api/v4/addon-providers.js`
  with `getAddonProvider()`.
- Fix client generation with new `/v4` routes

## 7.1.0 (2020-11-26)

- Expose app statuses

## 7.0.0 (2020-10-05)

- replace jest by [@web/test-runner](https://modern-web.dev/guides/test-runner/getting-started/)
- Add new zones API `GET /v4/product/zones` in `api/v4/product.js` with `getAllZones()`.

### ⚠️ BREAKING CHANGES

- Move `GET /products/zones` to `api/product` with `getAllZones()`
  - Used to be `api/unknown` with `todo_getZones()`

In order to support both v2 _and_ v4 endpoints we changed the way we handle the version prefix.

- You no longer need to configure it as part of the `API_HOST` when you call `prefixUrl(API_HOST)` in
  your `sendToApi()`.
- You only need to defined the origin with no trailing slash. Example for production: `'https://api.clever-cloud.com'`.
- All v2 service modules that you imported from `esm/api` or `cjs/api` were moved to `esm/api/v2` or `cjs/api/v2`.

## 6.0.0 (2020-05-26)

- Add exponential backoff to the newly refactored `LogsStream` and `EventsStream`.
- Add docs about how to use those streams.

### ⚠️ BREAKING CHANGES

- Expose logs with a new `EventEmitter`/`EventTarget` compatible API
- Expose events with a new `EventEmitter`/`EventTarget` compatible API

## 5.1.0 (2020-03-27)

- Add `payment` param to `addTcpRedir()` in `api/application`

## 5.0.1 (2020-03-27)

Fix missing `/self` vs `/organisations/{id}`:

- Rename `POST /self/addons/preorders` to `api/addon` with `preorder()`
  - Used to be `api/addon` with `todo_preorderSelfAddon()`
- Rename `GET /organisations/{id}/applications/{appId}/deployments/{deploymentId}/instances` to `api/application`
  with `cancelDeployment()`
  - Used to be `api/application` with `getAllDeploymentInstances()`

## 5.0.0 (2020-03-27)

### ⚠️ BREAKING CHANGES

- Rename `POST /organisations/{id}/addons/preorders` to `api/addon` with `preorder()`
  - Used to be `api/addon` with `todo_preorderAddonByOrgaId()`
- Move `GET /products/addonproviders` to `api/product` with `getAllAddonProviders()`
  - Used to be `api/unknown` with `todo_getAddonProviders()`
- Move `GET /products/prices` to `api/product` with `getCreditPrice()`
  - Used to be `api/unknown` with `todo_getExcahngeRates()`
- Rename `GET /self/applications/{appId}/deployments/{deploymentId}/instances` to `api/application`
  with `cancelDeployment()`
  - Used to be `api/application` with `getAllDeploymentInstances()`

## 4.2.0 (2020-03-26)

- Add `GET /organisations/{id}/namespaces` in `api/organisation.js` with `getNamespaces()`
- Add `GET /organisations/{id}/applications/{appId}/tcpRedirs` in `api/application.js` with `getTcpRedirs()`
- Add `POST /organisations/{id}/applications/{appId}/tcpRedirs` in `api/application.js` with `addTcpRedir()`
- Add `DELETE /organisations/{id}/applications/{appId}/tcpRedirs/{sourcePort}` in `api/application.js`
  with `removeTcpRedir()`

## 4.1.0 (2020-03-20)

- Add `delay` param to `getContinuousAccessLogsFromWarp10()`

## 4.0.0 (2020-03-19)

### ⚠️ BREAKING CHANGES

Seems like a milliseconds API for access logs on Warp10 was not a good idea.
We changed it to be in microseconds and update the date util.

- Make inner `getAccessLogsFromWarp10()` accept `from` and `to` in microseconds.
- Make `getAccessLogsFromWarp10InBatches()` accept `from` and `to` in microseconds.
- Rename date util `toISOStringWithMicrosecondPrecision()` into `toMicroIsoString()`.
- Remove date util `asWarp10Timespan()`.
- Remove date util `ONE_HOUR`.
- Introduce date util `toMicroTimestamp()`.
- Introduce date util `ONE_HOUR_MICROS`.
- Introduce date util `ONE_SECOND_MICROS`.

## 3.1.2 (2020-03-18)

- Fix access logs continuous mechanism in `getContinuousAccessLogsFromWarp10()` use microseconds precision

## 3.1.1 (2020-03-18)

- Fix access logs continuous mechanism in `getContinuousAccessLogsFromWarp10()`

## 3.1.0 (2020-03-18)

- Add `GET /w10tokens/accessLogs/read/{orgaId}` in `api/warp-10.js` with `getWarp10AccessLogsToken()`
- Add access-logs requests (via Warp10) in `access-logs.js`
  - `getAccessLogsFromWarp10InBatches()` to fetch history access logs in batches (1h windows)
  - `getContinuousAccessLogsFromWarp10()` to fetch contiuous access logs in small batches
- Add `execWarpscript()` function for node with superagent
- Update `prefixUrl()`, when `url` is `undefined` it defaults to `''`
- Update dev and peer deps

## 3.0.0 (2020-03-06)

### ⚠️ BREAKING CHANGES

- Fix the serialization/parsing of env-vars

Please read [PR 18](https://github.com/CleverCloud/clever-client.js/pull/18) for more details.

## 2.3.1 (2020-03-02)

- request.superagent: expose an option to retry
- request.superagent: handle ECONNRESET errors

## 2.3.0 (2020-02-11)

- Remove es-addon specific routes

## 2.2.0 (2020-02-06)

- API endpoints update
- Add manual endpoints (backups and provider)
- fix: request.superagent can now return raw text if it's not `content-type: application/json`.

## 2.1.0 (2019-12-13)

- API endpoints update

## 2.0.1 (2019-09-23)

- Expose full responseBody on errors

## 2.0.0 (2019-09-20)

- Add app-status utils

## 2.0.0-beta.8 (2019-09-03)

- Fix JSON parsing with response Content-Type: application/json; charset=utf8 for real

## 2.0.0-beta.7 (2019-09-02)

- Fix JSON parsing with response Content-Type: application/json; charset=utf8

## 2.0.0-beta.6 (2019-09-02)

- Fix PUT /self/keys
- Fix PUT .../avatar

## 2.0.0-beta.5 (2019-08-30)

- Fix nonce manual usage

## 2.0.0-beta.4 (2019-08-28)

- Fix SSE (add a timeout when opening a stream)

## 2.0.0-beta.3 (2019-08-23)

- Remove some console.log

## 2.0.0-beta.2 (2019-08-23)

- Expose better helpers for streams (events and logs) for (browsers and node)

## 2.0.0-beta.1 (2019-08-02)

- Fix logs query param deployment_id naming

## 2.0.0-beta.0 (2019-08-01)

- Expose user.getSummary()
- Remove legacy getAuthorization()
- Replace request with superagent
- Provide error id on response.id (lecagy reasons)
- Make sure /cjs is cleared when invoking task "generate-cjs-modules"
- Expose helpers for WebSockets and ServerSentEvents endpoints
- Move some function in "product" service
- Add possibility to merge live OpenAPI doc with custom definitions (temporary lol)
- Use 'oauth-1.0a' for timestamps and nonce for anonymous requests
- Improve request support and error handling (browser & node)

## 1.0.1 (2019-07-25)

- Fix JSON handling for node (request.request.js)

## 1.0.0 (2019-07-25)

- utils/env-vars: utils/env-var: sort variables by name (`parseRaw` and `toNameEqualsValueString`)

## 1.0.0-beta.0 (2019-07-22)

First public stable release

- Exposes new thin ES6 class based and tree-shakable client
- Exposes legacy client (reusing new client under the hood)
