import type { SseMessage } from '../../types/request.types.ts';
import type { SseResponseBody } from '../request/request.ts';
import { SseParser } from './sse-parser.ts';

/**
 * Reads the messages of an event stream response until it ends.
 *
 * It lives here rather than next to {@link SseResponseBody} so that the SSE parser is only bundled with the streams:
 * the request pipeline every command goes through never imports it.
 *
 * The messages of a chunk of the response are handed to `onMessage` synchronously, one after the other: a stream of
 * logs carries thousands of them per second, and a promise per message would be as many objects for the garbage
 * collector.
 *
 * @param body - The unread body of the response
 * @param callbacks - Called with each message, when the response ends, and when reading it fails
 */
export async function readSseResponseBody(
  body: SseResponseBody,
  {
    onMessage,
    onError,
    onClose,
  }: {
    onMessage: (message: SseMessage) => void;
    onError?: (err: unknown) => void;
    onClose?: (reason?: unknown) => void;
  },
): Promise<void> {
  try {
    const stream = body.response.body;
    if (stream != null) {
      const reader = stream.getReader();
      const decoder = new TextDecoder();
      // A chunk carries many messages: once the signal aborts, from a listener of one of them, the rest is dropped.
      const parser = new SseParser((message) => {
        if (!body.signal?.aborted) {
          onMessage(message);
        }
      });
      for (;;) {
        if (body.signal?.aborted) {
          await reader.cancel();
          break;
        }
        const { done, value } = await reader.read();
        if (done) {
          parser.push(decoder.decode());
          parser.end();
          break;
        }
        parser.push(decoder.decode(value, { stream: true }));
      }
    }
    onClose?.();
  } catch (err: unknown) {
    if (body.signal?.aborted) {
      onClose?.(body.signal.reason);
    } else {
      // if we haven't aborted the request ourselves
      onError?.(err);
    }
  }
}
