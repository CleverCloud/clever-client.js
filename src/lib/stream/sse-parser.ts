import type { SseMessage } from '../../types/request.types.ts';

const LF = 10;
const CR = 13;
const COLON = 58;

/**
 * Parses the text of an event stream into messages, one chunk at a time.
 *
 * A stream of logs carries thousands of messages per second, so the parser allocates as little as it can per message:
 * the message itself and the strings of its fields.
 * It scans each chunk at once with `indexOf`, where a line stream would cost a read, a promise and a result object per
 * line.
 *
 * It reads the stream the way `fetch-event-stream` did before it, which the streams relied on:
 * - a line ends with LF, CRLF or CR;
 * - a blank line ends a message, which is dispatched as soon as one of its fields was set, even without data;
 * - a line without a colon, or starting with one (a comment), is ignored, as is a field this parser does not know;
 * - the whitespace after the colon is not part of the value;
 * - several `data` lines are joined with LF;
 * - a message the stream ends in the middle of is not dispatched, but a CR ending the stream ends its line.
 */
export class SseParser {
  private readonly _onMessage: (message: SseMessage) => void;
  private _pending = '';
  private _message: SseMessage | undefined;

  /**
   * @param onMessage - Called with each message, synchronously, in the order of the stream
   */
  constructor(onMessage: (message: SseMessage) => void) {
    this._onMessage = onMessage;
  }

  /**
   * Parses the next chunk of text of the stream.
   *
   * The end of the chunk may cut a line: it is kept until the next chunk completes it.
   *
   * @param chunk - The next decoded chunk of the stream
   */
  push(chunk: string): void {
    const text = this._pending === '' ? chunk : this._pending + chunk;
    const length = text.length;
    let lineStart = 0;
    let index = lineStart;
    // The next LF and CR of the chunk, -1 once there is none left: searched again only once the scan has passed them.
    // Searching both on every line would scan the rest of the chunk for the CR a stream of LF never has, on each line.
    let lf = -2;
    let cr = -2;
    while (index < length) {
      const char = text.charCodeAt(index);
      if (char !== LF && char !== CR) {
        // The next line break: fewer steps in the loop than one per character.
        if (lf !== -1 && lf < index) {
          lf = text.indexOf('\n', index);
        }
        if (cr !== -1 && cr < index) {
          cr = text.indexOf('\r', index);
        }
        index = lf === -1 ? cr : cr === -1 ? lf : Math.min(lf, cr);
        if (index === -1) {
          break;
        }
        continue;
      }
      // A CR at the end of the chunk may be the first half of a CRLF: wait for the next chunk.
      if (char === CR && index === length - 1) {
        break;
      }
      this._parseLine(text, lineStart, index);
      index += char === CR && text.charCodeAt(index + 1) === LF ? 2 : 1;
      lineStart = index;
    }
    this._pending = lineStart === 0 ? text : text.slice(lineStart);
  }

  /**
   * Ends the stream: the line left without a line break is read as a whole line, which only matters when it ends with
   * a CR, the line break the stream waited to tell from a CRLF.
   */
  end(): void {
    const text = this._pending;
    this._pending = '';
    if (text !== '') {
      this._parseLine(text, 0, text.charCodeAt(text.length - 1) === CR ? text.length - 1 : text.length);
    }
  }

  /**
   * @param text - The text the line is part of
   * @param start - The index of the first character of the line
   * @param end - The index of the line break
   */
  private _parseLine(text: string, start: number, end: number): void {
    if (start === end) {
      // A blank line: the end of the message.
      const message = this._message;
      this._message = undefined;
      if (message != null) {
        this._onMessage(message);
      }
      return;
    }
    const colon = text.indexOf(':', start);
    // No field name: a comment, or a line without a colon.
    if (colon === -1 || colon >= end || text.charCodeAt(start) === COLON) {
      return;
    }
    let valueStart = colon + 1;
    while (valueStart < end && isWhitespace(text.charCodeAt(valueStart))) {
      valueStart++;
    }
    const nameLength = colon - start;
    if (nameLength === 4 && text.startsWith('data', start)) {
      const message = this._getMessage();
      const value = text.slice(valueStart, end);
      // As `fetch-event-stream`: an empty first line is dropped when another one follows.
      message.data = message.data === '' ? value : `${message.data}\n${value}`;
    } else if (nameLength === 5 && text.startsWith('event', start)) {
      this._getMessage().event = text.slice(valueStart, end);
    } else if (nameLength === 2 && text.startsWith('id', start)) {
      this._getMessage().id = text.slice(valueStart, end);
    } else if (nameLength === 5 && text.startsWith('retry', start)) {
      const retry = Number(text.slice(valueStart, end));
      this._getMessage().retry = retry === 0 || Number.isNaN(retry) ? undefined : retry;
    }
  }

  private _getMessage(): SseMessage {
    if (this._message == null) {
      this._message = { data: '', event: '', id: '', retry: undefined };
    }
    return this._message;
  }
}

/**
 * The whitespace `\s` matches, which is what `fetch-event-stream` skipped after the colon.
 *
 * @param char - A character code
 */
function isWhitespace(char: number): boolean {
  return (
    char === 32 ||
    (char >= 9 && char <= 13) ||
    char === 0xa0 ||
    char === 0x1680 ||
    (char >= 0x2000 && char <= 0x200a) ||
    char === 0x2028 ||
    char === 0x2029 ||
    char === 0x202f ||
    char === 0x205f ||
    char === 0x3000 ||
    char === 0xfeff
  );
}
