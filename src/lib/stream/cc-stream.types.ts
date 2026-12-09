import type { CcRequest, CcRequestParams } from '../../types/request.types.ts';
import type { SelfOrPromise } from '../../types/utils.types.ts';
import type { CcClientError } from '../error/cc-client-errors.ts';

/**
 * Adjusts the request params of a stream attempt before they are sent, like a logs stream lowering its `limit` by
 * the logs it already delivered.
 * It receives a copy for this attempt only, so it can change it in place, and returns the params to send.
 */
export type CcStreamRequestParamsAdjuster = (requestParams: Partial<CcRequestParams>) => Partial<CcRequestParams>;

/**
 * Factory function that creates the HTTP request of each attempt of a stream.
 * It applies the given adjuster on the request params before the request hook and the auth see them.
 */
export type CcStreamRequestFactory = (adjustRequestParams?: CcStreamRequestParamsAdjuster) => SelfOrPromise<CcRequest>;

/** Configuration options for CcStream instances */
export interface CcStreamConfig {
  /** Retry configuration (null to disable retries) */
  retry: RetryConfig | null;
  /** Expected period between heartbeat messages in milliseconds */
  heartbeatPeriod: number;
  /** Interval for checking connection health in milliseconds */
  healthcheckInterval: number;
  /** Enable debug logging for stream operations */
  isDebugEnabled: boolean;
}

/** Configuration options for CcStream instances where all properties are deeply optional */
export interface CcStreamConfigPartial extends Partial<Omit<CcStreamConfig, 'retry'>> {
  /** Retry configuration (null to disable retries) */
  retry?: Partial<RetryConfig> | null;
}

/** Configuration for retry behaviour on connection failures */
export interface RetryConfig {
  /** Multiplier for exponential backoff (e.g., 1.25 = 25% increase per retry) */
  backoffFactor: number;
  /** Initial retry delay in milliseconds */
  initRetryTimeout: number;
  /** Maximum number of retry attempts (use Infinity for unlimited) */
  maxRetryCount: number;
}

/**
 * Possible states of a CcStream
 *
 * `retrying` is the wait between a failed attempt and the next one, `paused` a pause its consumer asked for.
 */
export type CcStreamState = 'init' | 'connecting' | 'open' | 'retrying' | 'paused' | 'closed';

/** What a stream tells the listeners of its `retry` event, once its next attempt is scheduled */
export interface CcStreamRetry {
  /** The failure the stream retries after */
  error: CcClientError;
  /** The number of this retry, 1 for the first one: the value `CcStream.retryCount` holds until the next attempt */
  retryCount: number;
  /** The number of retries the stream makes before giving up (may be `Infinity`) */
  maxRetryCount: number;
  /** When the stream makes its next attempt */
  retryAt: Date;
}

/** Information about why a stream was closed */
export interface CcStreamCloseReason {
  /** The reason type for closing */
  // oxlint-disable-next-line typescript/no-redundant-type-constituents -- 'UNKNOWN' documents the sentinel value while allowing arbitrary reason strings
  type: string | 'UNKNOWN';
}
