import type { MockSseEvent, NewScenario } from '@clevercloud/doublure';
import { doublureHooks } from '@clevercloud/doublure/testing';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NetworkErrorCode } from '../../../../src/lib/error/cc-client-errors.ts';
import { CcClientError, CcHttpError, CcNetworkError } from '../../../../src/lib/error/cc-client-errors.ts';
import { HeadersBuilder } from '../../../../src/lib/request/headers-builder.ts';
import { QueryParams } from '../../../../src/lib/request/query-params.ts';
import { requestWithCache } from '../../../../src/lib/request/request-with-cache.ts';
import { CcStream } from '../../../../src/lib/stream/cc-stream.ts';
import type { CcStreamConfig } from '../../../../src/lib/stream/cc-stream.types.ts';
import { Deferred } from '../../../../src/lib/utils.ts';
import type { CcRequest, CcRequestParams } from '../../../../src/types/request.types.ts';
import { ForeignCcHttpError } from '../../../lib/foreign-copy.ts';
import { sleep } from '../../../lib/timers.ts';
import type { SpiedStream, Stubs } from './cc-stream.spec.types.ts';

const END_OF_STREAM: MockSseEvent = { type: 'message', event: 'END_OF_STREAM', data: { endedBy: 'UNTIL_REACHED' } };
const HEARTBEAT: MockSseEvent = { type: 'message', event: 'HEARTBEAT' };
const CLOSE_STREAM: MockSseEvent = { type: 'close' };
const MESSAGE: MockSseEvent = { type: 'message', event: 'EVENT', data: 'hello' };

const RETRY = { maxRetryCount: 2, initRetryTimeout: 10, backoffFactor: 1 };

function networkError(code: NetworkErrorCode, isIdempotent: boolean): CcNetworkError {
  return new CcNetworkError({ isIdempotent } as CcRequest, code);
}

/**
 * A response that opens as an event stream, sends one event, then leaves its body to `endStream`.
 *
 * The mock API answers whole responses, so a body that dies halfway through is played here instead, on a
 * stubbed `fetch`. Which is also the only way to play how a given engine words that failure: neither
 * runtime the tests run on is the one the failure below was reported from.
 */
function sseResponse(endStream: (controller: ReadableStreamDefaultController<Uint8Array>) => void): Response {
  const encoder = new TextEncoder();
  let isEventSent = false;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!isEventSent) {
        isEventSent = true;
        controller.enqueue(encoder.encode('event: EVENT\ndata: hello\n\n'));
      } else {
        endStream(controller);
      }
    },
  });

  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

/**
 * A body dying mid-response the way Gecko words it, which is what a redeployment of the API looks like
 * from Firefox: the instance serving the stream goes away, and the read of the body rejects with a
 * `TypeError` naming nothing.
 */
function sseResponseCutMidBody(): Response {
  return sseResponse((controller) => controller.error(new TypeError('Error in input stream')));
}

/** A body ending the way the API ends a stream it served to the end. */
function sseResponseEndedByServer(): Response {
  return sseResponse((controller) => {
    controller.enqueue(new TextEncoder().encode('event: END_OF_STREAM\ndata: {"endedBy":"UNTIL_REACHED"}\n\n'));
    controller.close();
  });
}

describe('cc-stream', () => {
  let newScenario: NewScenario;

  let cleanStream: (() => void) | null;

  const hooks = doublureHooks();

  beforeAll(async () => {
    newScenario = await hooks.before();
  });
  beforeEach(hooks.beforeEach);
  afterEach(() => {
    vi.restoreAllMocks();
    cleanStream?.();
  });
  afterAll(hooks.after);

  /**
   * @param request the request the factory forges, merged over the defaults
   * @param config the stream configuration, merged over the defaults
   * @param requestFailure raised by the request factory instead of forging the request, to play a
   * connection that never opened without depending on what the environment does with an unreachable host.
   * As a function, it is given the 1-based attempt number, so that only some of the attempts fail
   */
  function createAndSpyStream(
    request: Partial<CcRequest>,
    config: Partial<CcStreamConfig> = {},
    requestFailure?: Error | ((attempt: number) => Error | undefined),
  ): SpiedStream {
    cleanStream?.();

    const stubs: Stubs = {
      request: vi.fn(),
      open: vi.fn(),
      retry: vi.fn(),
      event: vi.fn(),
      success: vi.fn(),
      failure: vi.fn(),
    };

    const getRequestFailure = typeof requestFailure === 'function' ? requestFailure : () => requestFailure;

    const stream = new CcStream(
      () => {
        stubs.request();
        const failure = getRequestFailure(stubs.request.mock.calls.length);
        if (failure != null) {
          throw failure;
        }
        const requestUrl = request.url ?? '';
        return {
          isCorsEnabled: false,
          timeout: 0,
          cache: null,
          isDebugEnabled: false,
          // what the client puts on every stream request, a stream being a subscription to observe
          isIdempotent: true,
          method: 'GET',
          ...request,
          url: requestUrl.startsWith('http') ? requestUrl : `${newScenario.mockClient.baseUrl}${requestUrl}`,
        };
      },
      {
        retry: null,
        isDebugEnabled: false,
        heartbeatPeriod: 20,
        healthcheckInterval: 10,
        ...config,
      },
    );

    cleanStream = () => {
      cleanStream = null;
      stream.close({ type: 'END_OF_TEST' });
    };

    stream
      .onOpen(stubs.open)
      .onRetry(stubs.retry)
      .on('EVENT', (evt) => stubs.event(evt.data));

    return {
      stream,
      async start() {
        try {
          const result = await stream.start();
          stubs.success(result);
          return result;
        } catch (e) {
          // Failures are asserted through the `failure` stub (see `verifyCounts`), and the
          // failure-path tests call `start()` fire-and-forget. We must not rethrow here, or
          // the unawaited rejection would surface as an unhandled rejection and fail the run.
          stubs.failure(e);
        }
      },
      close(reason) {
        stream.close(reason);
      },
      async verifyCounts(expectedCounts, maxWait = 0) {
        const startTimestamp = Date.now();

        while (true) {
          try {
            const currentCounts = Object.fromEntries(
              Object.entries(stubs)
                .filter(([key]) => key in expectedCounts)
                .map(([key, stub]) => [key, (stub as { mock: { calls: Array<unknown> } }).mock.calls.length]),
            );
            expect(currentCounts).toEqual(expectedCounts);
            return;
          } catch (e) {
            if (e instanceof Error && e.name === 'AssertionError') {
              const duration = Date.now() - startTimestamp;
              if (maxWait <= 0 || duration >= maxWait) {
                throw e;
              } else {
                await sleep(3);
              }
            } else {
              throw e;
            }
          }
        }
      },
      stubs,
    };
  }

  it('starting stream should call the request factory', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });

    void spiedStream.start();

    await spiedStream.verifyCounts({ request: 1 });
  });

  it('starting stream should give the request factory an adjuster that applies `_adjustRequestParams()`', async () => {
    const adjustedRequestParams = new Deferred<Partial<CcRequestParams>>();
    const stream = new (class extends CcStream {
      protected _adjustRequestParams(requestParams: Partial<CcRequestParams>): Partial<CcRequestParams> {
        requestParams.queryParams?.set('adjusted', 'yes');
        return requestParams;
      }
    })(
      (adjustRequestParams) => {
        adjustedRequestParams.resolve(adjustRequestParams!({ url: '/', queryParams: new QueryParams() }));
        throw new Error('no request needed');
      },
      { retry: null, isDebugEnabled: false, heartbeatPeriod: 20, healthcheckInterval: 10 },
    );

    stream.start().catch(() => {});

    expect((await adjustedRequestParams.promise).queryParams?.get('adjusted')).toBe('yes');
  });

  it('GET request should open stream', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({
        status: 200,
        events: [END_OF_STREAM],
        delayBetween: 10,
      });

    await spiedStream.start();

    await spiedStream.verifyCounts({ open: 1 });
  });

  it('POST request should open stream', async () => {
    const spiedStream = createAndSpyStream({ method: 'POST', url: '/' });
    await newScenario()
      .when({ method: 'POST', path: '/' })
      .respond({
        status: 200,
        events: [END_OF_STREAM],
        delayBetween: 10,
      });

    await spiedStream.start();

    await spiedStream.verifyCounts({ open: 1 });
  });

  it('should run expected Http request', async () => {
    const spiedStream = createAndSpyStream({
      method: 'POST',
      url: '/',
      body: 'body',
      headers: new HeadersBuilder().contentTypeTextPlain().withHeader('x-header', 'x-value').build(),
      queryParams: new QueryParams().append('param1', 'value1').append('param2', 'value2'),
    });
    await newScenario()
      .when({ method: 'POST', path: '/' })
      .respond({
        status: 200,
        events: [END_OF_STREAM],
        delayBetween: 10,
      })
      .thenCall(() => spiedStream.start())
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.method).toBe('POST');
        expect(calls.first.path).toBe('/');
        expect(calls.first.headers.accept).toBe('text/event-stream');
        expect(calls.first.headers['content-type']).toBe('text/plain');
        expect(calls.first.headers['x-header']).toBe('x-value');
        expect(calls.first.queryParams).toEqual({ param1: 'value1', param2: 'value2' });
      });

    await spiedStream.verifyCounts({ open: 1 });
  });

  it('should override accept header and cache config', async () => {
    // fake caching request response
    await requestWithCache<string>(
      {
        method: 'GET',
        url: `${newScenario.mockClient.baseUrl}/`,
        headers: new HeadersBuilder().acceptEventStream().build(),
        cache: { ttl: 100 },
        isCorsEnabled: false,
        timeout: 0,
        isDebugEnabled: false,
        isIdempotent: true,
      },
      <CommandOutput>() =>
        Promise.resolve({
          status: 200,
          headers: new Headers(),
          body: 'body' as CommandOutput,
          requestDuration: 0,
          hasHitCache: false,
        }),
    );

    const spiedStream = createAndSpyStream({
      method: 'GET',
      url: '/',
      headers: new HeadersBuilder().acceptJson().build(),
      // cache should not be used even if we ask so
      cache: { ttl: 100 },
    });

    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({
        status: 200,
        events: [END_OF_STREAM],
        delayBetween: 10,
      })
      .thenCall(() => spiedStream.start())
      .verify((calls) => {
        expect(calls.count).toBe(1);
        expect(calls.first.headers.accept).toBe('text/event-stream');
      });

    await spiedStream.verifyCounts({ open: 1 });
  });

  it('streams opened at the same time on the same URL should each receive every event', async () => {
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, events: [MESSAGE, MESSAGE, END_OF_STREAM], delayBetween: 10 });

    const streams = [1, 2].map(() => {
      const eventStub = vi.fn();
      const stream = new CcStream(
        () => ({
          isCorsEnabled: false,
          timeout: 0,
          cache: null,
          isDebugEnabled: false,
          isIdempotent: true,
          method: 'GET',
          url: `${newScenario.mockClient.baseUrl}/`,
        }),
        { retry: null, isDebugEnabled: false, heartbeatPeriod: 20, healthcheckInterval: 10 },
      ).on('EVENT', (evt) => {
        eventStub(evt.data);
      });
      return { stream, eventStub };
    });

    try {
      // a stream body can only be read once, so each stream needs a connection of its own
      const closeReasons = await Promise.all(streams.map(({ stream }) => stream.start()));

      expect(closeReasons).toEqual([{ type: 'UNTIL_REACHED' }, { type: 'UNTIL_REACHED' }]);
      streams.forEach(({ eventStub }) => {
        expect(eventStub).toHaveBeenCalledTimes(2);
      });
    } finally {
      streams.forEach(({ stream }) => stream.close({ type: 'END_OF_TEST' }));
    }
  });

  it('unknown url should lead to failure with CcHttpError', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });

    void spiedStream.start();

    await spiedStream.verifyCounts({ failure: 1 }, 20);
    expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
  });

  it('non 200 status code should lead to failure with CcHttpError', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario().when({ method: 'GET', path: '/' }).respond({
      status: 400,
      body: 'invalid request',
    });

    void spiedStream.start();

    await spiedStream.verifyCounts({ failure: 1 }, 20);
    expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
  });

  it('invalid response content type should lead to failure with CcClientError', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario().when({ method: 'GET', path: '/' }).respond({
      status: 200,
      body: 'invalid content type',
    });

    void spiedStream.start();

    await spiedStream.verifyCounts({ failure: 1 }, 20);
    expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcClientError);
    expect((spiedStream.stubs.failure.mock.calls[0][0] as CcClientError).code).toBe('SSE_INVALID_CONTENT_TYPE');
  });

  it('receiving END_OF_STREAM event should close stream properly', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({
        status: 200,
        events: [END_OF_STREAM, CLOSE_STREAM],
        delayBetween: 10,
      });

    const result = await spiedStream.start();

    await spiedStream.verifyCounts({ success: 1, failure: 0 });
    expect(result).toEqual({ type: 'UNTIL_REACHED' });
  });

  it('should receive all events and close properly after END_OF_STREAM event', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({
        status: 200,
        events: [
          { type: 'message', event: 'EVENT', data: 'hello John' },
          { type: 'message', event: 'EVENT', data: 'hello Jack' },
          { type: 'message', event: 'EVENT', data: 'hello Mary' },
          END_OF_STREAM,
        ],
        delayBetween: 10,
      });

    const result = await spiedStream.start();

    await spiedStream.verifyCounts({ event: 3, success: 1 });
    expect(result).toEqual({ type: 'UNTIL_REACHED' });
    expect(spiedStream.stubs.event.mock.calls[0][0]).toBe('hello John');
    expect(spiedStream.stubs.event.mock.calls[1][0]).toBe('hello Jack');
    expect(spiedStream.stubs.event.mock.calls[2][0]).toBe('hello Mary');
  });

  it('receiving heartbeat and events should not timeout', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({
        status: 200,
        events: [
          HEARTBEAT,
          { type: 'message', event: 'EVENT', data: 'hello world' },
          { type: 'message', event: 'EVENT', data: 'hello world' },
          { type: 'message', event: 'EVENT', data: 'hello world' },
          { type: 'message', event: 'EVENT', data: 'hello world' },
          { type: 'message', event: 'EVENT', data: 'hello world' },
          HEARTBEAT,
          HEARTBEAT,
          HEARTBEAT,
          HEARTBEAT,
          END_OF_STREAM,
        ],
        delayBetween: 10,
      });

    await spiedStream.start();

    await spiedStream.verifyCounts({ open: 1, retry: 0, event: 5, failure: 0 });
  });

  it('pause stream should not timeout', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({
        status: 200,
        events: [HEARTBEAT],
        delayBetween: 10,
      });
    void spiedStream.start();
    await spiedStream.verifyCounts({ open: 1, retry: 0, event: 0, failure: 0 }, 20);

    spiedStream.stream.pause();
    await sleep(100);

    await spiedStream.verifyCounts({ open: 1, retry: 0, event: 0, failure: 0 });
  });

  it('pausing stream from an open listener should keep it paused', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    spiedStream.stream.onOpen(() => spiedStream.stream.pause());
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 });

    void spiedStream.start();
    await spiedStream.verifyCounts({ open: 1 }, 50);
    // past the heartbeat period, which would fail the stream had its heartbeat check outlived the pause
    await sleep(50);

    await spiedStream.verifyCounts({ request: 1, open: 1, retry: 0, failure: 0 });
    expect(spiedStream.stream.state).toBe('paused');
  });

  it('pausing stream while connecting should abort the attempt', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 }, 100);

    void spiedStream.start();
    await sleep(20);
    expect(spiedStream.stream.state).toBe('connecting');
    spiedStream.stream.pause();
    // past the delay of the response
    await sleep(150);

    await spiedStream.verifyCounts({ request: 1, open: 0, retry: 0, failure: 0 });
    expect(spiedStream.stream.state).toBe('paused');

    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 });
    spiedStream.stream.resume();

    await spiedStream.verifyCounts({ request: 2, open: 1 }, 50);
  });

  it('pausing stream once its response is received should not open it', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      // the response is there, its abort cannot reject it anymore
      Promise.resolve(sseResponseEndedByServer()).then((response) => {
        spiedStream.stream.pause();
        return response;
      }),
    );

    void spiedStream.start();
    await sleep(50);

    await spiedStream.verifyCounts({ request: 1, open: 0, retry: 0, event: 0, failure: 0, success: 0 });
    expect(spiedStream.stream.state).toBe('paused');
  });

  it('pausing and resuming stream while connecting should connect once', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      // enough heartbeats to outlast the test: without retry, the end of the response fails the stream
      .respond({ status: 200, events: Array<MockSseEvent>(20).fill(HEARTBEAT), delayBetween: 10 }, 50);

    void spiedStream.start();
    await sleep(20);
    expect(spiedStream.stream.state).toBe('connecting');
    spiedStream.stream.pause();
    spiedStream.stream.resume();
    // past the delay of the response
    await sleep(100);

    await spiedStream.verifyCounts({ request: 2, open: 1, retry: 0, failure: 0 });
    expect(spiedStream.stream.state).toBe('open');
  });

  it('pausing and resuming stream once its response is received should open it once', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() =>
        // the response is there, its abort cannot reject it anymore
        Promise.resolve(sseResponseEndedByServer()).then((response) => {
          spiedStream.stream.pause();
          spiedStream.stream.resume();
          return response;
        }),
      )
      .mockImplementation(() => Promise.resolve(sseResponseEndedByServer()));

    void spiedStream.start();
    await sleep(50);

    await spiedStream.verifyCounts({ request: 2, open: 1, retry: 0, event: 1, failure: 0, success: 1 });
    expect(spiedStream.stream.state).toBe('closed');
  });

  it('pausing and resuming stream while open should reconnect once', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, events: [HEARTBEAT, HEARTBEAT, HEARTBEAT, HEARTBEAT, HEARTBEAT], delayBetween: 10 });

    void spiedStream.start();
    await spiedStream.verifyCounts({ open: 1 }, 50);
    spiedStream.stream.pause();
    spiedStream.stream.resume();
    await sleep(30);

    await spiedStream.verifyCounts({ request: 2, open: 2, retry: 0, failure: 0 });
    expect(spiedStream.stream.state).toBe('open');
  });

  it('pausing stream already paused should throw', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 });

    void spiedStream.start();
    await spiedStream.verifyCounts({ open: 1 }, 50);
    spiedStream.stream.pause();

    expect(() => spiedStream.stream.pause()).toThrow(CcClientError);
  });

  it('closing stream while forging the request should not connect', async () => {
    const requestForged = new Deferred<void>();
    const stream = new CcStream(
      async () => {
        await requestForged.promise;
        return {
          isCorsEnabled: false,
          timeout: 0,
          cache: null,
          isDebugEnabled: false,
          isIdempotent: true,
          method: 'GET',
          url: `${newScenario.mockClient.baseUrl}/`,
        };
      },
      { retry: null, isDebugEnabled: false, heartbeatPeriod: 20, healthcheckInterval: 10 },
    );

    try {
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 })
        .thenCall(async () => {
          const closeReason = stream.start();
          stream.close({ type: 'END_OF_TEST' });
          requestForged.resolve();

          expect(await closeReason).toEqual({ type: 'END_OF_TEST' });
          // long enough for the request to reach the mock and the stream to open
          await sleep(50);
        })
        .verify((calls) => {
          expect(calls.count).toBe(0);
        });

      expect(stream.state).toBe('closed');
    } finally {
      stream.close({ type: 'END_OF_TEST' });
    }
  });

  it('resume stream should run request with last event ID header', async () => {
    const spiedStream = createAndSpyStream({ url: '/' });
    await newScenario()
      .when({ method: 'GET', path: '/' })
      .respond({
        status: 200,
        events: [
          { type: 'message', event: 'EVENT', id: '210041493:43875:0' },
          { type: 'message', event: 'EVENT', id: '210041493:43875:1' },
          { type: 'message', event: 'EVENT', id: '210041493:43875:2' },
        ],
        delayBetween: 10,
      })
      .thenCall(async () => {
        void spiedStream.start();
        // make sure the 3 events have been processed
        await spiedStream.verifyCounts({ event: 3 }, 50);
        spiedStream.stream.pause();
        await sleep(20);
        spiedStream.stream.resume();
        // make sure the re-open has been done avec resume
        await spiedStream.verifyCounts({ open: 2 }, 20);
      })
      .verify((calls) => {
        expect(calls.first.headers).not.toHaveProperty('last-event-id');
        expect(calls.last.headers['last-event-id']).toBe('210041493:43875:2');
      });
  });

  describe('without retry', () => {
    it('no more heartbeat should lead to failure without retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 200,
          events: [HEARTBEAT],
          delayBetween: 10,
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 1, retry: 0, failure: 1 }, 50);
      expect((spiedStream.stubs.failure.mock.calls[0][0] as CcClientError).code).toBe('SSE_HEALTH_ERROR');
    });

    it('connection closed by server should lead to a failure without retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 200,
          events: [{ type: 'message', event: 'EVENT', data: 'hello world' }, CLOSE_STREAM],
          delayBetween: 10,
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 1, retry: 0, failure: 1 }, 50);
      expect((spiedStream.stubs.failure.mock.calls[0][0] as CcClientError).code).toBe('SSE_SERVER_ERROR');
    });

    it('request signal aborting while connecting should lead to a failure with its reason', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream({ url: '/', signal: abortController.signal });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [MESSAGE], delayBetween: 10 }, 100);

      void spiedStream.start();
      await sleep(20);
      abortController.abort(reason);

      await spiedStream.verifyCounts({ request: 1, open: 0, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborted before start should lead to a failure with its reason', async () => {
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream({ url: '/', signal: AbortSignal.abort(reason) });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [MESSAGE, END_OF_STREAM], delayBetween: 10 });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 0, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborting while reading should lead to a failure with its reason', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream({ url: '/', signal: abortController.signal });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: Array.from({ length: 20 }, () => MESSAGE), delayBetween: 10 });

      void spiedStream.start();
      await spiedStream.verifyCounts({ open: 1 }, 50);
      abortController.abort(reason);

      await spiedStream.verifyCounts({ request: 1, open: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborting from a listener should not emit the rest of the chunk', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream({ url: '/', signal: abortController.signal });
      spiedStream.stream.on('EVENT', () => abortController.abort(reason));
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
        // both messages in one chunk, then a body that stays open
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('event: EVENT\ndata: a\n\nevent: EVENT\ndata: b\n\n'));
          },
        });
        return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }));
      });

      void spiedStream.start();

      await spiedStream.verifyCounts({ request: 1, open: 1, event: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.event.mock.calls[0][0]).toBe('a');
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborting while paused should lead to a failure with its reason', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream({ url: '/', signal: abortController.signal });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 });

      void spiedStream.start();
      await spiedStream.verifyCounts({ open: 1 }, 50);
      spiedStream.stream.pause();
      abortController.abort(reason);

      await spiedStream.verifyCounts({ request: 1, open: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });
  });

  describe('with retry', () => {
    it('400 status code should lead to failure without retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 400,
          body: { message: '400' },
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 0, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
    });

    it('401 status code should lead to failure without retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 401,
          body: { message: '401' },
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 0, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
    });

    it('403 status code should lead to failure without retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 403,
          body: { message: '403' },
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 0, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
    });

    it('500 status code should lead to failure with retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 500,
          body: { message: '500' },
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 0, retry: 2, failure: 1 }, 150);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
    });

    it('408 status code should lead to failure with retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 408,
          body: { message: '408' },
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 0, retry: 2, failure: 1 }, 150);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
    });

    it('invalid response content type should be retried without opening the stream', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario().when({ method: 'GET', path: '/' }).respond({
        status: 200,
        body: 'invalid content type',
      });

      void spiedStream.start();

      await spiedStream.verifyCounts({ request: 3, open: 0, retry: 2, failure: 1 }, 150);
      expect((spiedStream.stubs.failure.mock.calls[0][0] as CcClientError).code).toBe('SSE_INVALID_CONTENT_TYPE');
    });

    it('429 status code should lead to failure with retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 429,
          body: { message: '429' },
        });

      void spiedStream.start();

      await spiedStream.verifyCounts({ open: 0, retry: 2, failure: 1 }, 150);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcHttpError);
    });

    it('resuming stream while retrying should connect once', async () => {
      const spiedStream = createAndSpyStream(
        { url: '/' },
        // no heartbeat timeout, so that only the retry could reconnect the open stream
        { retry: { ...RETRY, initRetryTimeout: 200 }, heartbeatPeriod: 1_000 },
      );
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();
      await spiedStream.verifyCounts({ retry: 1 }, 50);

      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 });
      spiedStream.stream.resume();
      await spiedStream.verifyCounts({ request: 2, open: 1 }, 100);

      // past the retry the error scheduled
      await sleep(250);
      await spiedStream.verifyCounts({ request: 2, open: 1, retry: 1, failure: 0 });
    });

    it('should notify each retry with its number and when the next attempt happens', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      const streamRetryCounts: Array<number> = [];
      spiedStream.stream.onRetry(() => streamRetryCounts.push(spiedStream.stream.retryCount));
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      const before = Date.now();
      void spiedStream.start();

      await spiedStream.verifyCounts({ retry: 2, failure: 1 }, 150);
      const retries = spiedStream.stubs.retry.mock.calls.map(([retry]) => retry);
      expect(retries.map((retry) => retry.retryCount)).toEqual([1, 2]);
      expect(retries.map((retry) => retry.maxRetryCount)).toEqual([2, 2]);
      expect(streamRetryCounts).toEqual([1, 2]);
      retries.forEach((retry) => {
        expect(retry.error).toBeInstanceOf(CcHttpError);
        expect(retry.retryAt.getTime()).toBeGreaterThanOrEqual(before + RETRY.initRetryTimeout);
        expect(retry.retryAt.getTime()).toBeLessThanOrEqual(Date.now() + RETRY.initRetryTimeout);
      });
    });

    it('first retry should wait the initial retry timeout, the next ones backing off from it', async () => {
      const spiedStream = createAndSpyStream(
        { url: '/' },
        { retry: { ...RETRY, initRetryTimeout: 20, backoffFactor: 2 } },
      );
      const delays: Array<number> = [];
      spiedStream.stream.onRetry(({ retryAt }) => delays.push(retryAt.getTime() - Date.now()));
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();

      await spiedStream.verifyCounts({ retry: 2, failure: 1 }, 300);
      expect(delays[0]).toBeGreaterThan(15);
      expect(delays[0]).toBeLessThanOrEqual(20);
      expect(delays[1]).toBeGreaterThan(35);
      expect(delays[1]).toBeLessThanOrEqual(40);
    });

    it('failure without retry should not notify a retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 400, body: { message: '400' } });

      void spiedStream.start();

      await spiedStream.verifyCounts({ retry: 0, failure: 1 }, 50);
    });

    it('pausing stream while retrying should cancel the retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: { ...RETRY, initRetryTimeout: 50 } });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();
      await spiedStream.verifyCounts({ retry: 1 }, 50);
      expect(spiedStream.stream.state).toBe('retrying');
      spiedStream.stream.pause();
      // past the retry the error scheduled
      await sleep(100);

      await spiedStream.verifyCounts({ request: 1, retry: 1, failure: 0 });
      expect(spiedStream.stream.state).toBe('paused');
      expect(() => spiedStream.stream.pause()).toThrow(CcClientError);

      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 });
      spiedStream.stream.resume();

      await spiedStream.verifyCounts({ request: 2, open: 1 }, 50);
    });

    it('pausing stream from a retry listener should cancel the retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      spiedStream.stream.onRetry(() => spiedStream.stream.pause());
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();
      await spiedStream.verifyCounts({ retry: 1 }, 50);
      // past the retry the error scheduled
      await sleep(50);

      await spiedStream.verifyCounts({ request: 1, retry: 1, failure: 0 });
      expect(spiedStream.stream.state).toBe('paused');
    });

    it('pausing stream while retrying to connect should abort the attempt', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();
      await spiedStream.verifyCounts({ retry: 1 }, 50);
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [HEARTBEAT], delayBetween: 10 }, 100);
      await spiedStream.verifyCounts({ request: 2 }, 50);
      expect(spiedStream.stream.state).toBe('connecting');
      spiedStream.stream.pause();
      // past the delay of the response
      await sleep(150);

      await spiedStream.verifyCounts({ request: 2, open: 0, retry: 1, failure: 0 });
      expect(spiedStream.stream.state).toBe('paused');
    });

    it('resuming stream while retrying should not retry past the maximum', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: { ...RETRY, initRetryTimeout: 200 } });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();
      await spiedStream.verifyCounts({ retry: 1 }, 50);
      spiedStream.stream.resume();

      await spiedStream.verifyCounts({ request: 3, retry: 2, failure: 1 }, 400);
      expect(spiedStream.stubs.retry.mock.calls.map(([retry]) => retry.retryCount)).toEqual([1, 2]);
    });

    it('pausing and resuming stream should not retry past the maximum', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: { ...RETRY, initRetryTimeout: 200 } });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();
      await spiedStream.verifyCounts({ retry: 1 }, 50);
      spiedStream.stream.pause();
      spiedStream.stream.resume();

      await spiedStream.verifyCounts({ request: 3, retry: 2, failure: 1 }, 400);
      expect(spiedStream.stubs.retry.mock.calls.map(([retry]) => retry.retryCount)).toEqual([1, 2]);
    });

    it('[error 500 + error 500 + events] should be retried and succeed', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 500,
          body: { message: '500' },
        });

      void spiedStream.start();

      // 1rst attempt (error 500) => error++
      await spiedStream.verifyCounts({ open: 0, retry: 1 }, 40);

      // 1rst retry (error 500) => error++
      await spiedStream.verifyCounts({ open: 0, retry: 2 }, 40);

      // 2nd retry (events) => open++ & event+=1 (& success because END_OF_STREAM)
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 200,
          events: [MESSAGE, END_OF_STREAM],
          delayBetween: 10,
        });

      await spiedStream.verifyCounts({ open: 1, retry: 2, failure: 0, success: 1 }, 40);
    });

    it('[events + timeout + events] should be retried and succeed', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 200,
          events: [MESSAGE, MESSAGE],
          delayBetween: 10,
        });

      void spiedStream.start();

      // 1rst attempt (events) => open++ & event+=2
      await spiedStream.verifyCounts({ open: 1, event: 2 }, 40);

      // 1rst retry (timeout) => error++
      await spiedStream.verifyCounts({ open: 1, event: 2, retry: 1 }, 60);

      // 2nd retry (events) => open++ & event+=2
      await spiedStream.verifyCounts({ open: 2, event: 4, retry: 1 }, 60);
    });

    it('network failure on a replayable request should be retried', async () => {
      // ECONNRESET is `retry-if-idempotent`: the answer comes from what the command declared
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY }, networkError('ECONNRESET', true));

      void spiedStream.start();

      await spiedStream.verifyCounts({ request: 3, retry: 2, failure: 1 }, 150);
    });

    it('network failure on a request nothing declared replayable should fail without retry', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY }, networkError('ECONNRESET', false));

      void spiedStream.start();

      await spiedStream.verifyCounts({ request: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcNetworkError);
    });

    it('network failure nothing will fix should fail without retry, replayable or not', async () => {
      // ENOTFOUND is `do-not-retry`, and a stream that never opened has no reason to doubt it: reconnecting to a
      // host that does not resolve is a slower way of failing
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY }, networkError('ENOTFOUND', true));

      void spiedStream.start();

      await spiedStream.verifyCounts({ request: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcNetworkError);
    });

    it('http error raised by another copy of the client should be reported as is, and retried as its status says', async () => {
      // the request factory comes from the client, which may be another copy than the one the stream comes from
      const httpError = (status: number) =>
        new ForeignCcHttpError('some.code', {} as CcRequest, {
          status,
          headers: new Headers(),
          body: undefined,
          requestDuration: 0,
          hasHitCache: false,
        });

      const error400 = httpError(400);
      const spiedStream400 = createAndSpyStream({ url: '/' }, { retry: RETRY }, error400);
      void spiedStream400.start();
      await spiedStream400.verifyCounts({ request: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream400.stubs.failure.mock.calls[0][0]).toBe(error400);

      const error503 = httpError(503);
      const spiedStream503 = createAndSpyStream({ url: '/' }, { retry: RETRY }, error503);
      void spiedStream503.start();
      await spiedStream503.verifyCounts({ request: 3, retry: 2, failure: 1 }, 150);
      expect(spiedStream503.stubs.failure.mock.calls[0][0]).toBe(error503);
    });

    it('network failure nothing will fix should be retried once the stream has been open', async () => {
      // the same ENOTFOUND, from a host that did resolve a moment ago: that is a resolver coming back, not a typo
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY }, (attempt) =>
        attempt === 1 ? undefined : networkError('ENOTFOUND', true),
      );
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [MESSAGE] });

      void spiedStream.start();

      // the heartbeat times out the open connection, then both reconnections fail to resolve
      await spiedStream.verifyCounts({ request: 3, open: 1, retry: 2, failure: 1 }, 150);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcNetworkError);
    });

    it('network failure a reconnection cannot outlive should fail even once the stream has been open', async () => {
      // having been open only speaks for the failures a stream waits out, and a certificate is not one of them
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY }, (attempt) =>
        attempt === 1 ? undefined : networkError('DEPTH_ZERO_SELF_SIGNED_CERT', true),
      );
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [MESSAGE] });

      void spiedStream.start();

      await spiedStream.verifyCounts({ request: 2, open: 1, retry: 1, failure: 1 }, 150);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBeInstanceOf(CcNetworkError);
    });

    it('a connection cut while the body is being read should be retried', async () => {
      // what a redeployment of the API does to an open stream: it was connected, events were coming, and the
      // instance serving them goes away without an END_OF_STREAM event
      let attempt = 0;
      vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
        attempt++;
        return Promise.resolve(attempt === 1 ? sseResponseCutMidBody() : sseResponseEndedByServer());
      });
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });

      void spiedStream.start();

      // the reconnection picks the stream back up, and it ends on the END_OF_STREAM of the second attempt
      await spiedStream.verifyCounts({ request: 2, open: 2, retry: 1, failure: 0, success: 1 }, 150);
    });

    it('[success + timeout + error 500 + error 500] should be retried and fail', async () => {
      const spiedStream = createAndSpyStream({ url: '/' }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 200,
          events: [MESSAGE, MESSAGE],
          delayBetween: 10,
        });

      void spiedStream.start();

      // 1rst attempt (events) => open++ & event+=2
      await spiedStream.verifyCounts({ open: 1, event: 2, retry: 0 }, 40);

      // 1rst retry (timeout) => error++
      await spiedStream.verifyCounts({ open: 1, event: 2, retry: 1 }, 60);

      // 2nd retry (error 500) => error++ & failure
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({
          status: 500,
          body: { message: '500' },
        });
      await spiedStream.verifyCounts({ open: 1, event: 2, retry: 2, failure: 1 }, 60);
    });

    it('request signal aborting while connecting should lead to a failure with its reason, without retry', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream({ url: '/', signal: abortController.signal }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [MESSAGE], delayBetween: 10 }, 100);

      void spiedStream.start();
      await sleep(20);
      abortController.abort(reason);

      // an abort is what the caller asked for, reconnecting would undo it
      await spiedStream.verifyCounts({ request: 1, open: 0, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborting while reading should lead to a failure with its reason, without retry', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream({ url: '/', signal: abortController.signal }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: Array.from({ length: 20 }, () => MESSAGE), delayBetween: 10 });

      void spiedStream.start();
      await spiedStream.verifyCounts({ open: 1 }, 50);
      abortController.abort(reason);

      await spiedStream.verifyCounts({ request: 1, open: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborting while retrying should lead to a failure with its reason, right away', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      const spiedStream = createAndSpyStream(
        { url: '/', signal: abortController.signal },
        // a wait longer than the test waits for the failure
        { retry: { ...RETRY, initRetryTimeout: 1_000 } },
      );
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 500, body: { message: '500' } });

      void spiedStream.start();
      await spiedStream.verifyCounts({ retry: 1 }, 50);
      abortController.abort(reason);

      await spiedStream.verifyCounts({ request: 1, retry: 1, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborting while forging the request should lead to a failure with its reason, without retry', async () => {
      const abortController = new AbortController();
      const reason = new Error('navigated away');
      // the first attempt opens, so that the stream knows the signal when the second one fails to forge its request
      const spiedStream = createAndSpyStream(
        { url: '/', signal: abortController.signal },
        { retry: RETRY },
        (attempt) => {
          if (attempt === 1) {
            return undefined;
          }
          abortController.abort(reason);
          return networkError('ECONNRESET', true);
        },
      );
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: [MESSAGE] });

      void spiedStream.start();

      // the heartbeat times out the open connection, then the reconnection fails after the abort
      await spiedStream.verifyCounts({ request: 2, open: 1, retry: 1, failure: 1 }, 150);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });

    it('request signal aborting with a reason that can be retried should lead to a failure with it, without retry', async () => {
      const abortController = new AbortController();
      const reason = new CcClientError('navigated away', 'SSE_CLIENT_ERROR');
      const spiedStream = createAndSpyStream({ url: '/', signal: abortController.signal }, { retry: RETRY });
      await newScenario()
        .when({ method: 'GET', path: '/' })
        .respond({ status: 200, events: Array.from({ length: 20 }, () => MESSAGE), delayBetween: 10 });

      void spiedStream.start();
      await spiedStream.verifyCounts({ open: 1 }, 50);
      abortController.abort(reason);

      await spiedStream.verifyCounts({ request: 1, open: 1, retry: 0, failure: 1 }, 50);
      expect(spiedStream.stubs.failure.mock.calls[0][0]).toBe(reason);
    });
  });
});
