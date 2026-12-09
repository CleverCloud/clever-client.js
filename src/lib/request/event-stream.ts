import type { CcRequest } from '../../types/request.types.ts';

export const EVENT_STREAM_CONTENT_TYPE = 'text/event-stream';

/**
 * Whether the request asks for a Server-Sent Events stream, from its `Accept` header.
 */
export function isEventStreamRequest(request: CcRequest): boolean {
  return request.headers?.get('accept')?.split(';')[0] === EVENT_STREAM_CONTENT_TYPE;
}
