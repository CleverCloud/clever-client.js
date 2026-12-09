import type { MockSseEvent, NewScenario } from '@clevercloud/doublure';
import { doublureHooks } from '@clevercloud/doublure/testing';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LogsStream } from '../../../../../../src/clients/cc-api/commands/log/abstract-logs-stream-command.ts';
import { QueryParams } from '../../../../../../src/lib/request/query-params.ts';
import type { CcStreamRequestFactory } from '../../../../../../src/lib/stream/cc-stream.types.ts';
import { sleep } from '../../../../../lib/timers.ts';

const LOG: MockSseEvent = { type: 'message', event: 'LOG', data: { message: 'hello' } };
const HEARTBEAT: MockSseEvent = { type: 'message', event: 'HEARTBEAT' };

describe('LogsStream', () => {
  let newScenario: NewScenario;
  let stream: LogsStream<unknown> | null = null;

  const hooks = doublureHooks();

  beforeAll(async () => {
    newScenario = await hooks.before();
  });
  beforeEach(hooks.beforeEach);
  afterEach(() => {
    stream?.close({ type: 'END_OF_TEST' });
    stream = null;
  });
  afterAll(hooks.after);

  function createStream(limit: number | undefined): LogsStream<unknown> {
    const requestFactory: CcStreamRequestFactory = (adjustRequestParams) => {
      const requestParams = adjustRequestParams!({
        method: 'GET',
        url: `${newScenario.mockClient.baseUrl}/logs`,
        queryParams: new QueryParams().append('limit', limit),
      });
      return {
        isCorsEnabled: false,
        timeout: 0,
        cache: null,
        isDebugEnabled: false,
        isIdempotent: true,
        method: 'GET',
        url: requestParams.url!,
        queryParams: requestParams.queryParams,
      };
    };
    return new LogsStream<unknown>(
      'LOG',
      (payload) => payload,
      requestFactory,
      { retry: null, isDebugEnabled: false, heartbeatPeriod: 200, healthcheckInterval: 100 },
      limit,
    );
  }

  async function reconnectAfterLogs(limit: number | undefined): Promise<Array<Record<string, unknown>>> {
    const logsStream = createStream(limit);
    stream = logsStream;
    const queryParams: Array<Record<string, unknown>> = [];
    await newScenario()
      .when({ method: 'GET', path: '/logs' })
      .respond({ status: 200, events: [LOG, LOG, LOG, HEARTBEAT, HEARTBEAT, HEARTBEAT], delayBetween: 10 })
      .thenCall(async () => {
        const received: Array<unknown> = [];
        logsStream.onLog((log) => received.push(log));
        void logsStream.start();
        while (received.length < 3) {
          await sleep(5);
        }
        logsStream.pause();
        logsStream.resume();
        await sleep(20);
      })
      .verify((calls) => {
        for (let index = 0; index < calls.count; index++) {
          queryParams.push(calls.at(index).queryParams);
        }
      });
    return queryParams;
  }

  it('should lower the `limit` of a reconnection by the logs it already delivered', async () => {
    const queryParams = await reconnectAfterLogs(10);

    expect(queryParams).toEqual([{ limit: '10' }, { limit: '7' }]);
  });

  it('should not set a `limit` on a reconnection when the first request had none', async () => {
    const queryParams = await reconnectAfterLogs(undefined);

    expect(queryParams).toEqual([{}, {}]);
  });
});
