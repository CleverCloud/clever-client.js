import { describe, expect, it } from 'vitest';
import { HeadersBuilder } from '../../../../src/lib/request/headers-builder.ts';
import { QueryParams } from '../../../../src/lib/request/query-params.ts';
import {
  copyRequestParams,
  delete_,
  get,
  head,
  patch,
  patchJson,
  post,
  postJson,
} from '../../../../src/lib/request/request-params-builder.ts';
import type { CcRequestParams } from '../../../../src/types/request.types.ts';

describe('RequestParamsBuilder', () => {
  describe('get', () => {
    it('should create GET request with default values', () => {
      const result = get('/test');
      expectRequestParams(result, {
        method: 'GET',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().build(),
      });
    });

    it('should include query params when provided', () => {
      const queryParams = new QueryParams({ page: 1 });
      const result = get('/test', queryParams);
      expectRequestParams(result, {
        method: 'GET',
        url: '/test',
        queryParams,
        headers: new HeadersBuilder().acceptJson().build(),
      });
    });
  });

  describe('post', () => {
    it('should create POST request with null body and empty content type', () => {
      const result = post('/test');
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().build(),
        body: undefined,
      });
    });

    it('should create POST request with string body and text plain content type', () => {
      const result = post('/test', 'string');
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeTextPlain().build(),
        body: 'string',
      });
    });

    it('should create POST request with object body and JSON content type', () => {
      const result = post('/test', { body: 'string' });
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: { body: 'string' },
      });
    });

    it('should include query params when provided', () => {
      const queryParams = new QueryParams().set('page', 1);
      const result = post('/test', undefined, queryParams);
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: queryParams,
        headers: new HeadersBuilder().acceptJson().build(),
        body: undefined,
      });
    });
  });

  describe('postJson', () => {
    it('should create POST request with null body and JSON content type', () => {
      const result = postJson('/test');
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: undefined,
      });
    });

    it('should create POST request with string body and JSON content type', () => {
      const result = postJson('/test', 'string');
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: 'string',
      });
    });

    it('should create POST request with object body and JSON content type', () => {
      const result = postJson('/test', { body: 'string' });
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: { body: 'string' },
      });
    });

    it('should include query params when provided', () => {
      const queryParams = new QueryParams().set('page', 1);
      const result = postJson('/test', undefined, queryParams);
      expectRequestParams(result, {
        method: 'POST',
        url: '/test',
        queryParams: queryParams,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: undefined,
      });
    });
  });

  describe('patch', () => {
    it('should create PATCH request with null body and empty content type', () => {
      const result = patch('/test');
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().build(),
        body: undefined,
      });
    });

    it('should create PATCH request with string body and text plain content type', () => {
      const result = patch('/test', 'string');
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeTextPlain().build(),
        body: 'string',
      });
    });

    it('should create PATCH request with object body and JSON content type', () => {
      const result = patch('/test', { body: 'string' });
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: { body: 'string' },
      });
    });

    it('should include query params when provided', () => {
      const queryParams = new QueryParams().set('page', 1);
      const result = patch('/test', undefined, queryParams);
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: queryParams,
        headers: new HeadersBuilder().acceptJson().build(),
        body: undefined,
      });
    });
  });

  describe('patchJson', () => {
    it('should create PATCH request with null body and JSON content type', () => {
      const result = patchJson('/test');
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: undefined,
      });
    });

    it('should create PATCH request with string body and JSON content type', () => {
      const result = patchJson('/test', 'string');
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: 'string',
      });
    });

    it('should create PATCH request with object body and JSON content type', () => {
      const result = patchJson('/test', { body: 'string' });
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: { body: 'string' },
      });
    });

    it('should include query params when provided', () => {
      const queryParams = new QueryParams().set('page', 1);
      const result = patchJson('/test', undefined, queryParams);
      expectRequestParams(result, {
        method: 'PATCH',
        url: '/test',
        queryParams: queryParams,
        headers: new HeadersBuilder().acceptJson().contentTypeJson().build(),
        body: undefined,
      });
    });
  });

  describe('head', () => {
    it('should create HEAD request with default values', () => {
      const result = head('/test');
      expectRequestParams(result, {
        method: 'HEAD',
        url: '/test',
        queryParams: undefined,
      });
    });

    it('should include query params when provided', () => {
      const queryParams = new QueryParams().set('page', 1);
      const result = head('/test', queryParams);
      expectRequestParams(result, {
        method: 'HEAD',
        url: '/test',
        queryParams: queryParams,
      });
    });
  });

  describe('delete', () => {
    it('should create DELETE request with default values', () => {
      const result = delete_('/test');
      expectRequestParams(result, {
        method: 'DELETE',
        url: '/test',
        queryParams: undefined,
        headers: new HeadersBuilder().acceptJson().build(),
      });
    });

    it('should include query params when provided', () => {
      const queryParams = new QueryParams().set('page', 1);
      const result = delete_('/test', queryParams);
      expectRequestParams(result, {
        method: 'DELETE',
        url: '/test',
        queryParams: queryParams,
        headers: new HeadersBuilder().acceptJson().build(),
      });
    });
  });

  describe('copyRequestParams', () => {
    it('should copy the headers and the query params, so that changing the copy leaves the original as it is', () => {
      const original = get('/path', new QueryParams({ limit: 10 }));

      const copy = copyRequestParams(original);
      copy.headers?.set('x-header', 'value');
      copy.queryParams?.set('limit', 4);

      expect(copy.url).toBe('/path');
      expect(copy.headers?.get('accept')).toBe('application/json');
      expect(original.headers?.get('x-header')).toBe(null);
      expect(original.queryParams?.get('limit')).toBe(10);
    });

    it('should leave missing headers and query params missing', () => {
      const copy = copyRequestParams({ url: '/path' });

      expect(copy.headers).toBeUndefined();
      expect(copy.queryParams).toBeUndefined();
    });
  });
});

function expectRequestParams(actual: Partial<CcRequestParams>, expected: Partial<CcRequestParams>) {
  expect(actual.method).toBe(expected.method);
  expect(actual.url).toBe(expected.url);
  expect(actual.queryParams?.toObject()).toEqual(expected.queryParams?.toObject());
  expect(getHeadersEntries(actual.headers)).toEqual(getHeadersEntries(expected.headers));
  expect(actual.body).toEqual(expected.body);
}

function getHeadersEntries(headers: Headers | undefined) {
  return Array.from(headers?.entries() ?? []);
}
