import type {
  CcRequestConfig,
  CcRequestConfigPartial,
  CcRequestParams,
  RequestCachePolicy,
} from '../types/request.types.ts';
import type { UnknownToClient } from '../types/utils.types.ts';

/**
 * Creates a new object with the specified properties omitted.
 *
 * @param obj - The source object to create a subset from
 * @param keys - The property keys to omit from the result
 * @returns A new object without the specified keys
 *
 * @example
 * const user = { name: 'John', age: 30, password: 'secret' };
 * const safeUser = omit(user, 'password');
 * // Result: { name: 'John', age: 30 }
 */
export function omit<T extends object, K extends keyof T>(obj: T, ...keys: Array<K>): Omit<T, K> {
  const result = { ...obj };
  keys.forEach((key) => delete result[key]);
  return result;
}

/**
 * Ensures a value is an array. If the input is already an array, returns it as-is;
 * otherwise, wraps the input in an array.
 *
 * @param value - The value to convert to an array
 * @returns An array containing the input value(s)
 *
 * @example
 * toArray(5)        // [5]
 * toArray([1, 2])   // [1, 2]
 */
export function toArray<T>(value: T | Array<T>): Array<T> {
  return Array.isArray(value) ? value : [value];
}

/**
 * Normalizes various date formats into an ISO string representation.
 * Handles Date objects, timestamps, and string dates.
 * It absorbs the quirks of the dates our APIs send:
 * - a `[zone]` suffix (`[UTC]`, `[GMT]`, `[Europe/Paris]`) is dropped, the offset before it already pins the moment,
 * - a date-time without offset is read as UTC, rather than as the local time `Date` would read it as.
 *
 * @param date - The date to normalize
 * @returns The date in ISO string format, or undefined if input is null/undefined
 * @throws {Error} If the input cannot be parsed as a valid date
 *
 * @example
 * normalizeDate(new Date('2023-01-01'))          // '2023-01-01T00:00:00.000Z'
 * normalizeDate('2023-01-01T12:00:00Z[UTC]')     // '2023-01-01T12:00:00.000Z'
 * normalizeDate('2023-01-01T12:00:00')           // '2023-01-01T12:00:00.000Z'
 * normalizeDate(1672531200000)                   // '2023-01-01T00:00:00.000Z'
 */
export function normalizeDate(date: Date | string | number | null | undefined): string | undefined {
  if (date == null) {
    return undefined;
  }

  let parsedDate: Date | undefined;

  if (date instanceof Date) {
    parsedDate = date;
  } else if (typeof date === 'number') {
    parsedDate = new Date(date);
  } else if (typeof date === 'string') {
    // drop a potential '[zone]' suffix: the offset before it already pins the moment
    const withoutZoneId = date.replace(/\[[^\]]+]$/, '');
    // a date-time without offset would be read as local time, our APIs send them in UTC
    const hasTime = /T\d{2}:\d{2}/.test(withoutZoneId);
    const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(withoutZoneId);

    parsedDate = new Date(hasTime && !hasOffset ? `${withoutZoneId}Z` : withoutZoneId);
  }

  if (parsedDate != null) {
    return parsedDate.toISOString();
  }

  throw new Error(`Invalid date: ${String(date)}`);
}

/**
 * Generates a cryptographically secure random UUID using the crypto module.
 *
 * @returns A Promise that resolves to a random UUID v4
 *
 * @example
 * const id = await randomUUID();
 * // Result: '123e4567-e89b-12d3-a456-426614174000'
 */
export function randomUUID(): Promise<string> {
  return Promise.resolve(crypto.randomUUID());
}

/**
 * Creates a safe URL by automatically encoding interpolated values using `encodeURIComponent()`.
 * Uses template literal syntax for clean and safe URL construction.
 * String values are URL-encoded while other types are converted to strings.
 *
 * @param strings - The string literals from the template
 * @param values - The interpolated values to be encoded
 * @returns The safely constructed URL string
 *
 * @example
 * const name = 'John Doe';
 * const id = 123;
 * const url = safeUrl`/users/${name}/profile/${id}`;
 * // Result: '/users/John%20Doe/profile/123'
 */
export function safeUrl(strings: TemplateStringsArray, ...values: Array<unknown>): string {
  let result = '';

  strings.forEach((string, index) => {
    result += string + encode(values[index]);
  });

  return result;
}

/**
 * Checks whether a URL is absolute (starts with `http://` or `https://`).
 * Absolute URLs are used as is by clients, instead of being appended to the client base URL.
 *
 * @param url - The URL to check
 * @returns Whether the URL is absolute
 */
export function isAbsoluteUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/**
 * Checks whether a URL sits under a base URL, on a path segment boundary.
 * This is used to decide whether credentials may be sent along with a request: a command targeting another
 * origin, or a sibling path outside the base URL, must not receive the client credentials.
 *
 * Both URLs are parsed before being compared, so dot segments are resolved and the scheme, the host and the
 * port are compared on their normalized form. The path comparison is segment aware, so `https://example.com/api`
 * contains `https://example.com/api/2` but not `https://example.com/api2`.
 *
 * A URL that cannot be parsed is considered outside of the base URL.
 *
 * @param baseUrl - The base URL delimiting the scope
 * @param url - The URL to check
 * @returns Whether the URL sits under the base URL
 */
export function isUrlWithinBaseUrl(baseUrl: string, url: string): boolean {
  let parsedBaseUrl: URL;
  let parsedUrl: URL;
  try {
    parsedBaseUrl = new URL(baseUrl, globalThis.location?.href);
    parsedUrl = new URL(url, globalThis.location?.href);
  } catch {
    return false;
  }

  // `origin` is not used here because it collapses to the opaque value `null` for non special schemes,
  // which would make two unrelated URLs compare as equal
  if (parsedUrl.protocol !== parsedBaseUrl.protocol || parsedUrl.host !== parsedBaseUrl.host) {
    return false;
  }

  const basePath = parsedBaseUrl.pathname.endsWith('/') ? parsedBaseUrl.pathname.slice(0, -1) : parsedBaseUrl.pathname;

  // the path either is the base path itself, or continues on a segment boundary
  return parsedUrl.pathname === basePath || parsedUrl.pathname.startsWith(basePath + '/');
}

/**
 * Encodes a string to base64 with proper UTF-8 handling.
 * Safely handles non-ASCII characters by first encoding to UTF-8
 * before performing the base64 transformation.
 *
 * @param string - The string to encode
 * @returns The base64 encoded string
 *
 * @example
 * encodeToBase64('Hello 世界');
 * // Result: 'SGVsbG8g5LiW55WM'
 */
export function encodeToBase64(string: string): string {
  // encode string to utf-8
  const bytes = new TextEncoder().encode(string);
  // convert bytes into string
  const binString = Array.from(bytes, (byte) => String.fromCodePoint(byte)).join('');
  // encode into base64
  return btoa(binString);
}

/**
 * Sorts an array of objects by multiple keys with customizable sort order.
 * Supports both direct property access and custom getter functions.
 *
 * @param array - The array to sort
 * @param keys - Sort keys or objects with key and order
 * @return A new sorted array
 *
 * @example
 * // Sort by property keys
 * const users = [
 *   { name: 'John', age: 30 },
 *   { name: 'Alice', age: 30 }
 * ];
 * sortBy(users, 'age', { key: 'name', order: 'desc' });
 * // Result: [{ name: 'John', age: 30 }, { name: 'Alice', age: 30 }]
 *
 * // Sort using custom getter function
 * const items = [
 *   { date: '2023-01-01' },
 *   { date: '2024-01-01' }
 * ];
 * sortBy(items, item => new Date(item.date));
 * // Result: [{ date: '2023-01-01' }, { date: '2024-01-01' }]
 */
export function sortBy<T extends object, K extends keyof T | ((item: T) => unknown)>(
  array: Array<T>,
  ...keys: Array<K | { key: K; order: 'asc' | 'desc' }>
): Array<T> {
  if (array.length === 0) {
    return [];
  }

  return [...array].sort((a, b) => {
    for (const keyDefinition of keys) {
      const key = typeof keyDefinition === 'object' ? keyDefinition.key : keyDefinition;
      const getter: (item: T) => unknown = typeof key === 'function' ? key : (item) => item[key as keyof T];

      const order = typeof keyDefinition === 'object' ? keyDefinition.order : 'asc';
      const orderFactor = order === 'asc' ? 1 : -1;

      // Values are compared with relational operators; cast through the primitive form JS coerces to.
      const first = getter(a) as number;
      const second = getter(b) as number;
      if (first < second) {
        return orderFactor * -1;
      }
      if (first > second) {
        return orderFactor * 1;
      }
    }
    return 0;
  });
}

/**
 * Merges two objects while ignoring null properties from the second object.
 * Useful for partial updates where null values should not override existing values.
 *
 * @param object1 - The base object to merge into
 * @param object2 - The object with updates (can be null)
 * @returns A new merged object
 *
 * @example
 * const user = { name: 'John', age: 30 };
 * const update = { name: null, age: 31 };
 * merge(user, update);
 * // Result: { name: 'John', age: 31 }
 */
export function merge<T>(object1: T, object2: Partial<T> | undefined): T {
  const o2 = object2 == null ? {} : pickNonNull(object2);
  return { ...object1, ...o2 };
}

/**
 * Creates a new object with all null or undefined properties removed.
 *
 * @param object - The source object to clean
 * @returns A new object without null/undefined properties
 *
 * @example
 * const obj = { a: 1, b: null, c: undefined, d: 0 };
 * pickNonNull(obj);
 * // Result: { a: 1, d: 0 }
 */
export function pickNonNull<T>(object: T): Partial<T> {
  const result = { ...object };

  for (const key in result) {
    if (result[key as keyof T] == null) {
      delete result[key as keyof T];
    }
  }

  return result;
}

/**
 * Gets the signal the requests sent with the given configuration abort with: the signal of that
 * configuration, or else the default signal of the client.
 *
 * @param requestConfig - The request configuration a command is sent with
 * @param defaultRequestConfig - The default request configuration of the client
 * @returns The signal, if any
 */
export function getRequestSignal(
  requestConfig: CcRequestConfigPartial | undefined,
  defaultRequestConfig: CcRequestConfigPartial | undefined,
): AbortSignal | undefined {
  return requestConfig?.signal ?? defaultRequestConfig?.signal;
}

/**
 * Creates a new object with all undefined properties removed. Null properties are kept.
 *
 * @param object - The source object to clean
 * @returns A new object without undefined properties
 *
 * @example
 * const obj = { a: 1, b: null, c: undefined };
 * pickDefined(obj);
 * // Result: { a: 1, b: null }
 */
export function pickDefined<T>(object: T): Partial<T> {
  const result = { ...object };

  for (const key in result) {
    if (result[key as keyof T] === undefined) {
      delete result[key as keyof T];
    }
  }

  return result;
}

/**
 * The value the discriminant takes on the variant a discriminated union publishes for a value the
 * client does not know.
 */
export const UNKNOWN_TO_CLIENT = 'UNKNOWN_TO_CLIENT';

/**
 * Builds the variant a discriminated union publishes for a value the client does not know.
 *
 * A client is always older than the API it talks to. Rather than throwing, dropping the entry or
 * falling back to a concrete variant, a transform answers this from its `default` branch and hands
 * the raw payload to the caller.
 *
 * @template D - The key the union discriminates on
 * @param discriminant - The key the union discriminates on, `type` for most of them
 * @param payload - The payload as the API sent it
 * @returns The unknown variant, discriminated on the given key
 *
 * @example
 * unknownToClient('event', payload);
 * // Result: { event: 'UNKNOWN_TO_CLIENT', payload }
 */
export function unknownToClient<D extends string>(discriminant: D, payload: unknown): UnknownToClient<D> {
  return { [discriminant]: UNKNOWN_TO_CLIENT, payload } as UnknownToClient<D>;
}

/**
 * Combines an external AbortSignal with an AbortController's signal.
 *
 * This utility function allows chaining abort signals so that when the external
 * signal is aborted, it automatically aborts the provided AbortController as well.
 * This is useful for creating hierarchical cancellation where a parent operation
 * can cancel child operations.
 *
 * The function safely handles cases where:
 * - The external signal is null/undefined (no-op)
 * - The signals are the same instance (no-op to prevent infinite loops)
 * - The external signal is already aborted (immediate abortion)
 *
 * @param abortController - The AbortController to abort when signal is aborted
 * @param signal - External signal to listen for abort events
 *
 * @example
 * const parentController = new AbortController();
 * const childController = new AbortController();
 *
 * // When parent is aborted, child will also be aborted
 * combineWithSignal(childController, parentController.signal);
 *
 * // Later, aborting parent will also abort child
 * parentController.abort(); // childController.signal.aborted === true
 */
export function combineWithSignal(abortController: AbortController, signal: AbortSignal): void {
  // TODO: use AbortSignal.any static method when it becomes widely available
  if (signal != null && abortController.signal !== signal) {
    // a signal aborted already never dispatches its abort event again
    if (signal.aborted) {
      abortController.abort(signal.reason);
    } else {
      // removed once the controller aborts too: a long-lived signal would otherwise keep one per controller for ever
      signal.addEventListener('abort', () => abortController.abort(signal.reason), {
        once: true,
        signal: abortController.signal,
      });
    }
  }
}

/**
 * Waits for a promise shared by several callers, until it settles or the signal of this caller aborts.
 *
 * Aborting only stops this caller from waiting. It rejects with the reason of its signal, as `fetch()`
 * does, and the promise goes on for the other callers. What becomes of the shared work once nobody
 * waits for it is up to `onAbort`.
 *
 * @param promise - The shared promise to wait for
 * @param signal - The signal of this caller, if any
 * @param onAbort - Called once this caller stopped waiting because its signal aborted, including when it
 * was aborted already
 * @returns A promise settling like `promise`, unless the signal aborts first
 *
 * @example
 * // every caller shares the fetch, and the last one to leave aborts it
 * callerCount++;
 * return waitUnlessAborted(sharedFetch, signal, () => {
 *   if (--callerCount === 0) {
 *     sharedAbortController.abort();
 *   }
 * });
 */
export function waitUnlessAborted<T>(
  promise: Promise<T>,
  signal: AbortSignal | undefined,
  onAbort?: () => void,
): Promise<T> {
  if (signal == null) {
    return promise;
  }

  return new Promise((resolve, reject) => {
    const abort = (): void => {
      // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- an abort rejects with whatever the caller aborted with, like `fetch()` does
      reject(signal.reason);
      onAbort?.();
    };

    if (signal.aborted) {
      abort();
      return;
    }

    signal.addEventListener('abort', abort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', abort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', abort);
        // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- the error of the shared promise, passed on as is
        reject(error);
      },
    );
  });
}

/**
 * Merges a request configuration over a complete one.
 *
 * An `undefined` option counts as an absent option, so it keeps the base value. Only `null` resets the
 * cache. A caller can thus pass `{ signal: controller?.signal }` without dropping the default signal.
 *
 * @param baseConfig - The complete configuration to merge into
 * @param config - The configuration that overrides it
 * @returns A new complete configuration
 */
export function mergeRequestConfig(
  baseConfig: CcRequestConfig,
  config: CcRequestConfigPartial | undefined,
): CcRequestConfig {
  const overrideConfig: CcRequestConfigPartial = pickDefined(config ?? {});

  return {
    ...baseConfig,
    ...overrideConfig,
    cache: mergeCache(baseConfig.cache, overrideConfig.cache),
  };
}

/**
 * Merges a request configuration over another partial one.
 *
 * An `undefined` option counts as an absent option, as in {@link mergeRequestConfig}. The result holds
 * no `undefined` option.
 *
 * @param baseConfig - The partial configuration to merge into
 * @param config - The configuration that overrides it
 * @returns A new partial configuration
 */
export function mergeRequestConfigPartial(
  baseConfig: CcRequestConfigPartial | undefined,
  config: CcRequestConfigPartial | undefined,
): CcRequestConfigPartial {
  const bConfig: CcRequestConfigPartial = pickDefined(baseConfig ?? {});
  const overrideConfig: CcRequestConfigPartial = pickDefined(config ?? {});

  const result: CcRequestConfigPartial = {
    ...bConfig,
    ...overrideConfig,
    cache: mergeCachePartial(bConfig.cache, overrideConfig.cache),
  };
  if (result.cache === undefined) {
    delete result.cache;
  }
  return result;
}

/**
 * A Promise wrapper that provides external resolve/reject capabilities.
 *
 * @template T The type of the value that the promise will resolve to
 */
export class Deferred<T> {
  private _promise: Promise<T>;
  private _resolve!: (value: T) => void;
  private _reject!: (error: unknown) => void;

  constructor() {
    this._promise = new Promise((resolve, reject) => {
      this._resolve = resolve;
      this._reject = reject;
    });
  }

  get promise(): Promise<T> {
    return this._promise;
  }

  get resolve(): (value: T) => void {
    return this._resolve;
  }

  get reject(): (error: unknown) => void {
    return this._reject;
  }
}

export function calculateCacheKey(requestParams: Partial<CcRequestParams>): string {
  const cacheParams = [
    requestParams.url,
    requestParams.queryParams?.toObject(),
    requestParams.headers?.get('accept'),
    requestParams.headers?.get('authorization'),
  ];
  return JSON.stringify(cacheParams);
}

/**
 * Creates the brand of a kind of object, so that it can be recognized across copies of this package.
 *
 * `instanceof` only recognizes the instances of the very class it is given. An application whose
 * dependencies resolve two versions of `@clevercloud/client` bundles two copies of every class, and an
 * object built with one copy is not an instance of the other copy's class: a command built with one is
 * not recognized by a client built with the other, an error raised by one escapes the guards of the
 * other. A `Symbol.for()` key lives in the global symbol registry, which every copy shares, so the
 * brand one copy sets is the brand the other one checks.
 *
 * This makes every brand a contract between versions: a version released today recognizes the
 * objects of versions released years from now. Once released, a brand must never be renamed or
 * removed, and the kind it names must keep the members the client relies on.
 *
 * The contract runs both ways for a composite command: the client hands its own composer to the
 * foreign `compose()`, which sends its sub-commands through it. The `Composer` signature and
 * every member the client reads on a simple command (`getRequestConfig()`, `isIdempotent()`,
 * `toRequestParams()`, and so on) are therefore part of it too, so a change to either is a change
 * between versions.
 *
 * @param kind - The name of the kind, namespaced under `@clevercloud/client/`
 * @returns The brand, to give to {@link setBrand} and {@link hasBrand}
 */
export function createBrand(kind: string): symbol {
  return Symbol.for(`@clevercloud/client/${kind}`);
}

/**
 * Brands every instance of a class, subclasses included, as being of a given kind.
 *
 * Call it from a static block of the base class. The brand is set on its prototype so that every
 * subclass inherits it, and is not enumerable so that it stays out of `Object.keys()` and
 * `JSON.stringify()`.
 *
 * @param prototype - The prototype of the base class of the kind
 * @param brand - The brand of the kind, from {@link createBrand}
 */
export function setBrand(prototype: object, brand: symbol): void {
  Object.defineProperty(prototype, brand, { value: true });
}

/**
 * Whether the given value carries the given brand, whichever copy of this package created it.
 *
 * @param value - The value to test
 * @param brand - The brand of the kind, from {@link createBrand}
 */
export function hasBrand(value: unknown, brand: symbol): boolean {
  return typeof value === 'object' && value !== null && (value as Record<symbol, unknown>)[brand] === true;
}

/**
 * Safely encodes a value for URL inclusion.
 * String values are URL-encoded, other types are converted to string,
 * and null/undefined become empty string.
 *
 * @param value - The value to encode
 * @returns The encoded string
 *
 * @example
 * encode('Hello World') // 'Hello%20World'
 * encode(123)           // '123'
 * encode(null)          // ''
 */
function encode(value: unknown): string {
  if (value == null) {
    return '';
  }

  if (typeof value === 'string') {
    return encodeURIComponent(value);
  }

  // oxlint-disable-next-line typescript/no-base-to-string -- interpolated values are expected to be primitives that stringify meaningfully
  return String(value);
}

function mergeCache(
  baseCache: RequestCachePolicy | null,
  cache: Partial<RequestCachePolicy> | null | undefined,
): RequestCachePolicy | null {
  if (cache === undefined) {
    return baseCache;
  }
  if (cache == null) {
    return null;
  }
  return { ...(baseCache ?? { ttl: 0 }), ...cache };
}

function mergeCachePartial(
  baseCache: Partial<RequestCachePolicy> | null | undefined,
  cache: Partial<RequestCachePolicy> | null | undefined,
): Partial<RequestCachePolicy> | null | undefined {
  if (cache === undefined) {
    return baseCache;
  }
  if (cache == null) {
    return null;
  }
  return { ...baseCache, ...cache };
}
