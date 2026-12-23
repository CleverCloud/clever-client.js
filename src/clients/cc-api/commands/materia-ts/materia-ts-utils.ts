import { HeadersBuilder } from '../../../../lib/request/headers-builder.ts';
import type { CcRequestParams } from '../../../../types/request.types.ts';

/**
 * Builds a request replacing members of a resource with a JSON Patch (RFC 6902), the only format these routes take.
 *
 * @param url - The URL of the resource
 * @param members - The members to replace, those left `undefined` being ignored
 */
export function replaceMembers(url: string, members: Record<string, unknown>): Partial<CcRequestParams> {
  const operations = Object.entries(members)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ({ op: 'replace', path: `/${name}`, value }));

  return {
    method: 'PATCH',
    url,
    headers: new HeadersBuilder().acceptJson().contentType('application/json-patch+json').build(),
    // serialized here: the client only does it for `application/json`
    body: JSON.stringify(operations),
  };
}
