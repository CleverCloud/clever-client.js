import type { NewScenario } from '@clevercloud/doublure';
import { doublureHooks } from '@clevercloud/doublure/testing';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CcClientError, CcNetworkError, CcRequestError } from '../../../../src/lib/error/cc-client-errors.ts';
import { HeadersBuilder } from '../../../../src/lib/request/headers-builder.ts';
import { QueryParams } from '../../../../src/lib/request/query-params.ts';
import { sendRequest as originalSendRequest } from '../../../../src/lib/request/request.ts';
import type { CcRequest, CcResponse } from '../../../../src/types/request.types.ts';
import { expectPromiseThrows } from '../../../lib/expect-utils.ts';
import { ForeignCcRequestError } from '../../../lib/foreign-copy.ts';

describe('request', () => {
  let newScenario: NewScenario;

  const hooks = doublureHooks();

  beforeAll(async () => {
    newScenario = await hooks.before();
  });
  beforeEach(hooks.beforeEach);
  afterEach(() => {
    vi.restoreAllMocks();
  });
  afterAll(hooks.after);

  async function sendRequest(request: Partial<CcRequest>): Promise<CcResponse<unknown>> {
    return originalSendRequest({
      isCorsEnabled: false,
      timeout: 0,
      cache: null,
      isDebugEnabled: false,
      isIdempotent: false,
      method: 'GET',
      ...request,
      url: request.url!.startsWith('http') ? request.url! : `${newScenario.mockClient.baseUrl}${request.url}`,
    });
  }

  describe('sendRequest', () => {
    it('should successfully make a GET request', async () => {
      const responseBody = { data: 'test response' };

      await newScenario()
        .when({ method: 'GET', path: '/api/test' })
        .respond({ status: 200, body: responseBody })
        .thenCall(() =>
          sendRequest({
            method: 'GET',
            url: `/api/test`,
            headers: new HeadersBuilder().acceptJson().build(),
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.method).toBe('GET');
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.headers.accept).toBe('application/json');
          expect(calls.first.response).toEqual({ status: 200, body: responseBody });
        });
    });

    it('should make a GET request with query parameters', async () => {
      const queryParams = new QueryParams()
        .append('param1', 'value1')
        .append('param2', 'value2')
        .append('param2', 'value3');

      await newScenario()
        .when({ method: 'GET', path: '/api/test' })
        .respond({ status: 200 })
        .thenCall(() =>
          sendRequest({
            method: 'GET',
            url: `/api/test`,
            queryParams,
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.queryParams.param1).toBe('value1');
          expect(calls.first.queryParams.param2).toEqual(['value2', 'value3']);
        });
    });

    it('should make a GET request with headers', async () => {
      await newScenario()
        .when({ method: 'GET', path: '/api/test' })
        .respond({ status: 200 })
        .thenCall(() =>
          sendRequest({
            method: 'GET',
            url: `/api/test`,
            headers: new HeadersBuilder().acceptJson().withHeader('x-custom', 'x-value').build(),
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.headers['x-custom']).toBe('x-value');
        });
    });

    it('should successfully make a POST request with JSON body', async () => {
      const requestBody = { request: 'body' };
      const responseBody = { response: 'body' };

      await newScenario()
        .when({ method: 'POST', path: '/api/test' })
        .respond({ status: 201, body: responseBody })
        .thenCall(() =>
          sendRequest({
            method: 'POST',
            url: `/api/test`,
            headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
            body: requestBody,
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.method).toBe('POST');
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.body).toEqual(requestBody);
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.headers.accept).toBe('application/json');
          expect(calls.first.headers['content-type']).toBe('application/json');
          expect(calls.first.response).toEqual({ status: 201, body: responseBody });
        });
    });

    it('should successfully make a POST request with string body', async () => {
      const requestBody = 'request body';
      const responseBody = { response: 'body' };

      await newScenario()
        .when({ method: 'POST', path: '/api/test' })
        .respond({ status: 201, body: responseBody })
        .thenCall(() =>
          sendRequest({
            method: 'POST',
            url: `/api/test`,
            headers: new HeadersBuilder().contentTypeTextPlain().build(),
            body: requestBody,
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.method).toBe('POST');
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.body).toEqual(requestBody);
          expect(calls.first.headers['content-type']).toBe('text/plain');
          expect(calls.first.response).toEqual({ status: 201, body: responseBody });
        });
    });

    it('should successfully make a PUT request with JSON body', async () => {
      const requestBody = { request: 'body' };
      const responseBody = { response: 'body' };

      await newScenario()
        .when({ method: 'PUT', path: '/api/test' })
        .respond({ status: 200, body: responseBody })
        .thenCall(() =>
          sendRequest({
            method: 'PUT',
            url: `/api/test`,
            headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
            body: requestBody,
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.method).toBe('PUT');
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.body).toEqual(requestBody);
          expect(calls.first.headers.accept).toBe('application/json');
          expect(calls.first.headers['content-type']).toBe('application/json');
          expect(calls.first.response).toEqual({ status: 200, body: responseBody });
        });
    });

    it('should successfully make a PATCH request with JSON body', async () => {
      const requestBody = { request: 'body' };
      const responseBody = { response: 'body' };

      await newScenario()
        .when({ method: 'PATCH', path: '/api/test' })
        .respond({ status: 200, body: responseBody })
        .thenCall(() =>
          sendRequest({
            method: 'PATCH',
            url: `/api/test`,
            headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
            body: requestBody,
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.method).toBe('PATCH');
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.body).toEqual(requestBody);
          expect(calls.first.headers.accept).toBe('application/json');
          expect(calls.first.headers['content-type']).toBe('application/json');
          expect(calls.first.response).toEqual({ status: 200, body: responseBody });
        });
    });

    it('should successfully make a DELETE request', async () => {
      await newScenario()
        .when({ method: 'DELETE', path: '/api/test' })
        .respond({ status: 204 })
        .thenCall(() =>
          sendRequest({
            method: 'DELETE',
            url: `/api/test`,
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.method).toBe('DELETE');
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.response).toEqual({ status: 204 });
        });
    });

    it('should successfully make a HEAD request', async () => {
      await newScenario()
        .when({ method: 'HEAD', path: '/api/test' })
        .respond({ status: 200 })
        .thenCall(() =>
          sendRequest({
            method: 'HEAD',
            url: `/api/test`,
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.method).toBe('HEAD');
          expect(calls.first.path).toBe('/api/test');
          expect(calls.first.response).toEqual({ status: 200 });
        });
    });

    it('should handle JSON response', async () => {
      const responseBody = { response: 'body' };

      await newScenario()
        .when({ method: 'GET', path: '/api/json' })
        .respond({ status: 200, body: responseBody })
        .thenCall(() =>
          sendRequest({
            method: 'GET',
            url: `/api/json`,
            headers: new HeadersBuilder().acceptJson().build(),
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.response).toEqual({ status: 200, body: responseBody });
        });
    });

    it('should handle plain text response', async () => {
      const responseBody = 'response body';

      await newScenario()
        .when({ method: 'GET', path: '/api/json' })
        .respond({ status: 200, body: responseBody })
        .thenCall(() =>
          sendRequest({
            method: 'GET',
            url: `/api/json`,
            headers: new HeadersBuilder().acceptTextPlain().build(),
          }),
        )
        .verify((calls) => {
          expect(calls.count).toBe(1);
          expect(calls.first.response).toEqual({ status: 200, body: responseBody });
        });
    });

    // a backend can announce JSON and send something that isn't: billing-api interpolates the
    // message straight into a JSON string, so one holding a quote goes out malformed
    describe('when a body announced as JSON does not parse', () => {
      const MALFORMED = '{"code":9302,"message":"Unknown Paypal error: he said "no""}';

      function mockJsonResponse(status: number, body: string): void {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
          new Response(body, { status, headers: { 'content-type': 'application/json' } }),
        );
      }

      it('should keep the status of an error response and hand over the raw text', async () => {
        mockJsonResponse(400, MALFORMED);

        const response = await sendRequest({ method: 'GET', url: 'http://localhost/api/test' });

        expect(response.status).toBe(400);
        expect(response.body).toBe(MALFORMED);
      });

      it('should still parse an error response that is well formed', async () => {
        mockJsonResponse(400, '{"code":9000,"message":"Check that the json provided is well-formed."}');

        const response = await sendRequest({ method: 'GET', url: 'http://localhost/api/test' });

        expect(response.body).toEqual({ code: 9000, message: 'Check that the json provided is well-formed.' });
      });

      // on a successful response the body is the result, and a command handed a string where it
      // expects its output would fail further away, on a worse message
      it('should still reject on a successful response', async () => {
        mockJsonResponse(200, '{"data":');

        await expectPromiseThrows(sendRequest({ method: 'GET', url: 'http://localhost/api/test' }), (err) => {
          expect(err).toBeInstanceOf(CcRequestError);
        });
      });
    });

    it('should handle network errors', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
        throw new TypeError('Failed to fetch');
      });

      await expectPromiseThrows(
        sendRequest({
          method: 'GET',
          url: 'https://example.com/api/error',
        }),
        (error: CcRequestError) => {
          expect(error).toBeInstanceOf(CcRequestError);
          expect(error.code).toBe('NETWORK_ERROR');
          expect(error.message).toContain('A network error occurred');
        },
      );
    });

    it('should handle invalid URLs', async () => {
      await expectPromiseThrows(
        sendRequest({
          method: 'GET',
          url: 'http://:\\invalid-url',
        }),
        (error: CcRequestError) => {
          expect(error).toBeInstanceOf(CcRequestError);
          expect(error.code).toBe('INVALID_URL');
          expect(error.message).toContain('Invalid URL');
        },
      );
    });

    it('should rethrow as is a request error raised by another copy of the client', async () => {
      // the query params come from the command, which may be another copy than the one sending the request
      const error = new ForeignCcRequestError('Invalid query', 'SOME_CODE', {} as CcRequest);
      const queryParams = {
        toObject() {
          return {};
        },
        applyOnUrl() {
          throw error;
        },
      } as unknown as QueryParams;

      await expectPromiseThrows(sendRequest({ method: 'GET', url: '/api/test', queryParams }), (thrown) => {
        expect(thrown).toBe(error);
      });
    });

    it('should handle unexpected errors', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
        throw new TypeError('Unexpected Test error');
      });

      await expectPromiseThrows(
        sendRequest({
          method: 'GET',
          url: 'https://example.com/api/error',
          headers: new HeadersBuilder().build(),
        }),
        (error: CcRequestError) => {
          expect(error).toBeInstanceOf(CcRequestError);
          expect(error.code).toBe('UNEXPECTED_ERROR');
          expect(error.message).toContain('An unexpected error occurred');
        },
      );
    });

    it('should set CORS mode when specified', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 201 });
      const spy = vi.spyOn(globalThis, 'fetch');

      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        isCorsEnabled: true,
      });

      expect(spy.mock.lastCall![1]!.mode).toBe('cors');
    });

    it('should bypass the HTTP cache of the runtime for an event stream', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 204 });
      const spy = vi.spyOn(globalThis, 'fetch');

      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptEventStream().build(),
      });

      expect(spy.mock.lastCall![1]!.cache).toBe('no-store');
    });

    it('should leave the HTTP cache of the runtime to its default for other requests', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 204 });
      const spy = vi.spyOn(globalThis, 'fetch');

      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
      });

      expect(spy.mock.lastCall![1]!.cache).toBeUndefined();
    });
  });

  describe('cache', () => {
    it('should use cached response', async () => {
      const responseBody = { data: 'test response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody });
      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      const spy = vi.spyOn(globalThis, 'fetch');

      const response = await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      expect(spy).toHaveBeenCalledTimes(0);
      expect(response.body).toEqual(responseBody);
    });

    it('should not use cached response', async () => {
      await newScenario()
        .when({ method: 'GET', path: '/api/test' })
        .respond({ status: 200, body: { data: 'test response' } });
      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      const spy = vi.spyOn(globalThis, 'fetch');

      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: null,
      });

      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should reload cached response', async () => {
      await newScenario()
        .when({ method: 'GET', path: '/api/test' })
        .respond({ status: 200, body: { data: 'test response' } });
      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      const newResponseBody = { data: 'fresh new test response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: newResponseBody });
      const spy = vi.spyOn(globalThis, 'fetch');

      const response = await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { mode: 'reload', ttl: 1000 },
      });

      expect(spy).toHaveBeenCalledTimes(1);
      expect(response.body).toEqual(newResponseBody);

      spy.mockClear();
      const response2 = await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });
      expect(spy).toHaveBeenCalledTimes(0);
      expect(response2.body).toEqual(newResponseBody);
    });

    it('should NOT share cache between different query params', async () => {
      const responseBody = { data: 'response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody });

      const spy = vi.spyOn(globalThis, 'fetch');

      const result1 = await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        queryParams: new QueryParams().set('page', 'a'),
        cache: { ttl: 1000 },
      });

      const result2 = await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        queryParams: new QueryParams().set('page', 'b'),
        cache: { ttl: 1000 },
      });

      // Each unique query param set should hit the network independently
      expect(spy).toHaveBeenCalledTimes(2);
      expect(result1.body).toEqual(responseBody);
      expect(result2.body).toEqual(responseBody);
    });

    it('should share cache for same query params', async () => {
      const responseBody = { data: 'cached' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody });

      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        queryParams: new QueryParams().set('page', '1'),
        cache: { ttl: 1000 },
      });

      const spy = vi.spyOn(globalThis, 'fetch');

      const response = await sendRequest({
        method: 'GET',
        url: `/api/test`,
        headers: new HeadersBuilder().acceptJson().build(),
        queryParams: new QueryParams().set('page', '1'),
        cache: { ttl: 1000 },
      });

      expect(spy).toHaveBeenCalledTimes(0);
      expect(response.body).toEqual(responseBody);
    });

    it('should NOT cache a 5xx response', async () => {
      await newScenario()
        .when({ method: 'GET', path: '/api/test-5xx' })
        .respond({ status: 503, body: { message: 'transient error' } });
      await sendRequest({
        method: 'GET',
        url: `/api/test-5xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      const spy = vi.spyOn(globalThis, 'fetch');

      const response = await sendRequest({
        method: 'GET',
        url: `/api/test-5xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      // a 5xx must be retried, never replayed from cache
      expect(spy).toHaveBeenCalledTimes(1);
      expect(response.status).toBe(503);
    });

    it('should still cache a 4xx response', async () => {
      const responseBody = { message: 'not found' };
      await newScenario().when({ method: 'GET', path: '/api/test-4xx' }).respond({ status: 404, body: responseBody });
      await sendRequest({
        method: 'GET',
        url: `/api/test-4xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      const spy = vi.spyOn(globalThis, 'fetch');

      const response = await sendRequest({
        method: 'GET',
        url: `/api/test-4xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      expect(spy).toHaveBeenCalledTimes(0);
      expect(response.status).toBe(404);
      expect(response.body).toEqual(responseBody);
    });

    it('a retried entry after a 5xx is cached and expires on its own schedule', async () => {
      const ttl = 500;
      const responseBody = { data: 'ok' };

      // first call gets the 503, every subsequent one gets the 200 (last response repeats
      // once the array is exhausted)
      await newScenario()
        .when({ method: 'GET', path: '/api/test-retry-after-5xx' })
        .respond([
          { status: 503, body: { message: 'transient error' } },
          { status: 200, body: responseBody },
        ]);

      const failed = await sendRequest({
        method: 'GET',
        url: `/api/test-retry-after-5xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl },
      });
      expect(failed.status).toBe(503);

      const spy = vi.spyOn(globalThis, 'fetch');

      const retried = await sendRequest({
        method: 'GET',
        url: `/api/test-retry-after-5xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl },
      });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(retried.status).toBe(200);

      // still within ttl: served from cache, unaffected by the earlier 503
      const cached = await sendRequest({
        method: 'GET',
        url: `/api/test-retry-after-5xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl },
      });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(cached.body).toEqual(responseBody);

      // past its own ttl: expires and refetches normally
      await new Promise((resolve) => setTimeout(resolve, ttl + 150));

      const fresh = await sendRequest({
        method: 'GET',
        url: `/api/test-retry-after-5xx`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl },
      });
      expect(spy).toHaveBeenCalledTimes(2);
      expect(fresh.status).toBe(200);
    });

    it('should NOT cache a network-level rejection: the next call retries', async () => {
      const responseBody = { data: 'ok' };
      await newScenario()
        .when({ method: 'GET', path: '/api/test-network-error' })
        .respond({ status: 200, body: responseBody });

      vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => {
        throw new TypeError('Failed to fetch');
      });

      await expectPromiseThrows(
        sendRequest({
          method: 'GET',
          url: `/api/test-network-error`,
          headers: new HeadersBuilder().acceptJson().build(),
          cache: { ttl: 1000 },
        }),
        (error: CcRequestError) => {
          expect(error).toBeInstanceOf(CcRequestError);
          expect(error.code).toBe('NETWORK_ERROR');
        },
      );

      // the rejected request must not have been cached: this call hits the network again
      const response = await sendRequest({
        method: 'GET',
        url: `/api/test-network-error`,
        headers: new HeadersBuilder().acceptJson().build(),
        cache: { ttl: 1000 },
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(responseBody);
    });
  });

  describe('dedupe', () => {
    it('concurrent same request should make only 1 fetch call', async () => {
      const responseBody = { data: 'test response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody });

      const spy = vi.spyOn(globalThis, 'fetch');

      const [result1, result2] = await Promise.all([
        sendRequest({ url: '/api/test' }),
        sendRequest({ url: '/api/test' }),
      ]);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(result1.body).toEqual(responseBody);
      expect(result2.body).toEqual(responseBody);
    });

    it('concurrent different requests should make 2 fetch calls', async () => {
      const response1Body = { data: 'response 1' };
      const response2Body = { data: 'response 2' };
      await newScenario()
        .when({ method: 'GET', path: '/api/test1' })
        .respond({ status: 200, body: response1Body })
        .when({ method: 'GET', path: '/api/test2' })
        .respond({ status: 200, body: response2Body });

      const spy = vi.spyOn(globalThis, 'fetch');

      const [result1, result2] = await Promise.all([
        sendRequest({ url: '/api/test1' }),
        sendRequest({ url: '/api/test2' }),
      ]);

      expect(spy).toHaveBeenCalledTimes(2);
      expect(result1.body).toEqual(response1Body);
      expect(result2.body).toEqual(response2Body);
    });

    it('sequential same request should make 2 fetch calls (dedupe only applies while pending)', async () => {
      const responseBody = { data: 'test response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody });

      const spy = vi.spyOn(globalThis, 'fetch');

      const result1 = await sendRequest({ url: '/api/test' });
      const result2 = await sendRequest({ url: '/api/test' });

      expect(spy).toHaveBeenCalledTimes(2);
      expect(result1.body).toEqual(responseBody);
      expect(result2.body).toEqual(responseBody);
    });

    it('concurrent requests with different query params should make separate fetch calls', async () => {
      const responseBody = { data: 'response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody });

      const spy = vi.spyOn(globalThis, 'fetch');

      const [result1, result2] = await Promise.all([
        sendRequest({ url: '/api/test', queryParams: new QueryParams().set('page', 'a') }),
        sendRequest({ url: '/api/test', queryParams: new QueryParams().set('page', 'b') }),
      ]);

      // Different query params should NOT be deduplicated together
      expect(spy).toHaveBeenCalledTimes(2);
      expect(result1.body).toEqual(responseBody);
      expect(result2.body).toEqual(responseBody);
    });

    it('concurrent requests with same query params should be deduplicated to a single fetch', async () => {
      const responseBody = { data: 'deduped' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody });

      const spy = vi.spyOn(globalThis, 'fetch');

      const [result1, result2] = await Promise.all([
        sendRequest({ url: '/api/test', queryParams: new QueryParams().set('page', '1') }),
        sendRequest({ url: '/api/test', queryParams: new QueryParams().set('page', '1') }),
      ]);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(result1.body).toEqual(responseBody);
      expect(result2.body).toEqual(responseBody);
    });

    it('a caller aborting should not reject the other callers of the same fetch', async () => {
      const responseBody = { data: 'test response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody }, 50);

      const spy = vi.spyOn(globalThis, 'fetch');
      const abortController = new AbortController();

      const abortedPromise = sendRequest({ url: '/api/test', signal: abortController.signal });
      const keptPromise = sendRequest({ url: '/api/test' });
      setTimeout(() => abortController.abort(), 10);

      const [aborted, kept] = await Promise.allSettled([abortedPromise, keptPromise]);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(aborted.status).toBe('rejected');
      expect((aborted as PromiseRejectedResult).reason).toBe(abortController.signal.reason);
      expect(kept.status).toBe('fulfilled');
      expect((kept as PromiseFulfilledResult<CcResponse<unknown>>).value.body).toEqual(responseBody);
    });

    it('every caller aborting should abort the shared fetch', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 }, 50);

      const spy = vi.spyOn(globalThis, 'fetch');
      const abortController1 = new AbortController();
      const abortController2 = new AbortController();

      const promise1 = sendRequest({ url: '/api/test', signal: abortController1.signal });
      const promise2 = sendRequest({ url: '/api/test', signal: abortController2.signal });
      setTimeout(() => abortController1.abort(), 10);
      setTimeout(() => abortController2.abort(), 20);

      const [result1, result2] = await Promise.allSettled([promise1, promise2]);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][1]?.signal?.aborted).toBe(true);
      expect((result1 as PromiseRejectedResult).reason).toBe(abortController1.signal.reason);
      expect((result2 as PromiseRejectedResult).reason).toBe(abortController2.signal.reason);
    });

    it('a caller arriving once every previous caller aborted should start a new fetch', async () => {
      const responseBody = { data: 'test response' };
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200, body: responseBody }, 20);

      const spy = vi.spyOn(globalThis, 'fetch');
      const abortController = new AbortController();

      // what a UI does when it drops a pending request to send it again
      const abortedPromise = sendRequest({ url: '/api/test', signal: abortController.signal });
      abortController.abort();
      const newPromise = sendRequest({ url: '/api/test' });

      const [aborted, result] = await Promise.allSettled([abortedPromise, newPromise]);

      expect(spy).toHaveBeenCalledTimes(2);
      expect((aborted as PromiseRejectedResult).reason).toBe(abortController.signal.reason);
      expect(result.status).toBe('fulfilled');
      expect((result as PromiseFulfilledResult<CcResponse<unknown>>).value.body).toEqual(responseBody);
    });

    it('concurrent requests with different idempotence should make separate fetch calls', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 });

      const spy = vi.spyOn(globalThis, 'fetch');

      await Promise.all([
        sendRequest({ url: '/api/test', isIdempotent: true }),
        sendRequest({ url: '/api/test', isIdempotent: false }),
      ]);

      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('a network error should tell each caller whether its own request is worth retrying', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));

      const [idempotent, notIdempotent] = await Promise.allSettled([
        sendRequest({ url: '/api/test', isIdempotent: true }),
        sendRequest({ url: '/api/test', isIdempotent: false }),
      ]);

      const idempotentError = (idempotent as PromiseRejectedResult).reason as CcNetworkError;
      const notIdempotentError = (notIdempotent as PromiseRejectedResult).reason as CcNetworkError;
      expect(idempotentError).toBeInstanceOf(CcNetworkError);
      expect(idempotentError.isWorthRetrying()).toBe(true);
      expect(notIdempotentError).toBeInstanceOf(CcNetworkError);
      expect(notIdempotentError.isWorthRetrying()).toBe(false);
    });

    it('concurrent event stream requests should make separate fetch calls', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 });

      const spy = vi.spyOn(globalThis, 'fetch');

      await Promise.all([
        sendRequest({ url: '/api/test', headers: new HeadersBuilder().acceptEventStream().build() }),
        sendRequest({ url: '/api/test', headers: new HeadersBuilder().acceptEventStream().build() }),
      ]);

      // a stream body can only be read once, it cannot be shared
      expect(spy).toHaveBeenCalledTimes(2);
    });
  });

  describe('timeout', () => {
    it('should timeout', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 }, 20);

      await expectPromiseThrows(
        sendRequest({
          method: 'GET',
          url: `/api/test`,
          timeout: 10,
        }),
        (error: CcClientError) => {
          expect(error).toBeInstanceOf(CcClientError);
          expect(error.code).toBe('TIMEOUT_EXCEEDED');
          expect(error.message).toContain(`Timeout of 10 ms exceeded`);
        },
      );
    }, 50);

    it('should not timeout', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 }, 20);

      await sendRequest({
        method: 'GET',
        url: `/api/test`,
        timeout: 50,
      });
    }, 50);
  });

  describe('abort', () => {
    it('should reject with the reason of the signal', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 }, 50);
      const abortController = new AbortController();

      const promise = sendRequest({ url: '/api/test', signal: abortController.signal });
      setTimeout(() => abortController.abort(), 10);

      await expectPromiseThrows(promise, (error: DOMException) => {
        expect(error).toBe(abortController.signal.reason);
        expect(error.name).toBe('AbortError');
      });
    });

    it('should reject with the reason given to `abort()`', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 }, 50);
      const abortController = new AbortController();
      const reason = new Error('navigated away');

      const promise = sendRequest({ url: '/api/test', signal: abortController.signal });
      setTimeout(() => abortController.abort(reason), 10);

      await expectPromiseThrows(promise, (error: Error) => {
        expect(error).toBe(reason);
      });
    });

    it('should reject with the reason of the signal when a timeout is also set', async () => {
      await newScenario().when({ method: 'GET', path: '/api/test' }).respond({ status: 200 }, 50);
      const abortController = new AbortController();
      const reason = new Error('navigated away');

      const promise = sendRequest({ url: '/api/test', signal: abortController.signal, timeout: 40 });
      setTimeout(() => abortController.abort(reason), 10);

      await expectPromiseThrows(promise, (error: Error) => {
        expect(error).toBe(reason);
      });
    });

    it('should reject with the reason of a signal aborted before the request is sent', async () => {
      const reason = new Error('navigated away');

      await expectPromiseThrows(
        sendRequest({ url: '/api/test', signal: AbortSignal.abort(reason) }),
        (error: Error) => {
          expect(error).toBe(reason);
        },
      );
    });
  });
});
