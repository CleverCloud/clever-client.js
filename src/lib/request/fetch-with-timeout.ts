import { combineWithSignal } from '../utils.ts';

// not `AbortSignal.timeout()`: its timer cannot be cleared once the response arrives, so it would also abort
// the reading of the body, and with it every SSE stream lasting longer than the timeout
export function fetchWithTimeout(
  timeout: number,
  input: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  function doFetch(signal: AbortSignal | null | undefined): Promise<Response> {
    return fetch(input, { ...init, signal });
  }

  if (timeout <= 0) {
    return doFetch(init?.signal);
  }

  const ac = new AbortController();
  if (init?.signal != null) {
    combineWithSignal(ac, init.signal);
  }

  let clear: () => void;

  const requestPromise = doFetch(ac.signal).finally(() => {
    clear?.();
  });
  const timeoutPromise = new Promise<Response>((_resolve, reject) => {
    const timeoutId = setTimeout(() => {
      ac.abort();
      // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- 'TIMEOUT' is a sentinel matched by `error === 'TIMEOUT'` in doRequest
      reject('TIMEOUT');
    }, timeout);
    clear = () => clearTimeout(timeoutId);
  });

  return Promise.race([requestPromise, timeoutPromise]);
}
