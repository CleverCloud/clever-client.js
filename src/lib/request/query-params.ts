import type { QueryParamValue } from '../../types/request.types.ts';
import type { OneOrMany } from '../../types/utils.types.ts';
import { createBrand, hasBrand, setBrand } from '../brand.ts';
import { toArray } from '../utils.ts';

// A cross-version contract, see createBrand()
const QUERY_PARAMS_BRAND = createBrand('QueryParams');

export class QueryParams {
  static {
    setBrand(this.prototype, QUERY_PARAMS_BRAND);
  }

  private readonly _queryParams = new Map<string, OneOrMany<QueryParamValue> | undefined>();

  constructor(params?: Record<string, OneOrMany<QueryParamValue>> | QueryParams) {
    if (params != null) {
      if (isQueryParams(params)) {
        this.setParams(params.toObject());
      } else {
        this.setParams(params);
      }
    }
  }

  set(param: string, value: OneOrMany<QueryParamValue> | undefined): this {
    this._queryParams.set(param, value);
    return this;
  }

  setParams(params: Record<string, OneOrMany<QueryParamValue> | undefined>): this {
    Object.entries(params).forEach(([key, value]) => {
      this.set(key, value);
    });
    return this;
  }

  get(param: string): OneOrMany<QueryParamValue> | undefined {
    return this._queryParams.get(param);
  }

  append(param: string, value: OneOrMany<QueryParamValue> | undefined): this {
    if (value == null) {
      return this;
    }
    if (this._queryParams.has(param)) {
      this._queryParams.set(param, [...toArray(this._queryParams.get(param)), ...toArray(value)]);
    } else {
      this._queryParams.set(param, value);
    }
    return this;
  }

  remove(param: string): void {
    this._queryParams.delete(param);
  }

  entries(): MapIterator<[string, OneOrMany<QueryParamValue> | undefined]> {
    return this._queryParams.entries();
  }

  applyOnUrl(url: URL): void {
    this._queryParams.forEach((value, param) => {
      const values = toArray(value);
      values
        .filter((value) => value != null)
        .forEach((value) => {
          url.searchParams.append(param, String(value));
        });
    });
  }

  toObject(): Record<string, QueryParamValue | Array<QueryParamValue>> {
    return Object.fromEntries(
      Array.from(this._queryParams.entries())
        .map(function ([key, value]): [string, QueryParamValue | Array<QueryParamValue>] | null {
          if (value == null) {
            return null;
          }
          const values = toArray(value).filter((value) => value != null);
          if (values.length === 0) {
            return null;
          }
          return [key, values.length === 1 ? values[0] : values];
        })
        .filter((entry) => entry != null),
    );
  }
}

/**
 * Whether the given value is a {@link QueryParams}, whichever copy of this package created it.
 *
 * @param value - The value to test
 */
export function isQueryParams(value: unknown): value is QueryParams {
  return hasBrand(value, QUERY_PARAMS_BRAND);
}
