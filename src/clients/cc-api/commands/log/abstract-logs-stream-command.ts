import { CcStream } from '../../../../lib/stream/cc-stream.ts';
import type { CcStreamConfig, CcStreamRequestFactory } from '../../../../lib/stream/cc-stream.types.ts';
import type { CcRequestParams } from '../../../../types/request.types.ts';
import { CcApiStreamCommand } from '../../lib/cc-api-command.ts';

/**
 * Base class for the commands that open a Server-Sent Events stream of log lines.
 *
 * Subclasses only have to name the SSE event carrying the logs and say how to turn its payload into a log
 * object. The stream they get keeps track of how many lines it already delivered so that, when it is paused
 * and resumed or retried after an error, the reconnection asks for the remaining lines only rather than
 * replaying the ones the caller already saw.
 */
export abstract class AbstractLogsStreamCommand<
  CommandInput extends { limit?: number },
  Log,
> extends CcApiStreamCommand<CommandInput, LogsStream<Log>> {
  createStream(requestFactory: CcStreamRequestFactory, config: CcStreamConfig): LogsStream<Log> {
    return new LogsStream<Log>(
      this._logTopicName(),
      this._convertLog.bind(this),
      requestFactory,
      config,
      this.params.limit,
    );
  }

  protected abstract _logTopicName(): string;

  protected abstract _convertLog(_rawLog: unknown): Log;
}

/**
 * A Server-Sent Events stream of log lines, with the connection handling (heartbeat health check, retry with
 * exponential backoff, pause and resume) inherited from `CcStream`.
 */
export class LogsStream<Log> extends CcStream {
  private readonly _logTopicName: string;
  private readonly _logConverter: (payload: unknown) => Log | null;
  private readonly _limit: number | undefined;
  private _logsCount = 0;

  /**
   * @param logTopicName - The SSE event carrying the logs
   * @param logConverter - Turns the payload of a log event into a log object, or `null` to skip it
   * @param requestFactory - Factory function that creates the HTTP request of each attempt
   * @param config - Stream configuration options
   * @param limit - The number of logs the stream asks for, sent as the `limit` query param, if any
   */
  constructor(
    logTopicName: string,
    logConverter: (payload: unknown) => Log | null,
    requestFactory: CcStreamRequestFactory,
    config: CcStreamConfig,
    limit?: number,
  ) {
    super(requestFactory, config);
    this._logTopicName = logTopicName;
    this._logConverter = logConverter;
    this._limit = limit;
    this.on(logTopicName, () => {
      this._logsCount++;
    });
  }

  /**
   * Lowers the `limit` query param by the logs already delivered, so that a reconnection after a pause or an
   * error only asks for the remaining ones.
   */
  protected _adjustRequestParams(requestParams: Partial<CcRequestParams>): Partial<CcRequestParams> {
    if (this._limit != null) {
      requestParams.queryParams?.set('limit', Math.max(this._limit - this._logsCount, 0));
    }
    return requestParams;
  }

  /**
   * Registers a callback invoked with each log line the stream delivers. Lines the converter cannot turn into
   * a log object are silently skipped.
   *
   * @param callback The function which handles the log
   */
  onLog(callback: (log: Log) => void): this {
    return this.on<string>(this._logTopicName, (event) => {
      const log = this._logConverter(JSON.parse(event.data));
      if (log != null) {
        callback(log);
      }
    });
  }
}
