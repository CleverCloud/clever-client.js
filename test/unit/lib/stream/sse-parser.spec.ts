import { describe, expect, it } from 'vitest';
import { SseParser } from '../../../../src/lib/stream/sse-parser.ts';
import type { SseMessage } from '../../../../src/types/request.types.ts';

/**
 * Parses a stream given as chunks of text, then ends it.
 *
 * @param chunks - The chunks of the stream
 */
function parse(...chunks: Array<string>): Array<SseMessage> {
  const messages: Array<SseMessage> = [];
  const parser = new SseParser((message) => messages.push({ ...message }));
  chunks.forEach((chunk) => parser.push(chunk));
  parser.end();
  return messages;
}

/**
 * Every way to cut a text in two chunks.
 *
 * @param text - The text of the stream
 */
function everySplit(text: string): Array<[string, string]> {
  return Array.from({ length: text.length + 1 }, (_, index) => [text.slice(0, index), text.slice(index)]);
}

describe('SseParser', () => {
  it('should parse the fields of a message', () => {
    expect(parse('event: LOG\nid: 12:3:0\nretry: 1000\ndata: {"a":1}\n\n')).toEqual([
      { data: '{"a":1}', event: 'LOG', id: '12:3:0', retry: 1000 },
    ]);
  });

  it('should dispatch a message without data', () => {
    expect(parse('event: HEARTBEAT\n\n')).toEqual([{ data: '', event: 'HEARTBEAT', id: '', retry: undefined }]);
  });

  it('should dispatch several messages of a chunk in order', () => {
    expect(parse('data: a\n\ndata: b\n\ndata: c\n\n').map((message) => message.data)).toEqual(['a', 'b', 'c']);
  });

  it('should join the data lines of a message with a line feed', () => {
    expect(parse('data: a\ndata: b\n\n')[0]?.data).toBe('a\nb');
  });

  it('should end the lines with LF, CRLF or CR', () => {
    expect(parse('data: a\r\n\r\ndata: b\r\rdata: c\n\n').map((message) => message.data)).toEqual(['a', 'b', 'c']);
  });

  it('should end the lines of a chunk mixing LF, CRLF and CR far apart', () => {
    const text = `${'data: a\n\n'.repeat(100)}data: b\r\n\r\n${'data: c\r\r'.repeat(100)}data: d\n\n`;
    expect(parse(text).map((message) => message.data)).toEqual([
      ...Array<string>(100).fill('a'),
      'b',
      ...Array<string>(100).fill('c'),
      'd',
    ]);
  });

  it('should ignore comments, lines without a colon and unknown fields', () => {
    expect(parse(': comment\nnothing\nfoo: bar\n\ndata: a\n\n')).toEqual([
      { data: 'a', event: '', id: '', retry: undefined },
    ]);
  });

  it('should drop the whitespace after the colon', () => {
    expect(parse('data:a\n\ndata:   b\n\n').map((message) => message.data)).toEqual(['a', 'b']);
  });

  it('should not dispatch a message the stream ends in the middle of', () => {
    expect(parse('data: a\n\ndata: b\n')).toHaveLength(1);
  });

  it('should end the last line on a CR that ends the stream', () => {
    expect(parse('data: a\n\r')).toHaveLength(1);
  });

  it('should parse the same messages wherever the chunks are cut', () => {
    const text = 'event: LOG\r\ndata: {"message":"é"}\r\n\r\n: comment\rdata: b\r\r';
    const expected = parse(text);
    expect(expected).toHaveLength(2);
    for (const [first, second] of everySplit(text)) {
      expect(parse(first, second)).toEqual(expected);
    }
  });
});
