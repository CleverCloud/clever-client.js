import type { NewScenario } from '@clevercloud/doublure';
import { doublureHooks } from '@clevercloud/doublure/testing';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CcAuthApiToken } from '../../../src/lib/auth/cc-auth-api-token.ts';
import type { CcAuth } from '../../../src/lib/auth/cc-auth.ts';
import { CcClient } from '../../../src/lib/cc-client.ts';
import { CompositeCommand, SimpleCommand } from '../../../src/lib/command/command.ts';
import { CcClientError, CcHttpError } from '../../../src/lib/error/cc-client-errors.ts';
import { HeadersBuilder } from '../../../src/lib/request/headers-builder.ts';
import { QueryParams } from '../../../src/lib/request/query-params.ts';
import { get, post } from '../../../src/lib/request/request-params-builder.ts';
import { CcStream } from '../../../src/lib/stream/cc-stream.ts';
import type { CcStreamConfig, CcStreamRequestFactory } from '../../../src/lib/stream/cc-stream.types.ts';
import { StreamCommand } from '../../../src/lib/stream/stream-command.ts';
import { safeUrl } from '../../../src/lib/utils.ts';
import type { CcClientConfig, CcClientParamsTransformer } from '../../../src/types/client.types.ts';
import type { OnRequestHook, OnResponseHook } from '../../../src/types/hook.types.ts';
import type { CcRequestParams } from '../../../src/types/request.types.ts';
import { expectPromiseThrows } from '../../lib/expect-utils.ts';
import { brandAsForeignCopy } from '../../lib/foreign-copy.ts';

// oxlint-disable-next-line typescript/no-explicit-any
export abstract class TestSimpleCommand extends SimpleCommand<'test', void, any> {
  get api(): 'test' {
    return 'test';
  }
}

// oxlint-disable-next-line typescript/no-explicit-any
export abstract class TestCompositeCommand extends CompositeCommand<'test', void, any> {
  get api(): 'test' {
    return 'test';
  }
}

export abstract class TestStreamCommand extends StreamCommand<'test', void, CcStream> {
  get api(): 'test' {
    return 'test';
  }

  createStream(requestFactory: CcStreamRequestFactory, config: CcStreamConfig): CcStream {
    return new CcStream(requestFactory, config);
  }
}

function simpleCommand(requestsParams: Partial<CcRequestParams>): TestSimpleCommand {
  return new (class MyCommand extends TestSimpleCommand {
    toRequestParams() {
      return requestsParams;
    }
  })();
}

function idempotentSimpleCommand(requestsParams: Partial<CcRequestParams>): TestSimpleCommand {
  return new (class MyCommand extends TestSimpleCommand {
    toRequestParams() {
      return requestsParams;
    }

    override isIdempotent(): boolean {
      return true;
    }
  })();
}

function compositeCommand(result: unknown): TestCompositeCommand {
  return new (class MyCommand extends TestCompositeCommand {
    async compose() {
      return Promise.resolve(result);
    }
  })();
}

function streamCommand(requestsParams: Partial<CcRequestParams>): TestStreamCommand {
  return new (class MyCommand extends TestStreamCommand {
    toRequestParams() {
      return requestsParams;
    }
  })();
}

/**
 * The params transformer of every client of these tests, so that vitest can spy on it or mock it.
 */
const paramsTransformer: CcClientParamsTransformer<'test'> = {
  transformParams: (command) => Promise.resolve(command.params),
};

describe('clever-client', () => {
  let client: CcClient<'test'>;
  let newScenario: NewScenario;
  let closeStream: (() => void) | undefined;

  const hooks = doublureHooks();

  function createClient(config?: Omit<CcClientConfig, 'baseUrl'>, auth?: CcAuth): CcClient<'test'> {
    return new CcClient({ ...config, baseUrl: newScenario.mockClient.baseUrl }, auth, paramsTransformer);
  }

  function startStream(stream: CcStream) {
    const result = stream.start();
    closeStream = () => {
      stream.close();
    };
    return result;
  }

  beforeAll(async () => {
    newScenario = await hooks.before();
    client = createClient();
  });
  beforeEach(hooks.beforeEach);
  afterEach(() => {
    vi.restoreAllMocks();
    closeStream?.();
  });
  afterAll(hooks.after);

  describe('simple command', () => {
    it('should call `paramsTransformer.transformParams` method with right params', async () => {
      const spy = vi.spyOn(paramsTransformer, 'transformParams');
      const command = simpleCommand(get('/path/subPath'));

      const requestConfig = {};

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200, body: 'hello' })
        .thenCall(() => client.send(command, requestConfig));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe(command);
      expect(spy.mock.calls[0][1]).toBe(requestConfig);
    });

    it('should send the request built from `command.toRequestParams()`', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command, {}));

      expect(spy).toHaveBeenCalledTimes(1);
      const request = spy.mock.calls[0][1];
      expect(request.method).toBe('GET');
      expect(request.url).toBe(`${newScenario.mockClient.baseUrl}/path/subPath`);
      // the command declares nothing, so it is not replayable
      expect(request.isIdempotent).toBe(false);
    });

    it('should call `command.toRequestParams` method with the transformed params', async () => {
      const transformedParams = { transformed: 'params' };
      vi.spyOn(paramsTransformer, 'transformParams').mockReturnValue(Promise.resolve(transformedParams));

      const command = simpleCommand(get('/path/subPath'));
      const spy = vi.spyOn(command, 'toRequestParams');

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe(transformedParams);
    });

    it('should apply the adjuster the stream gives to its factory, before the request hook', async () => {
      const onRequest = vi.fn<OnRequestHook>();
      const client = createClient({ hooks: { onRequest } });
      const command = streamCommand({ url: '/path/subPath', queryParams: new QueryParams({ limit: 10 }) });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command);
      const request = await spy.mock.calls[0][0]((requestParams) => {
        requestParams.queryParams?.set('limit', 4);
        return requestParams;
      });

      expect(onRequest.mock.calls[0][0].queryParams.get('limit')).toBe(4);
      expect(request.queryParams?.get('limit')).toBe(4);
    });

    it('should call `auth.applyOnRequestParams()`', async () => {
      const auth = new CcAuthApiToken('token');
      const spy = vi.spyOn(auth, 'applyOnRequestParams');
      const client = createClient({}, auth);
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0].method).toBe('GET');
      expect(spy.mock.calls[0][0].url).toBe('/path/subPath');
    });

    it('should not call `auth.applyOnRequestParams()` when `command.isAuthEnabled()` returns `false`', async () => {
      const auth = new CcAuthApiToken('token');
      const spy = vi.spyOn(auth, 'applyOnRequestParams');
      const client = createClient({}, auth);
      const command = simpleCommand(get('/path/subPath'));
      vi.spyOn(command, 'isAuthEnabled').mockReturnValue(false);

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).not.toHaveBeenCalled();
    });

    it('should apply the request config returned by `command.getRequestConfig()` over the client config', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ defaultRequestConfig: { timeout: 10 }, hooks: { onResponse: spy } });
      const command = simpleCommand(get('/path/subPath'));
      vi.spyOn(command, 'getRequestConfig').mockReturnValue({ isCorsEnabled: true, timeout: 1000 });

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy.mock.calls[0][1].isCorsEnabled).toBe(true);
      expect(spy.mock.calls[0][1].timeout).toBe(1000);
    });

    it('should apply the `send()` request config over the one returned by `command.getRequestConfig()`', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });
      const command = simpleCommand(get('/path/subPath'));
      vi.spyOn(command, 'getRequestConfig').mockReturnValue({ isCorsEnabled: true, timeout: 1000 });

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command, { timeout: 500 }));

      expect(spy.mock.calls[0][1].isCorsEnabled).toBe(true);
      expect(spy.mock.calls[0][1].timeout).toBe(500);
    });

    it('should keep the request config returned by `command.getRequestConfig()` for the options the `send()` request config sets to `undefined`', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });
      const command = simpleCommand(get('/path/subPath'));
      vi.spyOn(command, 'getRequestConfig').mockReturnValue({ isCorsEnabled: true, timeout: 1000 });

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command, { isCorsEnabled: undefined, timeout: undefined }));

      expect(spy.mock.calls[0][1].isCorsEnabled).toBe(true);
      expect(spy.mock.calls[0][1].timeout).toBe(1000);
    });

    it('should not call `auth.applyOnRequestParams()` when the command targets another origin', async () => {
      const auth = new CcAuthApiToken('token');
      const spy = vi.spyOn(auth, 'applyOnRequestParams');
      const client = createClient({}, auth);
      const command = simpleCommand(get('https://example.com/path/subPath'));

      await expectPromiseThrows(client.send(command), () => {
        expect(spy).not.toHaveBeenCalled();
      });
    });

    it('should not call `auth.applyOnRequestParams()` when the command targets a sibling path of the baseUrl', async () => {
      const auth = new CcAuthApiToken('token');
      const spy = vi.spyOn(auth, 'applyOnRequestParams');
      const client = new CcClient<'test'>({ baseUrl: `${newScenario.mockClient.baseUrl}/api` }, auth);
      const command = simpleCommand(get(`${newScenario.mockClient.baseUrl}/api2/subPath`));

      await newScenario()
        .when({ method: 'GET', path: '/api2/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).not.toHaveBeenCalled();
    });

    it('should call `auth.applyOnRequestParams()` when the command targets a sub path of the baseUrl', async () => {
      const auth = new CcAuthApiToken('token');
      const spy = vi.spyOn(auth, 'applyOnRequestParams');
      const client = new CcClient<'test'>({ baseUrl: `${newScenario.mockClient.baseUrl}/api` }, auth);
      const command = simpleCommand(get(`${newScenario.mockClient.baseUrl}/api/subPath`));

      await newScenario()
        .when({ method: 'GET', path: '/api/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should call onRequest hook function', async () => {
      const spy = vi.fn<OnRequestHook>();
      const client = createClient({
        hooks: {
          onRequest: spy,
        },
      });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0].method).toBe('GET');
      expect(spy.mock.calls[0][0].url).toBe('/path/subPath');
      expect(spy.mock.calls[0][0].headers).not.toBe(null);
      expect(spy.mock.calls[0][0].headers).not.toBe(undefined);
      expect(spy.mock.calls[0][0].queryParams).not.toBe(null);
      expect(spy.mock.calls[0][0].queryParams).not.toBe(undefined);
    });

    it('should merge prepared request params from onRequest hook', async () => {
      const onRequest: OnRequestHook = (request) => {
        request.queryParams.set('hook', 'hook');
      };

      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onRequest, onResponse: spy } });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      const result = spy.mock.calls[0][1];

      expect(result.queryParams!.get('hook')).toBe('hook');
    });

    it('should prepend url with baseUrl', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200 })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      const result = spy.mock.calls[0][1];
      expect(result.url).toBe(`${newScenario.mockClient.baseUrl}/path/subPath`);
    });

    it('should not prepend url with baseUrl when the command url is absolute', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });
      const absoluteUrl = `${newScenario.mockClient.baseUrl}/path/subPath`;
      const command = simpleCommand(get(absoluteUrl));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200, body: 'body' })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      const result = spy.mock.calls[0][1];
      expect(result.url).toBe(absoluteUrl);
    });

    it('should not duplicate the slash between baseUrl and a relative url', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = new CcClient<'test'>({
        baseUrl: `${newScenario.mockClient.baseUrl}/`,
        hooks: { onResponse: spy },
      });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200, body: 'body' })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      const result = spy.mock.calls[0][1];
      expect(result.url).toBe(`${newScenario.mockClient.baseUrl}/path/subPath`);
    });

    it('should call `onResponse` hook with right parameters', async () => {
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });

      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200, body: 'body' })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0].body).toBe('body');
      expect(spy.mock.calls[0][0].status).toBe(200);
      expect(spy.mock.calls[0][1].method).toBe('GET');
      expect(spy.mock.calls[0][1].url).toBe(`${newScenario.mockClient.baseUrl}/path/subPath`);
    });

    it('should call `command.transformCommandOutput` with right parameters', async () => {
      const command = simpleCommand(get('/path/subPath'));
      const spy = vi.spyOn(command, 'transformCommandOutput');

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200, body: 'body' })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe('body');
    });

    it('should return `command.transformCommandOutput`', async () => {
      const spy = vi.spyOn(client, 'send');
      const command = simpleCommand(get('/path/subPath'));
      vi.spyOn(command, 'transformCommandOutput').mockReturnValue('transformed response');

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 200, body: 'body' })
        .thenCall(() => client.send(command));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(await spy.mock.results[0].value).toBe('transformed response');
    });

    it('should throw `CcHttpError` when API returns error status', async () => {
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 500, body: 'A server error occurred' });

      await expectPromiseThrows(client.send(command), (err: CcHttpError) => {
        expect(err).toBeInstanceOf(CcHttpError);
        expect(err.response.status).toBe(500);
        expect(err.response.body).toBe('A server error occurred');
      });
    });

    it('should call `onError` hook when API returns error status', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 500, body: 'A server error occurred' });

      await expectPromiseThrows(client.send(command), (err) => {
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy.mock.calls[0][0]).toBe(err);
      });
    });

    it('should reject with the reason of the signal, without calling `onError` hook, when the request is aborted', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      const command = simpleCommand(get('/path/subPath'));
      const abortController = new AbortController();

      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' }, 50);

      const promise = client.send(command, { signal: abortController.signal });
      setTimeout(() => abortController.abort(), 10);

      await expectPromiseThrows(promise, (err: DOMException) => {
        expect(err).toBe(abortController.signal.reason);
        expect(spy).not.toHaveBeenCalled();
      });
    });

    it('should not call `onError` hook when the request is aborted through the default signal of the client', async () => {
      const spy = vi.fn();
      const abortController = new AbortController();
      const client = createClient({
        hooks: { onError: spy },
        defaultRequestConfig: { signal: abortController.signal },
      });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' }, 50);

      const promise = client.send(command);
      setTimeout(() => abortController.abort(), 10);

      await expectPromiseThrows(promise, (err: DOMException) => {
        expect(err).toBe(abortController.signal.reason);
        expect(spy).not.toHaveBeenCalled();
      });
    });

    it('should abort the request through the default signal of the client when the `send()` request config sets `signal` to `undefined`', async () => {
      const spy = vi.fn();
      const abortController = new AbortController();
      const client = createClient({
        hooks: { onError: spy },
        defaultRequestConfig: { signal: abortController.signal },
      });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' }, 50);

      // what `{ signal: controller?.signal }` sends without a controller
      const promise = client.send(command, { signal: undefined });
      setTimeout(() => abortController.abort(), 10);

      await expectPromiseThrows(promise, (err: DOMException) => {
        expect(err).toBe(abortController.signal.reason);
        expect(spy).not.toHaveBeenCalled();
      });
    });

    it('should call `onError` hook when the request times out', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      const command = simpleCommand(get('/path/subPath'));

      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' }, 50);

      // the timeout aborts the request under the hood, it is still a failure the caller did not ask for
      await expectPromiseThrows(client.send(command, { timeout: 10 }), (err: CcClientError) => {
        expect(err.code).toBe('TIMEOUT_EXCEEDED');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy.mock.calls[0][0]).toBe(err);
      });
    });

    it('should call `onError` hook once for an error rejecting nested `send()` calls', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      const command = simpleCommand(get('/path/subPath'));
      // what the cc-api client does when it resolves an id before preparing a command
      vi.spyOn(paramsTransformer, 'transformParams').mockImplementationOnce(async () => {
        await client.send(simpleCommand(get('/path/inner')));
        return undefined;
      });

      await newScenario()
        .when({ method: 'GET', path: '/path/inner' })
        .respond({ status: 500, body: 'A server error occurred' });

      await expectPromiseThrows(client.send(command), (err) => {
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy.mock.calls[0][0]).toBe(err);
      });
    });

    it('should call `onError` hook once for an error rejecting concurrent `send()` calls', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      // concurrent identical GET requests share one fetch, so a network failure rejects them with one error
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));

      const results = await Promise.allSettled([
        client.send(simpleCommand(get('/path/subPath'))),
        client.send(simpleCommand(get('/path/subPath'))),
      ]);
      const [error1, error2] = results.map((result) => (result as PromiseRejectedResult).reason as unknown);

      expect(error1).toBe(error2);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe(error1);
    });

    it('should call `onError` hook for every `send()` failing with an error of its own', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 500, body: 'A server error occurred' });

      const results = await Promise.allSettled([
        client.send(simpleCommand(get('/path/subPath'))),
        client.send(simpleCommand(get('/path/subPath'))),
      ]);

      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy.mock.calls.map(([error]) => error as unknown)).toEqual(
        results.map((result) => (result as PromiseRejectedResult).reason as unknown),
      );
    });
  });

  describe('composite command', () => {
    it('should compose a composite command created by another copy of the client', async () => {
      // what a composite command looks like when its classes come from another copy of the client
      class ForeignCompositeCommand {
        static {
          brandAsForeignCopy(this.prototype, 'CompositeCommand');
        }

        readonly params = undefined;

        get api() {
          return 'test';
        }

        getRequestConfig() {
          return undefined;
        }

        isIdempotent() {
          return false;
        }

        compose(_params: unknown, composer: { send: (command: TestSimpleCommand) => Promise<unknown> }) {
          return composer.send(simpleCommand(get('/')));
        }
      }
      let result: unknown;

      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, body: 'sub-command result' })
        .thenCall(async () => {
          result = await client.send(new ForeignCompositeCommand() as unknown as TestCompositeCommand);
        });

      expect(result).toBe('sub-command result');
    });

    it('should call `paramsTransformer.transformParams` method with right params', async () => {
      const spy = vi.spyOn(paramsTransformer, 'transformParams');
      const command = compositeCommand('command result');
      const requestConfig = {};

      await client.send(command, requestConfig);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe(command);
      expect(spy.mock.calls[0][1]).toBe(requestConfig);
    });

    it('should call `command.compose` method with right params', async () => {
      const transformedParams = { transformed: 'params' };
      vi.spyOn(paramsTransformer, 'transformParams').mockReturnValue(Promise.resolve(transformedParams));
      const command = compositeCommand('command result');
      const spy = vi.spyOn(command, 'compose');

      await client.send(command);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe(transformedParams);
    });

    it('composer should merge request config with initial request config', async () => {
      const command = new (class MyCommand extends TestCompositeCommand {
        override async compose(
          _params: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[0],
          composer: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[1],
        ) {
          await composer.send(simpleCommand(get('/path/subPath')), {
            isCorsEnabled: true,
            cache: { ttl: 100 },
            timeout: 1000,
          });
          return Promise.resolve('result');
        }
      })();
      const spy = vi.spyOn(paramsTransformer, 'transformParams');
      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' });

      await client.send(command, { isCorsEnabled: false, cache: { mode: 'reload', ttl: 500 }, isDebugEnabled: true });

      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy.mock.lastCall![1]).toEqual({
        cache: { mode: 'reload', ttl: 100 },
        isCorsEnabled: true,
        timeout: 1000,
        isDebugEnabled: true,
      });
    });

    it('composer should merge the request config returned by `command.getRequestConfig()`, the caller config winning', async () => {
      const command = new (class MyCommand extends TestCompositeCommand {
        override async compose(
          _params: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[0],
          composer: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[1],
        ) {
          await composer.send(simpleCommand(get('/path/subPath')));
          return Promise.resolve('result');
        }

        override getRequestConfig() {
          return { isCorsEnabled: true, timeout: 1000 };
        }
      })();
      const spy = vi.spyOn(paramsTransformer, 'transformParams');
      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' });

      await client.send(command, { timeout: 500 });

      expect(spy.mock.lastCall![1]).toEqual({ isCorsEnabled: true, timeout: 500 });
    });

    it('composer should hold every request it sends to what the composite itself can be replayed as', async () => {
      const command = new (class MyCommand extends TestCompositeCommand {
        override async compose(
          _params: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[0],
          composer: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[1],
        ) {
          await composer.send(idempotentSimpleCommand(get('/path/subPath')));
          return Promise.resolve('result');
        }
      })();
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });
      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' });

      await client.send(command);

      // the inner command says it can be replayed, the composite around it never said so
      const request = spy.mock.calls[0][1];
      expect(request.isIdempotent).toBe(false);
    });

    it('composer should let a replayable composite pass its answer down to the requests it sends', async () => {
      const command = new (class MyCommand extends TestCompositeCommand {
        override async compose(
          _params: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[0],
          composer: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[1],
        ) {
          await composer.send(idempotentSimpleCommand(get('/path/subPath')));
          return Promise.resolve('result');
        }

        override isIdempotent(): boolean {
          return true;
        }
      })();
      const spy = vi.fn<OnResponseHook>();
      const client = createClient({ hooks: { onResponse: spy } });
      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' });

      await client.send(command);

      const request = spy.mock.calls[0][1];
      expect(request.isIdempotent).toBe(true);
    });

    it('should call `onError` hook once when a request sent by the composer fails', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      const command = new (class MyCommand extends TestCompositeCommand {
        override async compose(
          _params: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[0],
          composer: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[1],
        ) {
          await composer.send(simpleCommand(get('/path/subPath')));
          return Promise.resolve('result');
        }
      })();

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({ status: 500, body: 'A server error occurred' });

      await expectPromiseThrows(client.send(command), (err) => {
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy.mock.calls[0][0]).toBe(err);
      });
    });

    it('should not call `onError` hook when the composer recovers from a failing request', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      const command = new (class MyCommand extends TestCompositeCommand {
        override async compose(
          _params: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[0],
          composer: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[1],
        ) {
          try {
            await composer.send(simpleCommand(get('/path/subPath')));
            return 'result';
          } catch {
            return 'fallback';
          }
        }
      })();

      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 404, body: 'Not found' });

      expect(await client.send(command)).toBe('fallback');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should not call `onError` hook when a request sent by the composer is aborted', async () => {
      const spy = vi.fn();
      const client = createClient({ hooks: { onError: spy } });
      const command = new (class MyCommand extends TestCompositeCommand {
        override async compose(
          _params: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[0],
          composer: Parameters<CompositeCommand<'test', unknown, unknown>['compose']>[1],
        ) {
          await composer.send(simpleCommand(get('/path/subPath')));
          return Promise.resolve('result');
        }
      })();
      const abortController = new AbortController();

      await newScenario().when({ method: 'GET', path: '/path/subPath' }).respond({ status: 200, body: 'body' }, 50);

      const promise = client.send(command, { signal: abortController.signal });
      setTimeout(() => abortController.abort(), 10);

      await expectPromiseThrows(promise, (err: DOMException) => {
        expect(err).toBe(abortController.signal.reason);
        expect(spy).not.toHaveBeenCalled();
      });
    });
  });

  describe('stream', () => {
    it('should call `paramsTransformer.transformParams` method with right params', async () => {
      client = createClient({
        defaultRequestConfig: {
          isCorsEnabled: false,
          timeout: 10,
        },
      });
      const spy = vi.spyOn(paramsTransformer, 'transformParams');
      const command = streamCommand({ url: '/path/subPath' });

      await client.stream(command, {
        isDebugEnabled: true,
        isCorsEnabled: true,
      });

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toBe(command);
      expect(spy.mock.calls[0][1]!.isDebugEnabled).toBe(true);
      expect(spy.mock.calls[0][1]!.isCorsEnabled).toBe(true);
    });

    it('should call `createStream` method with right params', async () => {
      client = createClient({
        defaultRequestConfig: {
          isCorsEnabled: true,
          timeout: 10,
        },
        defaultStreamConfig: {
          healthcheckInterval: 10,
          retry: {
            backoffFactor: 10,
            maxRetryCount: 10,
          },
        },
      });
      const command = streamCommand({ url: '/path/subPath' });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command, {
        isDebugEnabled: true,
        isCorsEnabled: false,
        retry: { maxRetryCount: 100 },
      });

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][1].retry!.maxRetryCount).toBe(100); // command config
      expect(spy.mock.calls[0][1].retry!.backoffFactor).toBe(10); // client config
      expect(spy.mock.calls[0][1].retry!.initRetryTimeout).toBe(1_000); // default config
      expect(spy.mock.calls[0][1].isDebugEnabled).toBe(true); // command config
      expect(spy.mock.calls[0][1].healthcheckInterval).toBe(10); // client config
      expect(spy.mock.calls[0][1].heartbeatPeriod).toBe(2_500); // default config
    });

    it('should keep the client stream config for the options the caller config sets to `undefined`', async () => {
      const client = createClient({
        defaultStreamConfig: {
          heartbeatPeriod: 10,
          isDebugEnabled: true,
          retry: { maxRetryCount: 3 },
        },
      });
      const command = streamCommand({ url: '/path/subPath' });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command, {
        heartbeatPeriod: undefined,
        isDebugEnabled: undefined,
        retry: { maxRetryCount: undefined },
      });

      expect(spy.mock.calls[0][1].heartbeatPeriod).toBe(10);
      expect(spy.mock.calls[0][1].isDebugEnabled).toBe(true);
      expect(spy.mock.calls[0][1].retry!.maxRetryCount).toBe(3);
    });

    it('should disable retries when the caller config sets `retry` to `null`', async () => {
      const client = createClient({ defaultStreamConfig: { retry: { maxRetryCount: 3 } } });
      const command = streamCommand({ url: '/path/subPath' });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command, { retry: null });

      expect(spy.mock.calls[0][1].retry).toBeNull();
    });

    it('should disable retries when the client stream config sets `retry` to `null`', async () => {
      const client = createClient({ defaultStreamConfig: { retry: null } });
      const command = streamCommand({ url: '/path/subPath' });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command);

      expect(spy.mock.calls[0][1].retry).toBeNull();
    });

    it('should complete with the default retry config a caller `retry` re-enabling retries the client disables', async () => {
      const client = createClient({ defaultStreamConfig: { retry: null } });
      const command = streamCommand({ url: '/path/subPath' });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command, { retry: { maxRetryCount: 3 } });

      expect(spy.mock.calls[0][1].retry).toEqual({ backoffFactor: 1.25, initRetryTimeout: 1_000, maxRetryCount: 3 });
    });

    it('should apply the request config returned by `command.getRequestConfig()`, the caller config winning', async () => {
      const client = createClient({ defaultRequestConfig: { timeout: 10 } });
      const command = streamCommand({ url: '/path/subPath' });
      vi.spyOn(command, 'getRequestConfig').mockReturnValue({ isCorsEnabled: true, timeout: 1000 });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command, { timeout: 500 });
      const request = await spy.mock.calls[0][0]();

      expect(request.isCorsEnabled).toBe(true);
      expect(request.timeout).toBe(500);
    });

    it('should call `command.toRequestParams` method with right params', async () => {
      vi.spyOn(paramsTransformer, 'transformParams').mockReturnValue(Promise.resolve({ param: 'param' }));
      const command = streamCommand({ url: '/path/subPath' });
      const spy = vi.spyOn(command, 'toRequestParams');

      const stream = await client.stream(command);
      // built once, before the stream exists
      expect(spy).toHaveBeenCalledTimes(1);

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({
          status: 200,
          events: [{ type: 'message', event: 'END_OF_STREAM', data: '{"endedBy": "UNTIL_REACHED"}' }],
        })
        .thenCall(() => startStream(stream));

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toEqual({ param: 'param' });
    });

    it('should reject with an `INVALID_PATH_SEGMENT` error, without creating the stream, when the path is malformed', async () => {
      const command = new (class MyCommand extends TestStreamCommand {
        toRequestParams() {
          return get(safeUrl`/path/${''}/subPath`);
        }
      })();
      const spy = vi.spyOn(command, 'createStream');

      await expectPromiseThrows(client.stream(command), (err: CcClientError) => {
        expect(err).toBeInstanceOf(CcClientError);
        expect(err.code).toBe('INVALID_PATH_SEGMENT');
      });
      expect(spy).toHaveBeenCalledTimes(0);
    });

    it('should give each attempt its own copy of the request params', async () => {
      const onRequest: OnRequestHook = (requestParams) => {
        requestParams.headers.append('x-hook', 'hook');
        requestParams.queryParams.append('hook', 'hook');
      };
      const client = createClient({ hooks: { onRequest } });
      const command = streamCommand({ url: '/path/subPath', queryParams: new QueryParams({ limit: 10 }) });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command);
      const requestFactory = spy.mock.calls[0][0];
      await requestFactory((requestParams) => {
        requestParams.queryParams?.set('limit', 4);
        return requestParams;
      });
      const request = await requestFactory();

      expect(request.headers?.get('x-hook')).toBe('hook');
      expect(request.queryParams?.get('hook')).toBe('hook');
      expect(request.queryParams?.get('limit')).toBe(10);
    });

    it('should give the stream a factory of the request built from `command.toRequestParams()`', async () => {
      const command = streamCommand({ url: '/path/subPath' });
      const spy = vi.spyOn(command, 'createStream');

      await client.stream(command, {
        isDebugEnabled: true,
        isCorsEnabled: false,
      });
      const request = await spy.mock.calls[0][0]();

      expect(request.method).toBe('GET');
      expect(request.url).toBe(`${newScenario.mockClient.baseUrl}/path/subPath`);
      expect(request.isDebugEnabled).toBe(true);
      expect(request.isCorsEnabled).toBe(false);
      // a stream reconnects on its own, so its request is replayable
      expect(request.isIdempotent).toBe(true);
    });

    it('should call `auth.applyOnRequestParams()`', async () => {
      const auth = new CcAuthApiToken('token');
      const spy = vi.spyOn(auth, 'applyOnRequestParams');
      const client = createClient({}, auth);
      const command = streamCommand({ url: '/path/subPath' });

      const stream = await client.stream(command);

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({
          status: 200,
          events: [{ type: 'message', event: 'END_OF_STREAM', data: '{"endedBy": "UNTIL_REACHED"}' }],
        })
        .thenCall(() => startStream(stream));

      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should not call `auth.applyOnRequestParams()` when `command.isAuthEnabled()` returns `false`', async () => {
      const auth = new CcAuthApiToken('token');
      const spy = vi.spyOn(auth, 'applyOnRequestParams');
      const client = createClient({}, auth);
      const command = streamCommand({ url: '/path/subPath' });
      vi.spyOn(command, 'isAuthEnabled').mockReturnValue(false);

      const stream = await client.stream(command);

      await newScenario()
        .when({ method: 'GET', path: '/path/subPath' })
        .respond({
          status: 200,
          events: [{ type: 'message', event: 'END_OF_STREAM', data: '{"endedBy": "UNTIL_REACHED"}' }],
        })
        .thenCall(() => startStream(stream));

      expect(spy).not.toHaveBeenCalled();
    });
  });

  //------------------

  it('should send request with the right method and path', async () => {
    const command = simpleCommand(get('/path/subPath'));

    await newScenario()
      .when({ method: 'GET', path: '/path/subPath' })
      .respond({ status: 200 })
      .thenCall(() => client.send(command));
  });

  it('should send request with the right accept header', async () => {
    const command = simpleCommand(get('/'));

    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200 })
      .thenCall(() => client.send(command))
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.headers.accept).toBe('application/json');
      });
  });

  it('should send request with the right content-type header', async () => {
    const command = simpleCommand(post('/', 'hello world'));

    await newScenario()
      .when({ method: 'POST', path: '/' })
      .respond({ status: 200 })
      .thenCall(() => client.send(command))
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.headers['content-type']).toBe('text/plain');
      });
  });

  it('should send request with the right query params', async () => {
    const command = simpleCommand(get('/', new QueryParams({ foo: ['bar1', 'bar2'], bar: 'foo' })));

    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200 })
      .thenCall(() => client.send(command))
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.queryParams).toEqual({ foo: ['bar1', 'bar2'], bar: 'foo' });
      });
  });

  it('should send request with the right plain text body', async () => {
    const command = simpleCommand(post('/', 'hello world'));

    await newScenario()
      .when({ method: 'POST', path: '/' })
      .respond({ status: 200 })
      .thenCall(() => client.send(command))
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.body).toBe('hello world');
      });
  });

  it('should send request with the right json body', async () => {
    const command = simpleCommand(post('/', { hello: 'world' }));

    await newScenario()
      .when({ method: 'POST', path: '/' })
      .respond({ status: 200 })
      .thenCall(() => client.send(command))
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.body).toEqual({ hello: 'world' });
      });
  });

  it('should send request with the right json body already stringified', async () => {
    const command = simpleCommand({
      method: 'POST',
      url: '/',
      headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
      body: '{"hello":"world"}',
    });

    await newScenario()
      .when({ method: 'POST', path: '/' })
      .respond({ status: 200 })
      .thenCall(() => client.send(command))
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.body).toEqual('{"hello":"world"}');
      });
  });

  // response

  it('should get response with right text plain body', async () => {
    const command = simpleCommand({
      method: 'GET',
      url: '/',
      headers: new HeadersBuilder().acceptTextPlain().build(),
    });

    const response: unknown = await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, body: 'Hello' })
      .thenCall(() => client.send(command));
    expect(response).toBe('Hello');
  });

  it('should get response with right json body', async () => {
    const command = simpleCommand(get('/'));

    const response: unknown = await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, body: { hello: 'world' } })
      .thenCall(() => client.send(command));
    expect(response).toEqual({ hello: 'world' });
  });

  it('should get response with right empty body', async () => {
    const command = simpleCommand(get('/'));

    const response: unknown = await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, body: null })
      .thenCall(() => client.send(command));
    expect(response).toEqual(null);
  });
});
